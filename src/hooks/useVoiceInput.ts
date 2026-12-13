import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

export type VoiceInputEngine = 'browser' | 'gemini';
export type VoiceInputStatus = 'idle' | 'listening' | 'transcribing';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike extends Event {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getBrowserSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Không thể đọc dữ liệu ghi âm.'));
    reader.readAsDataURL(blob);
  });
}

function pickSupportedRecorderMime(): string {
  if (typeof MediaRecorder === 'undefined') return 'audio/webm';
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

export interface UseVoiceInputOptions {
  language?: string;
  onFinalTranscript?: (text: string) => void;
}

export function useVoiceInput(options: UseVoiceInputOptions = {}) {
  const {language = 'vi-VN', onFinalTranscript} = options;

  const browserSttSupported = useMemo(
    () => Boolean(getBrowserSpeechRecognitionCtor()),
    [],
  );

  const mediaRecorderSupported = useMemo(
    () =>
      typeof window !== 'undefined' &&
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== 'undefined',
    [],
  );

  const voiceSupported = browserSttSupported || mediaRecorderSupported;

  // Prefer Gemini STT when browser STT is unavailable; otherwise default to browser live STT (0 quota)
  const [engine, setEngine] = useState<VoiceInputEngine>(() =>
    getBrowserSpeechRecognitionCtor() ? 'browser' : 'gemini',
  );
  const [status, setStatus] = useState<VoiceInputStatus>('idle');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0);

  const onFinalTranscriptRef = useRef(onFinalTranscript);
  onFinalTranscriptRef.current = onFinalTranscript;

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);
  const activeEngineRef = useRef<VoiceInputEngine>(engine);
  const browserCommittedRef = useRef('');
  const browserInterimRef = useRef('');
  const browserDeliveredRef = useRef(false);
  const autoStopTriggeredRef = useRef(false);

  const cleanupTimersAndMeter = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const stopMediaTracks = useCallback(() => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      cleanupTimersAndMeter();
      try {
        recognitionRef.current?.abort();
      } catch {
        // Ignore cleanup errors
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop();
        } catch {
          // Ignore
        }
      }
      stopMediaTracks();
    };
  }, [cleanupTimersAndMeter, stopMediaTracks]);

  const startRecordingMeter = useCallback((stream: MediaStream) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as {webkitAudioContext?: typeof AudioContext})
          .webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteTimeDomainData(data);
        let sumSquares = 0;
        for (let i = 0; i < data.length; i += 1) {
          const centered = (data[i] - 128) / 128;
          sumSquares += centered * centered;
        }
        const rms = Math.sqrt(sumSquares / data.length);
        setAudioLevel(Math.min(1, rms * 4.5));
        rafRef.current = window.requestAnimationFrame(tick);
      };
      rafRef.current = window.requestAnimationFrame(tick);
    } catch {
      // Audio meter is visual only
    }
  }, []);

  const startGeminiRecording = useCallback(async () => {
    if (!mediaRecorderSupported) {
      setError('Trình duyệt hiện tại không hỗ trợ truy cập micro.');
      setStatus('idle');
      return;
    }

    cancelledRef.current = false;
    activeEngineRef.current = 'gemini';
    recordedChunksRef.current = [];
    setInterimTranscript('');
    setFinalTranscript('');
    setRecordingSeconds(0);
    setError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      if (cancelledRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      mediaStreamRef.current = stream;
      startRecordingMeter(stream);

      const preferredMime = pickSupportedRecorderMime();
      const recorder = preferredMime
        ? new MediaRecorder(stream, {mimeType: preferredMime})
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data && event.data.size > 0) {
          recordedChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = async () => {
        cleanupTimersAndMeter();
        stopMediaTracks();
        mediaRecorderRef.current = null;

        if (cancelledRef.current) {
          recordedChunksRef.current = [];
          setStatus('idle');
          return;
        }

        const chunks = recordedChunksRef.current;
        recordedChunksRef.current = [];
        if (chunks.length === 0) {
          setStatus('idle');
          setError('Không thu được âm thanh từ micro. Ngài vui lòng thử nói lại.');
          return;
        }

        const mimeType = recorder.mimeType || preferredMime || 'audio/webm';
        const blob = new Blob(chunks, {type: mimeType});
        if (blob.size < 600) {
          setStatus('idle');
          setError('Đoạn ghi âm quá ngắn. Ngài hãy giữ nói lâu hơn một chút.');
          return;
        }

        setStatus('transcribing');
        try {
          const audioBase64 = await blobToBase64(blob);
          const res = await fetch('/api/tts/transcribe', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              audioBase64,
              mimeType,
              languageHint: language,
            }),
          });
          const data = (await res.json().catch(() => ({}))) as {
            ok?: boolean;
            text?: string;
            error?: string;
          };

          if (cancelledRef.current) {
            setStatus('idle');
            return;
          }

          if (!res.ok || !data.ok) {
            setError(
              data.error || 'Không thể nhận diện giọng nói qua Gemini lúc này.',
            );
            setStatus('idle');
            return;
          }

          const transcript = (data.text || '').trim();
          setStatus('idle');
          if (!transcript) {
            setError('Không nghe rõ nội dung lời nói. Ngài vui lòng thử lại.');
            return;
          }

          setFinalTranscript(transcript);
          onFinalTranscriptRef.current?.(transcript);
        } catch {
          if (!cancelledRef.current) {
            setError('Mất kết nối khi gửi âm thanh nhận diện.');
            setStatus('idle');
          }
        }
      };

      recorder.start(250);
      setStatus('listening');
      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAt) / 1000);
        setRecordingSeconds(secs);
        if (secs >= 55 && recorder.state === 'recording') {
          recorder.stop();
        }
      }, 250);
    } catch (err) {
      cleanupTimersAndMeter();
      stopMediaTracks();
      setStatus('idle');
      const name = (err as {name?: string})?.name || '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('Ngài chưa cấp quyền micro cho trình duyệt. Vui lòng cho phép Micro rồi thử lại.');
      } else if (name === 'NotFoundError') {
        setError('Không tìm thấy thiết bị micro trên máy.');
      } else {
        setError('Không thể khởi động micro. Ngài vui lòng kiểm tra lại thiết bị thu âm.');
      }
    }
  }, [
    cleanupTimersAndMeter,
    language,
    mediaRecorderSupported,
    startRecordingMeter,
    stopMediaTracks,
  ]);

  const startBrowserRecognition = useCallback(() => {
    const Ctor = getBrowserSpeechRecognitionCtor();
    if (!Ctor) {
      void startGeminiRecording();
      return;
    }

    cancelledRef.current = false;
    activeEngineRef.current = 'browser';
    browserCommittedRef.current = '';
    browserInterimRef.current = '';
    browserDeliveredRef.current = false;
    autoStopTriggeredRef.current = false;
    setInterimTranscript('');
    setFinalTranscript('');
    setRecordingSeconds(0);
    setError(null);

    try {
      const recognition = new Ctor();
      recognitionRef.current = recognition;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.lang = language.startsWith('ru') ? 'ru-RU' : 'vi-VN';

      recognition.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const res = event.results[i];
          const text = res[0]?.transcript || '';
          if (res.isFinal) {
            finalChunk += `${text} `;
          } else {
            interimChunk += text;
          }
        }
        if (finalChunk.trim()) {
          browserCommittedRef.current = `${browserCommittedRef.current} ${finalChunk}`.trim();
        }
        browserInterimRef.current = interimChunk.trim();
        const combined = `${browserCommittedRef.current} ${browserInterimRef.current}`.trim();
        setInterimTranscript(combined);
      };

      recognition.onerror = (event) => {
        cleanupTimersAndMeter();
        recognitionRef.current = null;
        if (cancelledRef.current) {
          setStatus('idle');
          return;
        }
        const code = event.error;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          setStatus('idle');
          setError('Ngài chưa cấp quyền micro cho trình duyệt.');
          return;
        }
        if (code === 'aborted') {
          setStatus('idle');
          return;
        }
        if (code === 'no-speech') {
          setStatus('idle');
          setError('Không nghe thấy giọng nói. Ngài hãy nói gần micro hơn rồi thử lại.');
          return;
        }
        // Fallback seamlessly to Gemini recording mode if browser speech service fails
        if (mediaRecorderSupported) {
          setEngine('gemini');
          void startGeminiRecording();
          return;
        }
        setStatus('idle');
        setError(`Nhận diện giọng nói trình duyệt gặp lỗi (${code}).`);
      };

      recognition.onend = () => {
        cleanupTimersAndMeter();
        recognitionRef.current = null;
        if (cancelledRef.current) {
          setStatus('idle');
          return;
        }
        setStatus('idle');
        if (!browserDeliveredRef.current) {
          browserDeliveredRef.current = true;
          const text = `${browserCommittedRef.current} ${browserInterimRef.current}`.trim();
          setInterimTranscript('');
          if (text) {
            setFinalTranscript(text);
            onFinalTranscriptRef.current?.(text);
          } else if (autoStopTriggeredRef.current) {
            setError('Không nhận được nội dung giọng nói.');
          }
        }
      };

      recognition.start();
      setStatus('listening');
      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const secs = Math.floor((Date.now() - startedAt) / 1000);
        setRecordingSeconds(secs);
      }, 250);
    } catch {
      cleanupTimersAndMeter();
      if (mediaRecorderSupported) {
        setEngine('gemini');
        void startGeminiRecording();
      } else {
        setStatus('idle');
        setError('Không thể bật nhận diện giọng nói.');
      }
    }
  }, [
    cleanupTimersAndMeter,
    language,
    mediaRecorderSupported,
    startGeminiRecording,
  ]);

  const startListening = useCallback(
    (overrideEngine?: VoiceInputEngine) => {
      if (status !== 'idle') return;
      const targetEngine = overrideEngine ?? engine;
      if (targetEngine === 'gemini' || !browserSttSupported) {
        void startGeminiRecording();
      } else {
        startBrowserRecognition();
      }
    },
    [
      browserSttSupported,
      engine,
      startBrowserRecognition,
      startGeminiRecording,
      status,
    ],
  );

  const stopListening = useCallback(() => {
    if (status !== 'listening') return;
    autoStopTriggeredRef.current = true;
    if (activeEngineRef.current === 'gemini') {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else {
        cleanupTimersAndMeter();
        stopMediaTracks();
        setStatus('idle');
      }
      return;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        cleanupTimersAndMeter();
        setStatus('idle');
      }
    } else {
      cleanupTimersAndMeter();
      setStatus('idle');
    }
  }, [cleanupTimersAndMeter, status, stopMediaTracks]);

  const cancelListening = useCallback(() => {
    cancelledRef.current = true;
    cleanupTimersAndMeter();
    setInterimTranscript('');
    setError(null);
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    stopMediaTracks();
    setStatus('idle');
  }, [cleanupTimersAndMeter, stopMediaTracks]);

  return {
    voiceSupported,
    browserSttSupported,
    mediaRecorderSupported,
    engine,
    setEngine,
    status,
    interimTranscript,
    finalTranscript,
    recordingSeconds,
    audioLevel,
    error,
    clearError: () => setError(null),
    startListening,
    stopListening,
    cancelListening,
  };
}

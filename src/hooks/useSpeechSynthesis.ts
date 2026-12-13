import {useCallback, useEffect, useMemo, useRef, useState} from 'react';

export type TtsEngine = 'gemini' | 'vieneu' | 'browser';
export type GeminiTtsModelPref =
  | 'auto'
  | 'gemini-3.8-flash-tts'
  | 'gemini-3.8-flash-lite-tts';
export type VoiceGender = 'male' | 'female' | 'unknown';
export type VoiceAccentFilter = 'southern' | 'northern' | 'central' | 'other';
export type VoiceStyleKey = 'natural' | 'friendly' | 'professional' | 'calm';
export type VoiceLanguagePref = 'vi-VN, ru' | 'vi-VN' | 'ru-RU';

export interface GeminiTtsVoiceOption {
  voiceId: string;
  name: string;
  supportedLanguages: string[];
  gender: VoiceGender;
  region: string | null;
  accentCategory: VoiceAccentFilter;
  accentNote: string;
  styleTag: VoiceStyleKey;
  coreDescriptor: string;
  description: string;
  recommendedForVietnameseMale?: boolean;
}

export interface VieNeuVoiceOption {
  id: string;
  name: string;
  gender: 'male' | 'female';
  region: 'north' | 'south' | 'central';
  style: string;
}

export interface TtsPreferences {
  enabled: boolean;
  engine: TtsEngine;
  geminiVoiceId: string;
  geminiModel: GeminiTtsModelPref;
  languageCode: VoiceLanguagePref;
  accent: VoiceAccentFilter;
  styleKey: VoiceStyleKey;
  vieneuVoice: string;
  autoSpeak: boolean;
  muted: boolean;
  rate: number;
  volume: number;
  voiceURI: string;
}

export type SpeechPlaybackStatus = 'idle' | 'loading' | 'speaking' | 'paused';

export const TTS_PREFS_STORAGE_KEY = 'personal_notes_tts_prefs_v1';
const TTS_PREFS_EVENT = 'klishko:tts-prefs-updated';
const TTS_CLAIM_EVENT = 'klishko:tts-claim-playback';

export const DEFAULT_VIENEU_VOICES: VieNeuVoiceOption[] = [
  {
    id: 'Hải Đăng',
    name: 'Hải Đăng',
    gender: 'male',
    region: 'north',
    style: 'Nam · Miền Bắc · Chuyên nghiệp, rõ ràng',
  },
  {
    id: 'Thiện Minh',
    name: 'Thiện Minh',
    gender: 'male',
    region: 'north',
    style: 'Nam · Miền Bắc · Kể chuyện, truyền cảm',
  },
  {
    id: 'Trúc Ly',
    name: 'Trúc Ly',
    gender: 'female',
    region: 'north',
    style: 'Nữ · Miền Bắc · Dịu dàng, tự nhiên',
  },
  {
    id: 'Ngọc Huyền',
    name: 'Ngọc Huyền',
    gender: 'female',
    region: 'north',
    style: 'Nữ · Miền Bắc · Thanh lịch, mạch lạc',
  },
  {
    id: 'Quang Sơn',
    name: 'Quang Sơn',
    gender: 'male',
    region: 'north',
    style: 'Nam · Miền Bắc · Trầm ấm, điềm đạm',
  },
  {
    id: 'Mai Anh',
    name: 'Mai Anh',
    gender: 'female',
    region: 'south',
    style: 'Nữ · Miền Nam · Tự nhiên, thân thiện',
  },
  {
    id: 'Thùy Dung',
    name: 'Thùy Dung',
    gender: 'female',
    region: 'south',
    style: 'Nữ · Miền Nam · Phong cách tin tức',
  },
  {
    id: 'Ngọc Trân',
    name: 'Ngọc Trân',
    gender: 'female',
    region: 'south',
    style: 'Nữ · Miền Nam · Nhẹ nhàng, truyền cảm',
  },
  {
    id: 'Thiền Tâm Đức',
    name: 'Thiền Tâm Đức',
    gender: 'male',
    region: 'south',
    style: 'Nam · Miền Nam · Trầm tĩnh, chậm rãi',
  },
  {
    id: 'Adam bựa',
    name: 'Adam bựa',
    gender: 'male',
    region: 'south',
    style: 'Nam · Miền Nam · Sôi nổi, hài hước',
  },
];

export const DEFAULT_GEMINI_VOICES: GeminiTtsVoiceOption[] = [
  {
    voiceId: 'Algieba',
    name: 'Algieba',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'natural',
    coreDescriptor: 'Smooth',
    description: 'Giọng nam trầm mượt, tự nhiên; lựa chọn mặc định khuyến nghị để thử giọng Nam Bộ.',
    recommendedForVietnameseMale: true,
  },
  {
    voiceId: 'Achird',
    name: 'Achird',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'friendly',
    coreDescriptor: 'Friendly',
    description: 'Giọng nam thân thiện, gần gũi, dễ nghe khi trò chuyện tự nhiên.',
    recommendedForVietnameseMale: true,
  },
  {
    voiceId: 'Charon',
    name: 'Charon',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'professional',
    coreDescriptor: 'Informative',
    description: 'Giọng nam truyền đạt thông tin rõ ràng, chững chạc, mạch lạc.',
    recommendedForVietnameseMale: true,
  },
  {
    voiceId: 'Iapetus',
    name: 'Iapetus',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'professional',
    coreDescriptor: 'Clear',
    description: 'Giọng nam phát âm sáng, tách bạch từng âm tiết.',
    recommendedForVietnameseMale: true,
  },
  {
    voiceId: 'Kore',
    name: 'Kore',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'female',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'professional',
    coreDescriptor: 'Firm',
    description: 'Giọng nữ dứt khoát, chuẩn mực, phát âm rõ.',
  },
];

export const DEFAULT_TTS_PREFS: TtsPreferences = {
  enabled: true,
  engine: 'gemini',
  geminiVoiceId: 'Algieba',
  geminiModel: 'auto',
  languageCode: 'vi-VN, ru',
  accent: 'southern',
  styleKey: 'natural',
  vieneuVoice: 'Hải Đăng',
  autoSpeak: false,
  muted: false,
  rate: 1.0,
  volume: 0.9,
  voiceURI: '',
};

export function loadTtsPreferences(): TtsPreferences {
  if (typeof window === 'undefined') return DEFAULT_TTS_PREFS;
  try {
    const raw = window.localStorage.getItem(TTS_PREFS_STORAGE_KEY);
    if (!raw) return DEFAULT_TTS_PREFS;
    const parsed = JSON.parse(raw) as Partial<TtsPreferences>;
    const engine: TtsEngine =
      parsed.engine === 'vieneu' || parsed.engine === 'browser' || parsed.engine === 'gemini'
        ? parsed.engine
        : DEFAULT_TTS_PREFS.engine;
    const geminiModel: GeminiTtsModelPref =
      parsed.geminiModel === 'gemini-3.8-flash-tts' ||
      parsed.geminiModel === 'gemini-3.8-flash-lite-tts' ||
      parsed.geminiModel === 'auto'
        ? parsed.geminiModel
        : DEFAULT_TTS_PREFS.geminiModel;
    const languageCode: VoiceLanguagePref =
      parsed.languageCode === 'vi-VN' ||
      parsed.languageCode === 'ru-RU' ||
      parsed.languageCode === 'vi-VN, ru'
        ? parsed.languageCode
        : DEFAULT_TTS_PREFS.languageCode;
    const accent: VoiceAccentFilter =
      parsed.accent === 'southern' ||
      parsed.accent === 'northern' ||
      parsed.accent === 'central' ||
      parsed.accent === 'other'
        ? parsed.accent
        : DEFAULT_TTS_PREFS.accent;
    const styleKey: VoiceStyleKey =
      parsed.styleKey === 'natural' ||
      parsed.styleKey === 'friendly' ||
      parsed.styleKey === 'professional' ||
      parsed.styleKey === 'calm'
        ? parsed.styleKey
        : DEFAULT_TTS_PREFS.styleKey;

    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_TTS_PREFS.enabled,
      engine,
      geminiVoiceId:
        typeof parsed.geminiVoiceId === 'string' && parsed.geminiVoiceId.trim()
          ? parsed.geminiVoiceId
          : DEFAULT_TTS_PREFS.geminiVoiceId,
      geminiModel,
      languageCode,
      accent,
      styleKey,
      vieneuVoice:
        typeof parsed.vieneuVoice === 'string' && parsed.vieneuVoice.trim()
          ? parsed.vieneuVoice
          : DEFAULT_TTS_PREFS.vieneuVoice,
      autoSpeak: Boolean(parsed.autoSpeak),
      muted: Boolean(parsed.muted),
      rate:
        typeof parsed.rate === 'number' && parsed.rate >= 0.75 && parsed.rate <= 1.25
          ? parsed.rate
          : DEFAULT_TTS_PREFS.rate,
      volume:
        typeof parsed.volume === 'number' && parsed.volume >= 0 && parsed.volume <= 1
          ? parsed.volume
          : DEFAULT_TTS_PREFS.volume,
      voiceURI: typeof parsed.voiceURI === 'string' ? parsed.voiceURI : '',
    };
  } catch {
    return DEFAULT_TTS_PREFS;
  }
}

export function saveTtsPreferences(next: TtsPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TTS_PREFS_STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(TTS_PREFS_EVENT, {detail: next}));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetTtsPreferences(): TtsPreferences {
  saveTtsPreferences(DEFAULT_TTS_PREFS);
  return DEFAULT_TTS_PREFS;
}

/**
 * Strips Markdown symbols, code blocks, JSON action blocks, and URLs
 * so spoken Vietnamese & Russian sound natural and never read system metadata.
 */
export function sanitizeTextForSpeech(raw: string): string {
  return raw
    .replace(/<<<ACTION_JSON>>>[\s\S]*?<<<END_ACTION_JSON>>>/g, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\{[\s\S]{40,}\}/g, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    .replace(/\n{2,}/g, '. ')
    .replace(/\n+/g, ', ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/**
 * Splits long text into natural sentence chunks (<= ~320 chars) for crisp synthesis & prefetching.
 */
function splitIntoSpeechChunks(text: string, maxLen = 320): string[] {
  const clean = sanitizeTextForSpeech(text);
  if (!clean) return [];
  const sentences = clean.split(/(?<=[.!?…])\s+/);
  const chunks: string[] = [];
  let buffer = '';

  for (const sentence of sentences) {
    if (!sentence.trim()) continue;
    if (sentence.length > maxLen) {
      if (buffer.trim()) {
        chunks.push(buffer.trim());
        buffer = '';
      }
      const subParts = sentence.split(/(?<=[,;:])\s+/);
      let subBuf = '';
      for (const part of subParts) {
        if ((subBuf + ' ' + part).trim().length <= maxLen) {
          subBuf = (subBuf + ' ' + part).trim();
        } else {
          if (subBuf) chunks.push(subBuf);
          subBuf = part.trim();
        }
      }
      if (subBuf) chunks.push(subBuf);
      continue;
    }

    if ((buffer + ' ' + sentence).trim().length <= maxLen) {
      buffer = (buffer + ' ' + sentence).trim();
    } else {
      if (buffer) chunks.push(buffer);
      buffer = sentence.trim();
    }
  }
  if (buffer) chunks.push(buffer);
  return chunks;
}

export function useSpeechSynthesis() {
  const browserSpeechSupported = useMemo(
    () =>
      typeof window !== 'undefined' &&
      'speechSynthesis' in window &&
      typeof SpeechSynthesisUtterance !== 'undefined',
    [],
  );

  const audioPlaybackSupported = useMemo(
    () => typeof window !== 'undefined' && typeof Audio !== 'undefined',
    [],
  );

  const [prefs, setPrefs] = useState<TtsPreferences>(loadTtsPreferences);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const [geminiVoices, setGeminiVoices] = useState<GeminiTtsVoiceOption[]>(
    DEFAULT_GEMINI_VOICES,
  );
  const [vieneuVoices, setVieneuVoices] = useState<VieNeuVoiceOption[]>(
    DEFAULT_VIENEU_VOICES,
  );
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [status, setStatus] = useState<SpeechPlaybackStatus>('idle');
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);
  const [chunkProgress, setChunkProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);

  const instanceIdRef = useRef(
    `tts-${Math.random().toString(36).slice(2, 9)}`,
  );
  const totalChunksRef = useRef(0);
  const queueRef = useRef<string[]>([]);
  const sessionTokenRef = useRef(0);
  const activeEngineRef = useRef<TtsEngine>('gemini');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const blobCacheRef = useRef<Map<string, string>>(new Map());
  const inflightFetchRef = useRef<Map<string, Promise<string>>>(new Map());
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  const speechSupported =
    prefs.engine === 'browser'
      ? browserSpeechSupported
      : audioPlaybackSupported || browserSpeechSupported;

  // Listen for cross-component updates (e.g. saved from Voice Settings page)
  useEffect(() => {
    const handleSync = (event: Event) => {
      const custom = event as CustomEvent<TtsPreferences>;
      if (custom.detail) {
        setPrefs(custom.detail);
      } else {
        setPrefs(loadTtsPreferences());
      }
    };
    window.addEventListener(TTS_PREFS_EVENT, handleSync);
    return () => window.removeEventListener(TTS_PREFS_EVENT, handleSync);
  }, []);

  // Fetch Gemini TTS + VieNeu-TTS voice catalogs from backend
  useEffect(() => {
    let active = true;
    fetch('/api/tts/voices')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: {voices?: GeminiTtsVoiceOption[]} | null) => {
        if (!active || !data?.voices?.length) return;
        setGeminiVoices(data.voices);
      })
      .catch(() => {
        // Keep built-in DEFAULT_GEMINI_VOICES
      });

    fetch('/api/tts/vieneu/voices')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: {voices?: VieNeuVoiceOption[]} | null) => {
        if (!active || !data?.voices?.length) return;
        setVieneuVoices(data.voices);
      })
      .catch(() => {
        // Keep built-in DEFAULT_VIENEU_VOICES
      });

    return () => {
      active = false;
    };
  }, []);

  // Load browser Web Speech voices
  useEffect(() => {
    if (!browserSpeechSupported) return;
    const synth = window.speechSynthesis;

    const refreshVoices = () => {
      const list = synth.getVoices();
      const sorted = [...list].sort((a, b) => {
        const aVi = a.lang.toLowerCase().startsWith('vi') ? 0 : 1;
        const bVi = b.lang.toLowerCase().startsWith('vi') ? 0 : 1;
        if (aVi !== bVi) return aVi - bVi;
        return a.name.localeCompare(b.name);
      });
      setVoices(sorted);
      setVoicesLoaded(true);
    };

    refreshVoices();
    synth.addEventListener?.('voiceschanged', refreshVoices);
    return () => {
      synth.removeEventListener?.('voiceschanged', refreshVoices);
      synth.cancel();
    };
  }, [browserSpeechSupported]);

  // Sync live rate / volume / mute to active <audio>
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = prefs.rate;
    audio.volume = prefs.muted ? 0 : prefs.volume;
    audio.muted = prefs.muted;
  }, [prefs.rate, prefs.volume, prefs.muted]);

  // Cleanup audio and blob URLs on unmount
  useEffect(() => {
    const cache = blobCacheRef.current;
    return () => {
      abortRef.current?.abort();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
        audioRef.current = null;
      }
      cache.forEach((url) => URL.revokeObjectURL(url));
      cache.clear();
    };
  }, []);

  const resolvedVoice = useMemo(() => {
    if (voices.length === 0) return null;
    if (prefs.voiceURI) {
      const match = voices.find((v) => v.voiceURI === prefs.voiceURI);
      if (match) return match;
    }
    return (
      voices.find((v) => v.lang.toLowerCase().startsWith('vi')) ??
      voices.find((v) => v.default) ??
      voices[0]
    );
  }, [voices, prefs.voiceURI]);

  const resolvedVoiceRef = useRef<SpeechSynthesisVoice | null>(resolvedVoice);
  resolvedVoiceRef.current = resolvedVoice;

  const resolvedGeminiVoice = useMemo(() => {
    return (
      geminiVoices.find((v) => v.voiceId === prefs.geminiVoiceId) ??
      geminiVoices[0] ??
      DEFAULT_GEMINI_VOICES[0]
    );
  }, [geminiVoices, prefs.geminiVoiceId]);

  const resolvedVieNeuVoice = useMemo(() => {
    return (
      vieneuVoices.find((v) => v.id === prefs.vieneuVoice) ??
      vieneuVoices[0] ??
      DEFAULT_VIENEU_VOICES[0]
    );
  }, [vieneuVoices, prefs.vieneuVoice]);

  const hasVietnameseVoice = useMemo(
    () => voices.some((v) => v.lang.toLowerCase().startsWith('vi')),
    [voices],
  );

  const stop = useCallback(() => {
    sessionTokenRef.current += 1;
    queueRef.current = [];
    totalChunksRef.current = 0;
    abortRef.current?.abort();
    abortRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.src = '';
    }
    if (browserSpeechSupported) {
      window.speechSynthesis.cancel();
    }
    setChunkProgress(null);
    setActiveMessageId(null);
    setStatus('idle');
  }, [browserSpeechSupported]);

  // Ensure only one reader (Assistant or Note Reader) speaks at a time
  useEffect(() => {
    const handleClaim = (event: Event) => {
      const ownerId = (event as CustomEvent<string>).detail;
      if (ownerId !== instanceIdRef.current) {
        stop();
      }
    };
    window.addEventListener(TTS_CLAIM_EVENT, handleClaim);
    return () => window.removeEventListener(TTS_CLAIM_EVENT, handleClaim);
  }, [stop]);

  const cacheBlobUrl = (cacheKey: string, blob: Blob): string => {
    const objectUrl = URL.createObjectURL(blob);
    if (blobCacheRef.current.size >= 50) {
      const oldestKey = blobCacheRef.current.keys().next().value;
      if (oldestKey) {
        const oldUrl = blobCacheRef.current.get(oldestKey);
        if (oldUrl) URL.revokeObjectURL(oldUrl);
        blobCacheRef.current.delete(oldestKey);
      }
    }
    blobCacheRef.current.set(cacheKey, objectUrl);
    return objectUrl;
  };

  const fetchGeminiAudioUrl = useCallback(
    async (
      chunkText: string,
      snapshot: TtsPreferences,
      signal?: AbortSignal,
    ): Promise<string> => {
      const cacheKey = `gemini::${snapshot.geminiModel}::${snapshot.geminiVoiceId}::${snapshot.languageCode}::${snapshot.accent}::${snapshot.styleKey}::${chunkText}`;
      const existing = blobCacheRef.current.get(cacheKey);
      if (existing) {
        blobCacheRef.current.delete(cacheKey);
        blobCacheRef.current.set(cacheKey, existing);
        return existing;
      }

      const inflight = inflightFetchRef.current.get(cacheKey);
      if (inflight) return inflight;

      const promise = (async () => {
        const res = await fetch('/api/tts/generate', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({
            text: chunkText,
            voiceId: snapshot.geminiVoiceId,
            languageCode: snapshot.languageCode,
            styleKey: snapshot.styleKey,
            accent: snapshot.accent,
            speed: snapshot.rate,
            model: snapshot.geminiModel,
          }),
          signal,
        });

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(
            (errBody as {error?: string})?.error || `HTTP ${res.status}`,
          );
        }

        const blob = await res.blob();
        return cacheBlobUrl(cacheKey, blob);
      })();

      inflightFetchRef.current.set(cacheKey, promise);
      try {
        return await promise;
      } finally {
        inflightFetchRef.current.delete(cacheKey);
      }
    },
    [],
  );

  const fetchVieNeuAudioUrl = useCallback(
    async (
      chunkText: string,
      voiceId: string,
      signal?: AbortSignal,
    ): Promise<string> => {
      const cacheKey = `vieneu::${voiceId}::${chunkText}`;
      const existing = blobCacheRef.current.get(cacheKey);
      if (existing) {
        blobCacheRef.current.delete(cacheKey);
        blobCacheRef.current.set(cacheKey, existing);
        return existing;
      }

      const inflight = inflightFetchRef.current.get(cacheKey);
      if (inflight) return inflight;

      const promise = (async () => {
        const res = await fetch('/api/tts/vieneu', {
          method: 'POST',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({text: chunkText, voice: voiceId}),
          signal,
        });

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(
            (errBody as {error?: string})?.error || `HTTP ${res.status}`,
          );
        }

        const blob = await res.blob();
        return cacheBlobUrl(cacheKey, blob);
      })();

      inflightFetchRef.current.set(cacheKey, promise);
      try {
        return await promise;
      } finally {
        inflightFetchRef.current.delete(cacheKey);
      }
    },
    [],
  );

  const speakNextBrowserChunk = useCallback(
    (messageId: string, token: number) => {
      if (!browserSpeechSupported || token !== sessionTokenRef.current) return;
      const nextChunk = queueRef.current.shift();
      if (!nextChunk) {
        setChunkProgress(null);
        setActiveMessageId(null);
        setStatus('idle');
        return;
      }

      if (totalChunksRef.current > 0) {
        const currentIndex = totalChunksRef.current - queueRef.current.length;
        setChunkProgress({current: currentIndex, total: totalChunksRef.current});
      }

      activeEngineRef.current = 'browser';
      const synth = window.speechSynthesis;
      const utterance = new SpeechSynthesisUtterance(nextChunk);
      const activePrefs = prefsRef.current;
      const activeVoice = resolvedVoiceRef.current;

      if (activeVoice) {
        utterance.voice = activeVoice;
        utterance.lang = activeVoice.lang;
      } else {
        utterance.lang = 'vi-VN';
      }

      utterance.rate = activePrefs.rate;
      utterance.volume = activePrefs.muted ? 0 : activePrefs.volume;

      utterance.onend = () => {
        if (token !== sessionTokenRef.current) return;
        speakNextBrowserChunk(messageId, token);
      };

      utterance.onerror = (event) => {
        if (token !== sessionTokenRef.current) return;
        if (event.error === 'interrupted' || event.error === 'canceled') return;
        setTtsNotice(
          'Không thể phát giọng nói trên trình duyệt hiện tại. Ngài có thể chọn giọng Gemini TTS hoặc VieNeu-TTS.',
        );
        setActiveMessageId(null);
        setStatus('idle');
      };

      setStatus('speaking');
      synth.speak(utterance);
    },
    [browserSpeechSupported],
  );

  const speakNextAudioChunk = useCallback(
    async (
      messageId: string,
      token: number,
      engine: 'gemini' | 'vieneu',
      snapshot: TtsPreferences,
    ) => {
      if (token !== sessionTokenRef.current) return;
      const nextChunk = queueRef.current.shift();
      if (!nextChunk) {
        setChunkProgress(null);
        setActiveMessageId(null);
        setStatus('idle');
        return;
      }

      if (totalChunksRef.current > 0) {
        const currentIndex = totalChunksRef.current - queueRef.current.length;
        setChunkProgress({current: currentIndex, total: totalChunksRef.current});
      }

      activeEngineRef.current = engine;
      const controller = new AbortController();
      abortRef.current = controller;
      setStatus('loading');

      try {
        const audioUrl =
          engine === 'gemini'
            ? await fetchGeminiAudioUrl(nextChunk, snapshot, controller.signal)
            : await fetchVieNeuAudioUrl(
                nextChunk,
                snapshot.vieneuVoice || 'Hải Đăng',
                controller.signal,
              );

        if (token !== sessionTokenRef.current) return;

        // Prefetch upcoming chunk in background for seamless transition
        const upcoming = queueRef.current[0];
        if (upcoming) {
          if (engine === 'gemini') {
            void fetchGeminiAudioUrl(upcoming, snapshot).catch(() => {});
          } else {
            void fetchVieNeuAudioUrl(
              upcoming,
              snapshot.vieneuVoice || 'Hải Đăng',
            ).catch(() => {});
          }
        }

        if (!audioRef.current) {
          audioRef.current = new Audio();
        }
        const audio = audioRef.current;
        const activePrefs = prefsRef.current;
        audio.onended = null;
        audio.onerror = null;
        audio.src = audioUrl;
        audio.playbackRate = activePrefs.rate;
        audio.volume = activePrefs.muted ? 0 : activePrefs.volume;
        audio.muted = activePrefs.muted;

        audio.onended = () => {
          if (token !== sessionTokenRef.current) return;
          void speakNextAudioChunk(messageId, token, engine, snapshot);
        };

        audio.onerror = () => {
          if (token !== sessionTokenRef.current) return;
          setTtsNotice('Không thể phát tệp âm thanh đã tạo.');
          setActiveMessageId(null);
          setStatus('idle');
        };

        await audio.play();
        if (token !== sessionTokenRef.current) {
          audio.pause();
          return;
        }
        setStatus('speaking');
      } catch (err) {
        if (token !== sessionTokenRef.current || controller.signal.aborted) {
          return;
        }
        const detail = err instanceof Error ? err.message : '';
        if (browserSpeechSupported) {
          queueRef.current.unshift(nextChunk);
          setTtsNotice(
            detail
              ? `${detail} — Đã chuyển tạm sang giọng trình duyệt để đọc tiếp cho Ngài.`
              : 'Dịch vụ AI Voice tạm gián đoạn, đã chuyển sang giọng trình duyệt.',
          );
          speakNextBrowserChunk(messageId, token);
          return;
        }
        setTtsNotice(
          detail || 'Không thể tổng hợp giọng nói lúc này. Vui lòng thử lại.',
        );
        setActiveMessageId(null);
        setStatus('idle');
      }
    },
    [
      browserSpeechSupported,
      fetchGeminiAudioUrl,
      fetchVieNeuAudioUrl,
      speakNextBrowserChunk,
    ],
  );

  const speak = useCallback(
    (messageId: string, rawText: string) => {
      const snapshot = prefsRef.current;
      if (!snapshot.enabled) {
        setTtsNotice('Hệ thống giọng nói TTS đang tắt trong Voice Settings.');
        return;
      }
      if (snapshot.muted) {
        setTtsNotice('Âm thanh đang được tắt. Nhấn bật âm thanh để nghe AI đọc.');
        return;
      }

      const maxChunkLen = snapshot.engine === 'gemini' ? 420 : 240;
      const chunks = splitIntoSpeechChunks(rawText, maxChunkLen);
      if (chunks.length === 0) return;

      const useAudioEngine =
        (snapshot.engine === 'gemini' || snapshot.engine === 'vieneu') &&
        audioPlaybackSupported;

      if (!useAudioEngine && !browserSpeechSupported) {
        setTtsNotice('Trình duyệt hiện tại không hỗ trợ phát âm thanh Text-to-Speech.');
        return;
      }

      setTtsNotice(null);
      window.dispatchEvent(
        new CustomEvent<string>(TTS_CLAIM_EVENT, {detail: instanceIdRef.current}),
      );
      sessionTokenRef.current += 1;
      const token = sessionTokenRef.current;

      abortRef.current?.abort();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
      }
      if (browserSpeechSupported) {
        window.speechSynthesis.cancel();
      }

      queueRef.current = chunks;
      totalChunksRef.current = chunks.length;
      setChunkProgress({current: 1, total: chunks.length});
      setActiveMessageId(messageId);

      if (useAudioEngine) {
        setStatus('loading');
        void speakNextAudioChunk(
          messageId,
          token,
          snapshot.engine === 'vieneu' ? 'vieneu' : 'gemini',
          snapshot,
        );
      } else {
        setStatus('speaking');
        speakNextBrowserChunk(messageId, token);
      }
    },
    [
      audioPlaybackSupported,
      browserSpeechSupported,
      speakNextAudioChunk,
      speakNextBrowserChunk,
    ],
  );

  const pause = useCallback(() => {
    if (status !== 'speaking') return;
    if (
      (activeEngineRef.current === 'gemini' ||
        activeEngineRef.current === 'vieneu') &&
      audioRef.current
    ) {
      audioRef.current.pause();
      setStatus('paused');
      return;
    }
    if (browserSpeechSupported) {
      window.speechSynthesis.pause();
      setStatus('paused');
    }
  }, [browserSpeechSupported, status]);

  const resume = useCallback(() => {
    if (status !== 'paused') return;
    if (
      (activeEngineRef.current === 'gemini' ||
        activeEngineRef.current === 'vieneu') &&
      audioRef.current
    ) {
      void audioRef.current
        .play()
        .then(() => {
          setStatus('speaking');
        })
        .catch(() => {
          setStatus('idle');
        });
      return;
    }
    if (browserSpeechSupported) {
      window.speechSynthesis.resume();
      setStatus('speaking');
    }
  }, [browserSpeechSupported, status]);

  const toggleMute = useCallback(() => {
    setPrefs((prev) => {
      const nextMuted = !prev.muted;
      const next = {...prev, muted: nextMuted};
      saveTtsPreferences(next);
      if (nextMuted) {
        sessionTokenRef.current += 1;
        queueRef.current = [];
        abortRef.current?.abort();
        if (audioRef.current) {
          audioRef.current.pause();
          audioRef.current.src = '';
        }
        if (browserSpeechSupported) {
          window.speechSynthesis.cancel();
        }
        setActiveMessageId(null);
        setStatus('idle');
      }
      return next;
    });
    setTtsNotice(null);
  }, [browserSpeechSupported]);

  const updatePrefs = useCallback((patch: Partial<TtsPreferences>) => {
    setPrefs((prev) => {
      const next = {...prev, ...patch};
      saveTtsPreferences(next);
      return next;
    });
  }, []);

  const speakNewReplyIfEnabled = useCallback(
    (messageId: string, text: string) => {
      if (!speechSupported) return;
      if (
        !prefsRef.current.enabled ||
        !prefsRef.current.autoSpeak ||
        prefsRef.current.muted
      ) {
        return;
      }
      speak(messageId, text);
    },
    [speak, speechSupported],
  );

  return {
    speechSupported,
    browserSpeechSupported,
    voices,
    voicesLoaded,
    geminiVoices,
    resolvedGeminiVoice,
    vieneuVoices,
    resolvedVieNeuVoice,
    hasVietnameseVoice,
    resolvedVoice,
    prefs,
    updatePrefs,
    activeMessageId,
    status,
    chunkProgress,
    ttsNotice,
    clearTtsNotice: () => setTtsNotice(null),
    speak,
    pause,
    resume,
    stop,
    toggleMute,
    speakNewReplyIfEnabled,
  };
}

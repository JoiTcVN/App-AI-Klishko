import {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  AudioLines,
  CheckCircle2,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Save,
  Search,
  Sparkles,
  Square,
  Volume2,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_GEMINI_VOICES,
  DEFAULT_TTS_PREFS,
  GeminiTtsModelPref,
  GeminiTtsVoiceOption,
  TtsEngine,
  TtsPreferences,
  VoiceAccentFilter,
  VoiceLanguagePref,
  VoiceStyleKey,
  loadTtsPreferences,
  resetTtsPreferences,
  saveTtsPreferences,
} from '../../hooks/useSpeechSynthesis';

const DEFAULT_PREVIEW_TEXT =
  'Xin chào! Tôi là Raven, trợ lý AI của bạn. Hôm nay tôi có thể giúp gì cho bạn? Nếu bạn cần tìm kiếm thông tin, giải quyết công việc hay đơn giản là trò chuyện, cứ nói với tôi nhé.';

const BILINGUAL_RU_SAMPLE =
  'Xin chào! Tôi là Raven. Hôm nay chúng ta hãy cùng làm việc hiệu quả — Добро пожаловать, Ngài nhé!';

function formatAudioTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function VoiceSettingsSection() {
  const [draft, setDraft] = useState<TtsPreferences>(loadTtsPreferences);
  const [savedSnapshot, setSavedSnapshot] = useState<TtsPreferences>(loadTtsPreferences);

  const [voices, setVoices] = useState<GeminiTtsVoiceOption[]>(DEFAULT_GEMINI_VOICES);
  const [voicesLoading, setVoicesLoading] = useState(false);
  const [metadataNote, setMetadataNote] = useState<string>(
    'Gemini TTS API không cung cấp metadata vùng miền (Bắc/Trung/Nam) cho từng Voice ID. Vùng miền được hiển thị là chưa xác định từ API và được điều hướng qua style prompt; Ngài nên nghe thử thực tế để đánh giá.',
  );
  const [apiModelsChecked, setApiModelsChecked] = useState<string[]>([]);
  const [hasApiKey, setHasApiKey] = useState<boolean>(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterLanguage, setFilterLanguage] = useState<'all' | 'vi' | 'ru'>('all');
  const [filterGender, setFilterGender] = useState<'all' | 'male' | 'female' | 'unknown'>('all');
  const [filterAccent, setFilterAccent] = useState<'all' | VoiceAccentFilter>('all');
  const [filterStyle, setFilterStyle] = useState<'all' | VoiceStyleKey>('all');

  // Preview & Audio Player state
  const [previewText, setPreviewText] = useState(DEFAULT_PREVIEW_TEXT);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewMeta, setPreviewMeta] = useState<{
    modelUsed: string;
    voiceId: string;
    fallbackUsed: boolean;
    cacheHit: boolean;
  } | null>(null);

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Test Connection / Test Voice state
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    latencyMs?: number;
    suggestedModel?: string;
  } | null>(null);

  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewAbortRef = useRef<AbortController | null>(null);
  const activeObjectUrlRef = useRef<string | null>(null);
  const lastPreviewAtRef = useRef<number>(0);

  useEffect(() => {
    let active = true;
    setVoicesLoading(true);
    fetch('/api/tts/voices')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            voices?: GeminiTtsVoiceOption[];
            metadataNote?: string;
            apiModelsChecked?: string[];
            hasApiKey?: boolean;
          } | null,
        ) => {
          if (!active || !data) return;
          if (data.voices?.length) setVoices(data.voices);
          if (data.metadataNote) setMetadataNote(data.metadataNote);
          if (Array.isArray(data.apiModelsChecked)) setApiModelsChecked(data.apiModelsChecked);
          if (typeof data.hasApiKey === 'boolean') setHasApiKey(data.hasApiKey);
        },
      )
      .catch(() => {
        // Keep fallback metadata
      })
      .finally(() => {
        if (active) setVoicesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Cleanup audio and Object URLs on unmount
  useEffect(() => {
    return () => {
      previewAbortRef.current?.abort();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
        activeObjectUrlRef.current = null;
      }
    };
  }, []);

  // Sync live speed & volume on preview player
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = draft.rate;
      audioRef.current.volume = draft.muted ? 0 : draft.volume;
    }
  }, [draft.rate, draft.volume, draft.muted]);

  const filteredVoices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return voices.filter((v) => {
      if (filterGender !== 'all' && v.gender !== filterGender) return false;
      if (filterAccent !== 'all' && v.accentCategory !== filterAccent) return false;
      if (filterStyle !== 'all' && v.styleTag !== filterStyle) return false;
      if (
        filterLanguage !== 'all' &&
        !v.supportedLanguages.some((l) => l.toLowerCase().includes(filterLanguage))
      ) {
        return false;
      }
      if (q) {
        const hay = `${v.name} ${v.voiceId} ${v.coreDescriptor} ${v.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [voices, searchQuery, filterGender, filterAccent, filterStyle, filterLanguage]);

  const selectedVoiceMeta = useMemo(
    () =>
      voices.find((v) => v.voiceId === draft.geminiVoiceId) ??
      voices[0] ??
      DEFAULT_GEMINI_VOICES[0],
    [voices, draft.geminiVoiceId],
  );

  const isDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedSnapshot),
    [draft, savedSnapshot],
  );

  const stopPreviewAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    setIsPlaying(false);
    setCurrentTime(0);
  };

  const replaceAudioObjectUrl = (nextUrl: string) => {
    if (activeObjectUrlRef.current) {
      URL.revokeObjectURL(activeObjectUrlRef.current);
    }
    activeObjectUrlRef.current = nextUrl;
    setAudioUrl(nextUrl);
  };

  const handleVoiceChange = (nextVoiceId: string) => {
    // Cancel in-flight request & stop active audio when switching voice
    previewAbortRef.current?.abort();
    stopPreviewAudio();
    setPreviewError(null);
    setDraft((prev) => ({...prev, geminiVoiceId: nextVoiceId}));
  };

  const handlePreviewVoice = async () => {
    const cleanText = previewText.trim();
    if (!cleanText) {
      setPreviewError('Vui lòng nhập nội dung tiếng Việt hoặc tiếng Nga để nghe thử.');
      return;
    }
    if (cleanText.length > 1500) {
      setPreviewError('Văn bản nghe thử tối đa 1500 ký tự.');
      return;
    }

    const now = Date.now();
    if (previewLoading && now - lastPreviewAtRef.current < 400) {
      return;
    }
    lastPreviewAtRef.current = now;

    previewAbortRef.current?.abort();
    const controller = new AbortController();
    previewAbortRef.current = controller;

    stopPreviewAudio();
    setPreviewError(null);
    setPreviewLoading(true);

    try {
      const endpoint =
        draft.engine === 'vieneu' ? '/api/tts/vieneu' : '/api/tts/generate';
      const payload =
        draft.engine === 'vieneu'
          ? {text: cleanText.slice(0, 600), voice: draft.vieneuVoice}
          : {
              text: cleanText,
              voiceId: draft.geminiVoiceId,
              languageCode: draft.languageCode,
              styleKey: draft.styleKey,
              accent: draft.accent,
              speed: draft.rate,
              model: draft.geminiModel,
            };

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody = (await res.json().catch(() => ({}))) as {
          error?: string;
          suggestedModel?: string;
        };
        throw new Error(
          errBody.error ||
            `Lỗi tạo giọng nói (HTTP ${res.status}).${errBody.suggestedModel ? ` Gợi ý thử ${errBody.suggestedModel}.` : ''}`,
        );
      }

      const modelUsed =
        res.headers.get('X-Gemini-TTS-Model') ||
        (draft.engine === 'vieneu' ? 'vieneu-tts-v3-turbo' : 'gemini-3.8-flash-tts');
      const fallbackUsed = res.headers.get('X-Gemini-TTS-Fallback') === 'true';
      const cacheHit = res.headers.get('X-Gemini-TTS-Cache') === 'HIT';
      const voiceUsed =
        res.headers.get('X-Gemini-TTS-Voice') || draft.geminiVoiceId;

      const blob = await res.blob();
      if (controller.signal.aborted) return;

      const nextUrl = URL.createObjectURL(blob);
      replaceAudioObjectUrl(nextUrl);
      setPreviewMeta({modelUsed, voiceId: voiceUsed, fallbackUsed, cacheHit});
      setCurrentTime(0);
      setDuration(0);

      // Play once DOM audio element receives the new src
      window.setTimeout(() => {
        if (controller.signal.aborted || !audioRef.current) return;
        audioRef.current.playbackRate = draft.rate;
        audioRef.current.volume = draft.muted ? 0 : draft.volume;
        audioRef.current
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }, 40);
    } catch (err) {
      if (controller.signal.aborted) return;
      setPreviewError(
        err instanceof Error ? err.message : 'Không thể tạo âm thanh nghe thử lúc này.',
      );
    } finally {
      if (!controller.signal.aborted) {
        setPreviewLoading(false);
      }
    }
  };

  const handleToggleAudioPlay = () => {
    const audio = audioRef.current;
    if (!audio || !audioUrl) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.playbackRate = draft.rate;
      audio.volume = draft.muted ? 0 : draft.volume;
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setPreviewError('Trình duyệt không thể phát đoạn âm thanh này.'));
    }
  };

  const handleTestVoice = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/tts/test', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          voiceId: draft.geminiVoiceId,
          languageCode: draft.languageCode,
          styleKey: draft.styleKey,
          accent: draft.accent,
          model: draft.geminiModel,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
        latencyMs?: number;
        suggestedModel?: string;
        audioBase64?: string;
        mimeType?: string;
        modelUsed?: string;
        voiceId?: string;
        fallbackUsed?: boolean;
      };

      if (!res.ok || !data.ok) {
        setTestResult({
          ok: false,
          message: data.error || 'Kiểm tra kết nối Gemini TTS thất bại.',
          suggestedModel: data.suggestedModel,
        });
        return;
      }

      setTestResult({
        ok: true,
        message: data.message || 'Kết nối Gemini TTS thành công.',
        latencyMs: data.latencyMs,
      });

      if (data.audioBase64) {
        const binary = atob(data.audioBase64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        const blob = new Blob([bytes], {type: data.mimeType || 'audio/wav'});
        const nextUrl = URL.createObjectURL(blob);
        replaceAudioObjectUrl(nextUrl);
        setPreviewMeta({
          modelUsed: data.modelUsed || 'gemini-3.8-flash-tts',
          voiceId: data.voiceId || draft.geminiVoiceId,
          fallbackUsed: Boolean(data.fallbackUsed),
          cacheHit: false,
        });
        window.setTimeout(() => {
          if (!audioRef.current) return;
          audioRef.current.playbackRate = draft.rate;
          audioRef.current.volume = draft.muted ? 0 : draft.volume;
          audioRef.current
            .play()
            .then(() => setIsPlaying(true))
            .catch(() => setIsPlaying(false));
        }, 40);
      }
    } catch (err) {
      setTestResult({
        ok: false,
        message:
          err instanceof Error
            ? `Lỗi kết nối tới server TTS: ${err.message}`
            : 'Không thể kết nối tới endpoint /api/tts/test.',
      });
    } finally {
      setTesting(false);
    }
  };

  const handleSaveSettings = () => {
    saveTtsPreferences(draft);
    setSavedSnapshot(draft);
    setSaveNotice('Đã lưu cấu hình KLISHKO – VIETNAMESE VOICE SYSTEM và đồng bộ ngay với Trợ lý AI.');
    window.setTimeout(() => setSaveNotice(null), 4000);
  };

  const handleResetDefault = () => {
    previewAbortRef.current?.abort();
    stopPreviewAudio();
    const fresh = resetTtsPreferences();
    setDraft(fresh);
    setSavedSnapshot(fresh);
    setPreviewText(DEFAULT_PREVIEW_TEXT);
    setFilterLanguage('all');
    setFilterGender('all');
    setFilterAccent('all');
    setFilterStyle('all');
    setSearchQuery('');
    setSaveNotice('Đã khôi phục mặc định giọng Nam tiếng Việt (Algieba · Southern style).');
    window.setTimeout(() => setSaveNotice(null), 4000);
  };

  const resolvedGenderLabel = (g: GeminiTtsVoiceOption['gender']) => {
    if (g === 'male') return 'Male (Nam)';
    if (g === 'female') return 'Female (Nữ)';
    return 'Unknown (Chưa xác định)';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-2 rounded-lg border border-amber-400/35 bg-stone-950 px-2.5 py-1 text-[11px] font-semibold tracking-wider text-amber-300 uppercase">
            <AudioLines className="h-3.5 w-3.5" />
            <span>VOICE SETTINGS · RAVEN VOICE CONTROL</span>
          </div>
          <h3 className="mt-2 font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
            KLISHKO – VIETNAMESE VOICE SYSTEM
          </h3>
          <p className="mt-1 text-[13.5px] text-stone-600 dark:text-stone-400">
            Hệ thống giọng nói AI tiếng Việt &amp; tiếng Nga sử dụng Google Gemini TTS, ưu tiên ngữ điệu Nam Bộ tự nhiên, lịch sự và truyền cảm.
          </p>
        </div>

        {/* AUTO SPEAK ON / OFF & TTS Master Toggle */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDraft((p) => ({...p, autoSpeak: !p.autoSpeak}))}
            aria-pressed={draft.autoSpeak}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-[12.5px] font-semibold transition-all cursor-pointer ${
              draft.autoSpeak
                ? 'border-amber-400/60 bg-stone-950 text-amber-300 shadow-[0_6px_20px_rgba(212,175,55,0.22)]'
                : 'border-stone-900/15 bg-white/80 text-stone-700 hover:bg-white dark:border-amber-200/20 dark:bg-[#1C1914] dark:text-stone-300'
            }`}
          >
            <Zap className={`h-3.5 w-3.5 ${draft.autoSpeak ? 'text-amber-300' : 'text-stone-400'}`} />
            <span>AUTO SPEAK: {draft.autoSpeak ? 'ON' : 'OFF'}</span>
          </button>

          <button
            type="button"
            onClick={() => setDraft((p) => ({...p, enabled: !p.enabled}))}
            aria-pressed={draft.enabled}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[12.5px] font-semibold transition-all cursor-pointer ${
              draft.enabled
                ? 'border-amber-500/40 bg-amber-500/15 text-amber-950 dark:text-amber-200'
                : 'border-stone-900/15 bg-stone-900/5 text-stone-500 dark:border-white/10 dark:text-stone-400'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" />
            <span>TTS: {draft.enabled ? 'Bật' : 'Tắt'}</span>
          </button>
        </div>
      </div>

      {/* Raven Dark Console Container */}
      <div className="rounded-3xl border border-amber-400/25 bg-[#110F0B] p-5 sm:p-6 text-[#F6F2E9] shadow-[0_18px_48px_rgba(12,10,6,0.28)] space-y-6">
        {/* Status Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-200/12 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-400/12 text-amber-300">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <div className="text-[13.5px] font-bold tracking-wide text-amber-200">
                RAVEN VOICE CONTROL
              </div>
              <div className="text-[11.5px] text-stone-400">
                {hasApiKey
                  ? apiModelsChecked.length > 0
                    ? `Model sẵn sàng: ${apiModelsChecked.join(', ')}`
                    : 'Đang dùng cấu hình Gemini 3.8 TTS (v1beta)'
                  : 'Chưa phát hiện GEMINI_API_KEY trong Settings > Secrets'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Chọn bộ máy TTS"
              value={draft.engine}
              onChange={(e) =>
                setDraft((p) => ({...p, engine: e.target.value as TtsEngine}))
              }
              className="rounded-xl border border-amber-200/20 bg-[#1B1812] px-3 py-1.5 text-[12.5px] font-medium text-amber-100 focus:border-amber-400 focus:outline-none"
            >
              <option value="gemini">Gemini TTS (Klishko Vietnamese Voice)</option>
              <option value="vieneu">VieNeu-TTS (AI Tiếng Việt)</option>
              <option value="browser">Trình duyệt (Web Speech API)</option>
            </select>

            {draft.engine === 'gemini' && (
              <select
                aria-label="Chọn model Gemini TTS"
                value={draft.geminiModel}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    geminiModel: e.target.value as GeminiTtsModelPref,
                  }))
                }
                className="rounded-xl border border-amber-200/20 bg-[#1B1812] px-3 py-1.5 text-[12.5px] font-medium text-amber-100 focus:border-amber-400 focus:outline-none"
              >
                <option value="auto">Auto (Ưu tiên 3.8 Flash TTS → Flash-Lite)</option>
                <option value="gemini-3.8-flash-tts">Gemini 3.8 Flash TTS</option>
                <option value="gemini-3.8-flash-lite-tts">Gemini 3.8 Flash-Lite TTS (Nhanh)</option>
              </select>
            )}
          </div>
        </div>

        {/* 1. VOICE SELECTION & FILTERS */}
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-[14px] font-semibold text-amber-200">
              1. Voice Selection ({filteredVoices.length} giọng khả dụng)
            </h4>
            {voicesLoading && (
              <span className="inline-flex items-center gap-1.5 text-[11.5px] text-amber-300">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                <span>Đang tải danh sách giọng...</span>
              </span>
            )}
          </div>

          {/* Search & Metadata Filters */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <div className="flex items-center rounded-xl border border-amber-200/15 bg-[#1A1712] px-3 py-2 focus-within:border-amber-400/60">
              <Search className="mr-2 h-3.5 w-3.5 shrink-0 text-stone-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm tên / Voice ID..."
                aria-label="Tìm kiếm giọng nói"
                className="w-full bg-transparent text-[12.5px] text-[#FAF8F3] placeholder:text-stone-500 focus:outline-none"
              />
            </div>

            <select
              aria-label="Lọc ngôn ngữ"
              value={filterLanguage}
              onChange={(e) =>
                setFilterLanguage(e.target.value as 'all' | 'vi' | 'ru')
              }
              className="rounded-xl border border-amber-200/15 bg-[#1A1712] px-3 py-2 text-[12.5px] text-[#FAF8F3] focus:border-amber-400/60 focus:outline-none"
            >
              <option value="all">Language: Tất cả (Việt / Nga)</option>
              <option value="vi">Language: Vietnamese (vi-VN)</option>
              <option value="ru">Language: Russian (ru-RU)</option>
            </select>

            <select
              aria-label="Lọc giới tính"
              value={filterGender}
              onChange={(e) =>
                setFilterGender(
                  e.target.value as 'all' | 'male' | 'female' | 'unknown',
                )
              }
              className="rounded-xl border border-amber-200/15 bg-[#1A1712] px-3 py-2 text-[12.5px] text-[#FAF8F3] focus:border-amber-400/60 focus:outline-none"
            >
              <option value="all">Gender: All</option>
              <option value="male">Gender: Male (Nam)</option>
              <option value="female">Gender: Female (Nữ)</option>
              <option value="unknown">Gender: Unknown</option>
            </select>

            <select
              aria-label="Lọc vùng miền"
              value={filterAccent}
              onChange={(e) =>
                setFilterAccent(e.target.value as 'all' | VoiceAccentFilter)
              }
              className="rounded-xl border border-amber-200/15 bg-[#1A1712] px-3 py-2 text-[12.5px] text-[#FAF8F3] focus:border-amber-400/60 focus:outline-none"
            >
              <option value="all">Accent: All (Theo metadata)</option>
              <option value="southern">Accent: Southern</option>
              <option value="northern">Accent: Northern</option>
              <option value="central">Accent: Central</option>
              <option value="other">Accent: Other / Chưa xác định</option>
            </select>

            <select
              aria-label="Lọc phong cách"
              value={filterStyle}
              onChange={(e) =>
                setFilterStyle(e.target.value as 'all' | VoiceStyleKey)
              }
              className="rounded-xl border border-amber-200/15 bg-[#1A1712] px-3 py-2 text-[12.5px] text-[#FAF8F3] focus:border-amber-400/60 focus:outline-none"
            >
              <option value="all">Style: All</option>
              <option value="natural">Style: Natural</option>
              <option value="friendly">Style: Warm / Friendly</option>
              <option value="professional">Style: Professional</option>
              <option value="calm">Style: Calm</option>
            </select>
          </div>

          {/* Honest notice when filtering regional accent */}
          {(filterAccent === 'southern' ||
            filterAccent === 'northern' ||
            filterAccent === 'central') && (
            <div className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3.5 py-2.5 text-[12px] text-amber-200">
              {metadataNote}
            </div>
          )}

          {/* Voice Select Dropdown + Metadata Inspector */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div>
              <label
                htmlFor="klishko-voice-select"
                className="block text-[12px] font-medium text-stone-300"
              >
                Chọn Voice ID (Gemini TTS Prebuilt Voices)
              </label>
              <select
                id="klishko-voice-select"
                value={draft.geminiVoiceId}
                onChange={(e) => handleVoiceChange(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-amber-300/25 bg-[#1A1712] px-3.5 py-2.5 text-[13px] text-[#FAF8F3] focus:border-amber-400 focus:outline-none"
              >
                {filteredVoices.length === 0 ? (
                  <option value={draft.geminiVoiceId}>
                    Không có giọng khớp bộ lọc — giữ {draft.geminiVoiceId}
                  </option>
                ) : (
                  filteredVoices.map((v) => (
                    <option key={v.voiceId} value={v.voiceId}>
                      {v.name} (ID: {v.voiceId}) · {v.gender === 'male' ? 'Nam' : v.gender === 'female' ? 'Nữ' : 'Unknown'} · {v.coreDescriptor}
                      {v.recommendedForVietnameseMale ? ' ★' : ''}
                    </option>
                  ))
                )}
              </select>
              <p className="mt-1.5 text-[11.5px] text-stone-400">
                {metadataNote}
              </p>
            </div>

            {/* Selected Voice Metadata Card */}
            <div className="rounded-2xl border border-amber-200/15 bg-[#191611] p-4 space-y-2 text-[12.5px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-amber-200">
                  {selectedVoiceMeta.name}{' '}
                  <span className="font-mono text-[11.5px] text-stone-400">
                    ({selectedVoiceMeta.voiceId})
                  </span>
                </span>
                <span className="rounded-lg border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-[11px] font-medium text-amber-300">
                  {selectedVoiceMeta.coreDescriptor}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[12px] text-stone-300">
                <div>
                  <span className="text-stone-500">Giới tính:</span>{' '}
                  {resolvedGenderLabel(selectedVoiceMeta.gender)}
                </div>
                <div>
                  <span className="text-stone-500">Vùng miền API:</span>{' '}
                  {selectedVoiceMeta.region ?? 'Chưa xác định'}
                </div>
                <div className="col-span-2">
                  <span className="text-stone-500">Ngôn ngữ hỗ trợ:</span>{' '}
                  {selectedVoiceMeta.supportedLanguages.join(', ')}
                </div>
              </div>
              <p className="text-[12px] leading-relaxed text-stone-400">
                {selectedVoiceMeta.description}
              </p>
            </div>
          </div>
        </div>

        {/* 2. VOICE PARAMETERS & STYLE */}
        <div className="border-t border-amber-200/12 pt-5 space-y-4">
          <h4 className="text-[14px] font-semibold text-amber-200">
            2. Voice Style &amp; Voice Parameters
          </h4>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="voice-language-pref"
                className="block text-[12px] font-medium text-stone-300"
              >
                Ngôn ngữ ưu tiên
              </label>
              <select
                id="voice-language-pref"
                value={draft.languageCode}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    languageCode: e.target.value as VoiceLanguagePref,
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-amber-200/15 bg-[#1A1712] px-3 py-2 text-[12.5px] text-[#FAF8F3]"
              >
                <option value="vi-VN, ru">Tiếng Việt + Tiếng Nga (vi-VN, ru)</option>
                <option value="vi-VN">Tiếng Việt (vi-VN)</option>
                <option value="ru-RU">Tiếng Nga (ru-RU)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="voice-accent-pref"
                className="block text-[12px] font-medium text-stone-300"
              >
                Accent Preference (Prompt)
              </label>
              <select
                id="voice-accent-pref"
                value={draft.accent}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    accent: e.target.value as VoiceAccentFilter,
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-amber-200/15 bg-[#1A1712] px-3 py-2 text-[12.5px] text-[#FAF8F3]"
              >
                <option value="southern">Southern Vietnamese (Miền Nam)</option>
                <option value="northern">Northern Vietnamese (Miền Bắc)</option>
                <option value="central">Central Vietnamese (Miền Trung)</option>
                <option value="other">Trung tính / Tự nhiên</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="voice-style-pref"
                className="block text-[12px] font-medium text-stone-300"
              >
                Voice Style
              </label>
              <select
                id="voice-style-pref"
                value={draft.styleKey}
                onChange={(e) =>
                  setDraft((p) => ({
                    ...p,
                    styleKey: e.target.value as VoiceStyleKey,
                  }))
                }
                className="mt-1.5 w-full rounded-xl border border-amber-200/15 bg-[#1A1712] px-3 py-2 text-[12.5px] text-[#FAF8F3]"
              >
                <option value="natural">Natural (Tự nhiên, người thật)</option>
                <option value="friendly">Friendly (Ấm áp, thân thiện)</option>
                <option value="professional">Professional (Trang trọng, rõ ràng)</option>
                <option value="calm">Calm (Điềm tĩnh, nhẹ nhàng)</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="voice-speed-range"
                className="flex items-center justify-between text-[12px] font-medium text-stone-300"
              >
                <span>Speaking Speed</span>
                <span className="font-mono text-amber-300 tabular-nums">
                  {draft.rate.toFixed(2)}x
                </span>
              </label>
              <input
                id="voice-speed-range"
                type="range"
                min={0.75}
                max={1.25}
                step={0.05}
                value={draft.rate}
                onChange={(e) =>
                  setDraft((p) => ({...p, rate: Number(e.target.value)}))
                }
                className="mt-3 w-full accent-amber-400 cursor-pointer"
              />
              <div className="mt-1 flex justify-between text-[10.5px] text-stone-500">
                <span>0.75x</span>
                <span>1.00x</span>
                <span>1.25x</span>
              </div>
            </div>
          </div>

          <div>
            <label
              htmlFor="voice-volume-range"
              className="flex items-center justify-between text-[12px] font-medium text-stone-300"
            >
              <span>Âm lượng phát</span>
              <span className="font-mono text-amber-300 tabular-nums">
                {Math.round(draft.volume * 100)}%
              </span>
            </label>
            <input
              id="voice-volume-range"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={draft.volume}
              onChange={(e) =>
                setDraft((p) => ({...p, volume: Number(e.target.value)}))
              }
              className="mt-2 w-full accent-amber-400 cursor-pointer"
            />
          </div>
        </div>

        {/* 3. VOICE PREVIEW & HTML5 AUDIO PLAYER */}
        <div className="border-t border-amber-200/12 pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-[14px] font-semibold text-amber-200">
              3. Voice Preview &amp; Audio Player
            </h4>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewText(DEFAULT_PREVIEW_TEXT)}
                className="rounded-lg border border-amber-200/15 bg-[#1A1712] px-2.5 py-1 text-[11px] text-stone-300 hover:border-amber-400/40 hover:text-amber-200 cursor-pointer"
              >
                Câu mẫu Raven
              </button>
              <button
                type="button"
                onClick={() => setPreviewText(BILINGUAL_RU_SAMPLE)}
                className="rounded-lg border border-amber-200/15 bg-[#1A1712] px-2.5 py-1 text-[11px] text-stone-300 hover:border-amber-400/40 hover:text-amber-200 cursor-pointer"
              >
                Mẫu Việt – Nga
              </button>
            </div>
          </div>

          <textarea
            rows={3}
            value={previewText}
            onChange={(e) => setPreviewText(e.target.value)}
            maxLength={1500}
            aria-label="Nội dung văn bản để nghe thử giọng nói"
            placeholder="Nhập đoạn văn bản tiếng Việt hoặc tiếng Nga để nghe thử..."
            className="w-full rounded-2xl border border-amber-200/15 bg-[#1A1712] p-3.5 text-[13px] leading-relaxed text-[#FAF8F3] placeholder:text-stone-500 focus:border-amber-400 focus:outline-none"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handlePreviewVoice}
              disabled={previewLoading}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-2.5 text-[13px] font-bold text-stone-950 shadow-[0_8px_22px_rgba(212,175,55,0.28)] transition-all hover:brightness-105 disabled:opacity-60 cursor-pointer"
            >
              {previewLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang tạo giọng nói...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 fill-stone-950" />
                  <span>Preview Voice</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleTestVoice}
              disabled={testing}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-300/30 bg-[#1C1812] px-3.5 py-2.5 text-[12.5px] font-semibold text-amber-200 hover:bg-[#241F17] disabled:opacity-60 cursor-pointer"
            >
              {testing ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <AudioLines className="h-4 w-4" />
              )}
              <span>Test Voice</span>
            </button>
          </div>

          {previewError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-950/40 px-3.5 py-2.5 text-[12.5px] text-rose-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <span>{previewError}</span>
            </div>
          )}

          {testResult && (
            <div
              className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-[12.5px] ${
                testResult.ok
                  ? 'border-amber-400/35 bg-amber-400/10 text-amber-200'
                  : 'border-rose-500/35 bg-rose-950/40 text-rose-200'
              }`}
            >
              {testResult.ok ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              ) : (
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              )}
              <div>
                <div>{testResult.message}</div>
                {typeof testResult.latencyMs === 'number' && (
                  <div className="mt-0.5 font-mono text-[11px] text-amber-300/80">
                    Độ trễ: {testResult.latencyMs}ms
                  </div>
                )}
                {!testResult.ok && testResult.suggestedModel && (
                  <div className="mt-0.5 text-[11.5px] text-amber-200">
                    Đề xuất: thử chuyển sang model {testResult.suggestedModel} hoặc kiểm tra GEMINI_API_KEY.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Custom HTML5 Audio Player */}
          <audio
            ref={audioRef}
            src={audioUrl ?? undefined}
            onLoadedMetadata={() => {
              if (audioRef.current && Number.isFinite(audioRef.current.duration)) {
                setDuration(audioRef.current.duration);
              }
            }}
            onTimeUpdate={() => {
              if (audioRef.current) {
                setCurrentTime(audioRef.current.currentTime);
              }
            }}
            onEnded={() => {
              setIsPlaying(false);
            }}
            onError={() => {
              setIsPlaying(false);
              setPreviewError('Không thể giải mã tệp âm thanh WAV trả về.');
            }}
          />

          {audioUrl && (
            <div className="rounded-2xl border border-amber-300/25 bg-[#181510] p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleAudioPlay}
                    aria-label={isPlaying ? 'Tạm dừng' : 'Phát'}
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-400 text-stone-950 hover:brightness-105 cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="h-4 w-4" />
                    ) : (
                      <Play className="h-4 w-4 ml-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={stopPreviewAudio}
                    aria-label="Dừng phát"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-amber-200/20 bg-[#221E17] text-stone-200 hover:text-amber-300 cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!audioRef.current) return;
                      audioRef.current.currentTime = 0;
                      audioRef.current
                        .play()
                        .then(() => setIsPlaying(true))
                        .catch(() => {});
                    }}
                    aria-label="Phát lại"
                    className="rounded-lg border border-amber-200/15 px-2.5 py-1 text-[11.5px] text-stone-300 hover:text-amber-200 cursor-pointer"
                  >
                    Phát lại
                  </button>
                </div>

                {previewMeta && (
                  <span className="font-mono text-[11px] text-stone-400">
                    {previewMeta.modelUsed} · {previewMeta.voiceId}
                    {previewMeta.fallbackUsed ? ' (Fallback)' : ''}
                    {previewMeta.cacheHit ? ' · Cached' : ''}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                <span className="font-mono text-[11px] tabular-nums text-stone-400">
                  {formatAudioTime(currentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.05}
                  value={currentTime}
                  onChange={(e) => {
                    const next = Number(e.target.value);
                    setCurrentTime(next);
                    if (audioRef.current) audioRef.current.currentTime = next;
                  }}
                  aria-label="Thanh tiến trình nghe thử"
                  className="h-1.5 flex-1 accent-amber-400 cursor-pointer"
                />
                <span className="font-mono text-[11px] tabular-nums text-stone-400">
                  {formatAudioTime(duration)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* 4. SAVE / RESET BAR */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-amber-200/12 pt-4">
          <div className="text-[12px] text-stone-400">
            {saveNotice ? (
              <span className="inline-flex items-center gap-1.5 text-amber-300 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{saveNotice}</span>
              </span>
            ) : isDirty ? (
              <span className="text-amber-300">
                Có thay đổi Voice Settings chưa lưu.
              </span>
            ) : (
              <span>
                Đang lưu tại LocalStorage · Mặc định: {DEFAULT_TTS_PREFS.geminiVoiceId} (Southern style).
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-200/20 bg-[#1B1812] px-3.5 py-2 text-[12.5px] font-medium text-stone-200 hover:border-amber-300/40 hover:text-amber-200 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Default</span>
            </button>

            <button
              type="button"
              onClick={handleSaveSettings}
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-[12.5px] font-bold text-stone-950 hover:brightness-105 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save Settings</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

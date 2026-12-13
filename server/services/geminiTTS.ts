import {GoogleGenAI} from '@google/genai';
import {
  classifyGeminiError,
  getGeminiClient,
  getRawApiKey,
  recordQuotaAndLog,
  sanitizeErrorText,
} from './gemini/geminiRuntime.ts';

export type GeminiTtsModelId = 'gemini-3.8-flash-tts' | 'gemini-3.8-flash-lite-tts';
export type VoiceGender = 'male' | 'female' | 'unknown';
export type VoiceAccentFilter = 'southern' | 'northern' | 'central' | 'other';
export type VoiceStyleKey = 'natural' | 'friendly' | 'professional' | 'calm';

export interface GeminiTtsVoiceMetadata {
  voiceId: string;
  name: string;
  supportedLanguages: string[];
  gender: VoiceGender;
  /** Regional accent is NOT exposed by Gemini prebuilt voice metadata; never fabricated. */
  region: string | null;
  accentCategory: VoiceAccentFilter;
  accentNote: string;
  styleTag: VoiceStyleKey;
  coreDescriptor: string;
  description: string;
  recommendedForVietnameseMale?: boolean;
}

export const DEFAULT_SOUTHERN_VIETNAMESE_STYLE_PROMPT =
  'Natural native Vietnamese male speaker with a Southern Vietnamese accent. Warm, friendly, conversational, relaxed and human-like delivery. Clear Vietnamese pronunciation, accurate tones, natural Southern Vietnamese intonation, moderate speaking speed, smooth sentence transitions. Avoid robotic speech, excessive dramatization and unnatural pauses.';

const STYLE_PROMPT_TEMPLATES: Record<VoiceStyleKey, string> = {
  natural:
    'Natural, warm, conversational, relaxed and human-like delivery. Clear pronunciation, accurate Vietnamese tones, smooth sentence transitions. Avoid robotic speech and unnatural pauses.',
  friendly:
    'Warm, friendly, approachable, pleasant conversational tone. Clear pronunciation, accurate Vietnamese tones, gentle natural warmth.',
  professional:
    'Formal, polite, articulate, clear and composed personal assistant tone. Crisp pronunciation, steady pacing, respectful intonation.',
  calm:
    'Calm, gentle, measured, reassuring and unhurried delivery. Soft pacing, clear tones, soothing natural clarity.',
};

const ACCENT_PROMPT_HINTS: Record<VoiceAccentFilter, string> = {
  southern: 'Southern Vietnamese accent and natural Southern Vietnamese intonation',
  northern: 'Northern Vietnamese accent and standard Northern Vietnamese intonation',
  central: 'Central Vietnamese accent and natural Central Vietnamese intonation',
  other: 'natural native intonation',
};

const OFFICIAL_GEMINI_TTS_VOICES: GeminiTtsVoiceMetadata[] = [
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
    voiceId: 'Umbriel',
    name: 'Umbriel',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'calm',
    coreDescriptor: 'Easy-going',
    description: 'Giọng nam thoải mái, thư thái, nhịp điệu tự nhiên.',
    recommendedForVietnameseMale: true,
  },
  {
    voiceId: 'Schedar',
    name: 'Schedar',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'calm',
    coreDescriptor: 'Even',
    description: 'Giọng nam điềm tĩnh, nhịp đều đặn, trang trọng.',
  },
  {
    voiceId: 'Sadaltager',
    name: 'Sadaltager',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'professional',
    coreDescriptor: 'Knowledgeable',
    description: 'Giọng nam đĩnh đạc, am hiểu, phù hợp trợ lý công việc.',
  },
  {
    voiceId: 'Orus',
    name: 'Orus',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'professional',
    coreDescriptor: 'Firm',
    description: 'Giọng nam dứt khoát, rõ ràng và uy tín.',
  },
  {
    voiceId: 'Puck',
    name: 'Puck',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'friendly',
    coreDescriptor: 'Upbeat',
    description: 'Giọng nam tươi tắn, năng động và hoạt bát.',
  },
  {
    voiceId: 'Fenrir',
    name: 'Fenrir',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'friendly',
    coreDescriptor: 'Excitable',
    description: 'Giọng nam giàu năng lượng, biểu cảm mạnh.',
  },
  {
    voiceId: 'Sadachbia',
    name: 'Sadachbia',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'friendly',
    coreDescriptor: 'Lively',
    description: 'Giọng nam sinh động, linh hoạt trong hội thoại.',
  },
  {
    voiceId: 'Zubenelgenubi',
    name: 'Zubenelgenubi',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'natural',
    coreDescriptor: 'Casual',
    description: 'Giọng nam đời thường, tự nhiên như giao tiếp hàng ngày.',
  },
  {
    voiceId: 'Enceladus',
    name: 'Enceladus',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'calm',
    coreDescriptor: 'Breathy',
    description: 'Giọng nam nhẹ, hơi ấm áp và thư giãn.',
  },
  {
    voiceId: 'Alnilam',
    name: 'Alnilam',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'professional',
    coreDescriptor: 'Firm',
    description: 'Giọng nam chắc chắn, rõ nét.',
  },
  {
    voiceId: 'Algenib',
    name: 'Algenib',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'natural',
    coreDescriptor: 'Gravelly',
    description: 'Giọng nam khàn trầm, cá tính.',
  },
  {
    voiceId: 'Rasalgethi',
    name: 'Rasalgethi',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'male',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'professional',
    coreDescriptor: 'Informative',
    description: 'Giọng nam thuyết trình, phân tích rõ ràng.',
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
  {
    voiceId: 'Zephyr',
    name: 'Zephyr',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'female',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'friendly',
    coreDescriptor: 'Bright',
    description: 'Giọng nữ sáng, rõ, tích cực.',
  },
  {
    voiceId: 'Aoede',
    name: 'Aoede',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'female',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'natural',
    coreDescriptor: 'Breezy',
    description: 'Giọng nữ nhẹ nhàng, tự nhiên và thoáng đạt.',
  },
  {
    voiceId: 'Sulafat',
    name: 'Sulafat',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'female',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'friendly',
    coreDescriptor: 'Warm',
    description: 'Giọng nữ ấm áp, thân thiện.',
  },
  {
    voiceId: 'Vindemiatrix',
    name: 'Vindemiatrix',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'female',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'calm',
    coreDescriptor: 'Gentle',
    description: 'Giọng nữ dịu dàng, từ tốn.',
  },
  {
    voiceId: 'Achernar',
    name: 'Achernar',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'female',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'calm',
    coreDescriptor: 'Soft',
    description: 'Giọng nữ mềm mại, êm ái.',
  },
  {
    voiceId: 'Despina',
    name: 'Despina',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'female',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'natural',
    coreDescriptor: 'Smooth',
    description: 'Giọng nữ mượt mà, dễ chịu.',
  },
  {
    voiceId: 'Erinome',
    name: 'Erinome',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'female',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'professional',
    coreDescriptor: 'Clear',
    description: 'Giọng nữ rõ ràng, chuẩn mực.',
  },
  {
    voiceId: 'Callirrhoe',
    name: 'Callirrhoe',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'female',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'calm',
    coreDescriptor: 'Easy-going',
    description: 'Giọng nữ thoải mái, tự nhiên.',
  },
  {
    voiceId: 'Leda',
    name: 'Leda',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'female',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'friendly',
    coreDescriptor: 'Youthful',
    description: 'Giọng nữ trẻ trung, thanh thoát.',
  },
  {
    voiceId: 'Autonoe',
    name: 'Autonoe',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'female',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'friendly',
    coreDescriptor: 'Bright',
    description: 'Giọng nữ tươi sáng, rạng rỡ.',
  },
  {
    voiceId: 'Laomedeia',
    name: 'Laomedeia',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'female',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'friendly',
    coreDescriptor: 'Upbeat',
    description: 'Giọng nữ sôi nổi, vui vẻ.',
  },
  {
    voiceId: 'Gacrux',
    name: 'Gacrux',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'female',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'professional',
    coreDescriptor: 'Mature',
    description: 'Giọng nữ trưởng thành, chững chạc.',
  },
  {
    voiceId: 'Pulcherrima',
    name: 'Pulcherrima',
    supportedLanguages: ['vi-VN', 'ru-RU', 'en-US', 'Multilingual'],
    gender: 'female',
    region: null,
    accentCategory: 'other',
    accentNote: 'Chưa xác định từ API (điều hướng bằng style prompt)',
    styleTag: 'professional',
    coreDescriptor: 'Forward',
    description: 'Giọng nữ trực diện, tự tin.',
  },
];

const VALID_VOICE_IDS = new Set(OFFICIAL_GEMINI_TTS_VOICES.map((v) => v.voiceId));

// Module-scope dedicated v1beta client for Gemini TTS (speechMetadata & speechConfig require v1beta).
let cachedApiKey: string | null = null;
let cachedTtsAi: GoogleGenAI | null = null;

export function getTtsGeminiClient(): GoogleGenAI | null {
  const apiKey = getRawApiKey();
  if (!apiKey) return null;
  if (!cachedTtsAi || cachedApiKey !== apiKey) {
    cachedApiKey = apiKey;
    cachedTtsAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return cachedTtsAi;
}

interface CachedGeminiAudio {
  wavBuffer: Buffer;
  modelUsed: string;
  createdAt: number;
}

const geminiAudioCache = new Map<string, CachedGeminiAudio>();
const MAX_GEMINI_CACHE = 40;

function getCached(key: string): CachedGeminiAudio | undefined {
  const hit = geminiAudioCache.get(key);
  if (!hit) return undefined;
  geminiAudioCache.delete(key);
  geminiAudioCache.set(key, hit);
  return hit;
}

function setCached(key: string, entry: CachedGeminiAudio): void {
  if (geminiAudioCache.has(key)) {
    geminiAudioCache.delete(key);
  } else if (geminiAudioCache.size >= MAX_GEMINI_CACHE) {
    const oldest = geminiAudioCache.keys().next().value;
    if (oldest) geminiAudioCache.delete(oldest);
  }
  geminiAudioCache.set(key, entry);
}

/**
 * Validates whether raw audio bytes already have a RIFF/WAVE header.
 * If the response returned raw PCM (e.g. audio/L16 or audio/pcm without RIFF header),
 * prepends an accurate 44-byte RIFF PCM header; never blindly assumes raw PCM is complete WAV.
 */
export function ensureWavBuffer(rawBuffer: Buffer, mimeType?: string): Buffer {
  if (
    rawBuffer.length >= 12 &&
    rawBuffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    rawBuffer.subarray(8, 12).toString('ascii') === 'WAVE'
  ) {
    return rawBuffer;
  }

  const lowerMime = (mimeType || '').toLowerCase();
  if (
    lowerMime.includes('l16') ||
    lowerMime.includes('pcm') ||
    !lowerMime.includes('wav')
  ) {
    const rateMatch = lowerMime.match(/rate=(\d{4,6})/);
    const sampleRate = rateMatch ? Number(rateMatch[1]) : 24000;
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
    const blockAlign = (numChannels * bitsPerSample) / 8;

    const header = Buffer.alloc(44);
    header.write('RIFF', 0, 'ascii');
    header.writeUInt32LE(36 + rawBuffer.length, 4);
    header.write('WAVE', 8, 'ascii');
    header.write('fmt ', 12, 'ascii');
    header.writeUInt32LE(16, 16); // PCM subchunk size
    header.writeUInt16LE(1, 20); // Linear PCM format
    header.writeUInt16LE(numChannels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitsPerSample, 34);
    header.write('data', 36, 'ascii');
    header.writeUInt32LE(rawBuffer.length, 40);

    return Buffer.concat([header, rawBuffer]);
  }

  return rawBuffer;
}

export function buildGeminiTtsStylePrompt(params: {
  customStyle?: string;
  styleKey?: VoiceStyleKey;
  accent?: VoiceAccentFilter;
  languageCode?: string;
  gender?: VoiceGender;
  speed?: number;
}): string {
  const rawCustom = params.customStyle?.trim();
  if (rawCustom && rawCustom.length >= 24) {
    return rawCustom.slice(0, 500);
  }

  const lang = (params.languageCode || 'vi-VN').toLowerCase();
  const isRuOnly = lang === 'ru' || lang === 'ru-ru';
  const isViRu = lang.includes('vi') && lang.includes('ru');

  const genderLabel =
    params.gender === 'female' ? 'female speaker' : 'male speaker';
  const accentHint =
    isRuOnly
      ? 'natural native Russian pronunciation and intonation'
      : ACCENT_PROMPT_HINTS[params.accent || 'southern'];
  const styleBody =
    STYLE_PROMPT_TEMPLATES[params.styleKey || 'natural'];
  const speedHint =
    typeof params.speed === 'number' && params.speed < 0.9
      ? 'Slightly unhurried, gentle speaking pace.'
      : typeof params.speed === 'number' && params.speed > 1.1
        ? 'Moderately brisk, crisp speaking pace.'
        : 'Moderate speaking speed.';

  if (isRuOnly) {
    return `Natural native Russian ${genderLabel} with ${accentHint}. ${styleBody} ${speedHint}`;
  }
  if (isViRu) {
    return `Natural native Vietnamese ${genderLabel} with a ${accentHint}, also capable of pronouncing Russian words accurately. ${styleBody} ${speedHint}`;
  }
  if (
    (params.accent || 'southern') === 'southern' &&
    (params.styleKey || 'natural') === 'natural' &&
    (!params.gender || params.gender === 'male')
  ) {
    return DEFAULT_SOUTHERN_VIETNAMESE_STYLE_PROMPT;
  }

  return `Natural native Vietnamese ${genderLabel} with a ${accentHint}. ${styleBody} Clear Vietnamese pronunciation and accurate tones. ${speedHint}`;
}

export async function listGeminiTtsVoices(filters?: {
  q?: string;
  gender?: string;
  accent?: string;
  style?: string;
  language?: string;
}): Promise<{
  voices: GeminiTtsVoiceMetadata[];
  apiModelsChecked: string[];
  hasApiKey: boolean;
  metadataNote: string;
}> {
  const ai = getTtsGeminiClient();
  const apiModelsChecked: string[] = [];

  if (ai) {
    for (const modelName of ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']) {
      try {
        const info = await ai.models.get({model: modelName});
        if (info?.name) {
          apiModelsChecked.push(modelName);
        }
      } catch {
        // Model probe is best-effort; official prebuilt voice list still applies
      }
    }
  }

  const q = (filters?.q || '').trim().toLowerCase();
  const gender = (filters?.gender || 'all').toLowerCase();
  const accent = (filters?.accent || 'all').toLowerCase();
  const style = (filters?.style || 'all').toLowerCase();
  const language = (filters?.language || 'all').toLowerCase();

  const filtered = OFFICIAL_GEMINI_TTS_VOICES.filter((v) => {
    if (gender !== 'all' && v.gender !== gender) return false;
    if (accent !== 'all' && v.accentCategory !== accent) return false;
    if (style !== 'all' && v.styleTag !== style) return false;
    if (
      language !== 'all' &&
      !v.supportedLanguages.some((l) => l.toLowerCase().includes(language))
    ) {
      return false;
    }
    if (q) {
      const hay = `${v.name} ${v.voiceId} ${v.coreDescriptor} ${v.description}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return {
    voices: filtered,
    apiModelsChecked,
    hasApiKey: Boolean(ai),
    metadataNote:
      'Gemini TTS API không cung cấp metadata vùng miền (Bắc/Trung/Nam) cho các Prebuilt Voice ID. Vùng miền được hiển thị là chưa xác định từ API và được điều hướng qua style prompt; Ngài nên nghe thử thực tế để chọn giọng phù hợp nhất.',
  };
}

export async function generateGeminiTtsAudio(input: {
  text: string;
  voiceId?: string;
  languageCode?: string;
  style?: string;
  styleKey?: VoiceStyleKey;
  accent?: VoiceAccentFilter;
  speed?: number;
  preferredModel?: 'auto' | GeminiTtsModelId;
}): Promise<{
  wavBuffer: Buffer;
  modelUsed: string;
  fallbackUsed: boolean;
  voiceId: string;
  cacheHit: boolean;
  latencyMs: number;
}> {
  const text = input.text.trim();
  if (!text) {
    throw Object.assign(new Error('Vui lòng nhập nội dung văn bản cần chuyển thành giọng nói.'), {
      statusCode: 400,
    });
  }
  if (text.length > 1500) {
    throw Object.assign(new Error('Nội dung đọc vượt quá giới hạn 1500 ký tự mỗi lượt.'), {
      statusCode: 400,
    });
  }

  const ai = getTtsGeminiClient();
  if (!ai) {
    throw Object.assign(
      new Error('GEMINI_API_KEY chưa được cấu hình. Vui lòng thiết lập key ở Settings > Secrets.'),
      {statusCode: 503},
    );
  }

  const requestedVoice = (input.voiceId || 'Algieba').trim();
  const voiceId = VALID_VOICE_IDS.has(requestedVoice) ? requestedVoice : 'Algieba';
  const voiceMeta = OFFICIAL_GEMINI_TTS_VOICES.find((v) => v.voiceId === voiceId);

  const stylePrompt = buildGeminiTtsStylePrompt({
    customStyle: input.style,
    styleKey: input.styleKey,
    accent: input.accent,
    languageCode: input.languageCode,
    gender: voiceMeta?.gender,
    speed: input.speed,
  });

  const preferred = input.preferredModel || 'auto';
  const primaryModel: GeminiTtsModelId =
    preferred === 'gemini-3.8-flash-lite-tts'
      ? 'gemini-3.8-flash-lite-tts'
      : 'gemini-3.8-flash-tts';
  const fallbackModel: GeminiTtsModelId | null =
    preferred === 'auto'
      ? 'gemini-3.8-flash-lite-tts'
      : null;

  const cacheKey = `${primaryModel}::${voiceId}::${stylePrompt}::${text}`;
  const cached = getCached(cacheKey);
  if (cached) {
    return {
      wavBuffer: cached.wavBuffer,
      modelUsed: cached.modelUsed,
      fallbackUsed: false,
      voiceId,
      cacheHit: true,
      latencyMs: 0,
    };
  }

  const runModel = async (modelId: GeminiTtsModelId): Promise<Buffer> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const response = await ai.models.generateContent({
        model: modelId,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text,
                speechMetadata: {
                  style: stylePrompt,
                },
              },
            ],
          },
        ],
        config: {
          abortSignal: controller.signal,
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: voiceId,
              },
            },
          },
        },
      });

      const inlineData = response.candidates?.[0]?.content?.parts?.find(
        (p) => p.inlineData?.data,
      )?.inlineData;

      if (!inlineData?.data) {
        throw new Error(`Model ${modelId} không trả về dữ liệu âm thanh hợp lệ.`);
      }

      const rawBuf = Buffer.from(inlineData.data, 'base64');
      return ensureWavBuffer(rawBuf, inlineData.mimeType);
    } finally {
      clearTimeout(timer);
    }
  };

  const startedAt = Date.now();
  try {
    const wavBuffer = await runModel(primaryModel);
    const latencyMs = Date.now() - startedAt;
    setCached(cacheKey, {wavBuffer, modelUsed: primaryModel, createdAt: Date.now()});
    recordQuotaAndLog({
      source: 'gemini_tts',
      model: primaryModel,
      fallbackUsed: false,
      ok: true,
      statusCode: 200,
      errorCategory: 'NONE',
      latencyMs,
      retriesAttempted: 0,
      message: `Tạo giọng Gemini TTS (${voiceId}) thành công.`,
    });
    return {
      wavBuffer,
      modelUsed: primaryModel,
      fallbackUsed: false,
      voiceId,
      cacheHit: false,
      latencyMs,
    };
  } catch (primaryErr) {
    const classified = classifyGeminiError(primaryErr);
    const latencyMs = Date.now() - startedAt;

    recordQuotaAndLog({
      source: 'gemini_tts',
      model: primaryModel,
      fallbackUsed: false,
      ok: false,
      statusCode: classified.statusCode,
      errorCategory: classified.category,
      latencyMs,
      retriesAttempted: 0,
      message: `Gemini TTS (${primaryModel}/${voiceId}): ${classified.userMessage}`,
    });

    const canFallback =
      fallbackModel !== null &&
      classified.category !== '401' &&
      !classified.isDailyQuotaExhausted;

    if (!canFallback || !fallbackModel) {
      const suggestion =
        classified.category === '404' || classified.category === '403'
          ? ' Đề xuất kiểm tra quyền truy cập API Key hoặc thử model gemini-3.8-flash-lite-tts.'
          : '';
      throw Object.assign(
        new Error(`${sanitizeErrorText(classified.userMessage)}${suggestion}`),
        {statusCode: classified.statusCode},
      );
    }

    const fbStart = Date.now();
    try {
      const wavBuffer = await runModel(fallbackModel);
      const fbLatency = Date.now() - fbStart;
      setCached(cacheKey, {wavBuffer, modelUsed: fallbackModel, createdAt: Date.now()});
      recordQuotaAndLog({
        source: 'gemini_tts',
        model: fallbackModel,
        fallbackUsed: true,
        ok: true,
        statusCode: 200,
        errorCategory: 'NONE',
        latencyMs: fbLatency,
        retriesAttempted: 1,
        message: `Chuyển sang ${fallbackModel} (${voiceId}) thành công.`,
      });
      return {
        wavBuffer,
        modelUsed: fallbackModel,
        fallbackUsed: true,
        voiceId,
        cacheHit: false,
        latencyMs: fbLatency,
      };
    } catch (fbErr) {
      const fbClassified = classifyGeminiError(fbErr);
      recordQuotaAndLog({
        source: 'gemini_tts',
        model: fallbackModel,
        fallbackUsed: true,
        ok: false,
        statusCode: fbClassified.statusCode,
        errorCategory: fbClassified.category,
        latencyMs: Date.now() - fbStart,
        retriesAttempted: 1,
        message: `Gemini TTS dự phòng (${fallbackModel}): ${fbClassified.userMessage}`,
      });
      throw Object.assign(
        new Error(
          `${sanitizeErrorText(fbClassified.userMessage)} (Đã thử ${primaryModel} và ${fallbackModel})`,
        ),
        {statusCode: fbClassified.statusCode},
      );
    }
  }
}

const ALLOWED_AUDIO_MIME_PREFIXES = [
  'audio/webm',
  'audio/ogg',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
];

export async function transcribeVoiceAudio(input: {
  audioBase64: string;
  mimeType?: string;
  languageHint?: string;
}): Promise<{
  text: string;
  modelUsed: string;
  fallbackUsed: boolean;
  latencyMs: number;
}> {
  const cleanedBase64 = input.audioBase64
    .replace(/^data:[^;]+;base64,/, '')
    .trim();

  if (!cleanedBase64) {
    throw Object.assign(new Error('Không có dữ liệu âm thanh để nhận diện.'), {
      statusCode: 400,
    });
  }
  // Cap around ~4MB binary (~5.4MB base64)
  if (cleanedBase64.length > 5_600_000) {
    throw Object.assign(new Error('Đoạn ghi âm vượt quá dung lượng cho phép (tối đa ~4MB).'), {
      statusCode: 400,
    });
  }

  const rawMime = (input.mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
  const mimeType = ALLOWED_AUDIO_MIME_PREFIXES.includes(rawMime)
    ? rawMime
    : 'audio/webm';

  const ai = getGeminiClient();
  if (!ai) {
    throw Object.assign(
      new Error('GEMINI_API_KEY chưa được cấu hình trong Settings > Secrets.'),
      {statusCode: 503},
    );
  }

  const langHint = (input.languageHint || 'vi-VN').trim();
  const promptText = langHint.startsWith('ru')
    ? 'Transcribe this speech accurately into text. Preserve natural punctuation. Do not add commentary or timestamps, return only the spoken transcript.'
    : 'Hãy phiên âm chính xác đoạn ghi âm này thành văn bản (ưu tiên tiếng Việt có dấu chuẩn xác, giữ nguyên từ tiếng Nga hoặc tiếng Anh nếu có). Chỉ trả về đúng nội dung lời nói với dấu câu tự nhiên, không thêm lời giải thích hay nhãn thời gian.';

  const runTranscribe = async (modelId: string): Promise<string> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const response = await ai.models.generateContent({
        model: modelId,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanedBase64,
              },
            },
            {text: promptText},
          ],
        },
        config: {
          abortSignal: controller.signal,
        },
      });
      return (response.text || '').trim();
    } finally {
      clearTimeout(timer);
    }
  };

  const primaryModel = 'gemini-3.5-flash-lite';
  const fallbackModel = 'gemini-3.8-flash';
  const startedAt = Date.now();

  try {
    const text = await runTranscribe(primaryModel);
    const latencyMs = Date.now() - startedAt;
    recordQuotaAndLog({
      source: 'gemini_stt',
      model: primaryModel,
      fallbackUsed: false,
      ok: true,
      statusCode: 200,
      errorCategory: 'NONE',
      latencyMs,
      retriesAttempted: 0,
      message: 'Nhận diện giọng nói Gemini thành công.',
    });
    return {text, modelUsed: primaryModel, fallbackUsed: false, latencyMs};
  } catch (primaryErr) {
    const classified = classifyGeminiError(primaryErr);
    recordQuotaAndLog({
      source: 'gemini_stt',
      model: primaryModel,
      fallbackUsed: false,
      ok: false,
      statusCode: classified.statusCode,
      errorCategory: classified.category,
      latencyMs: Date.now() - startedAt,
      retriesAttempted: 0,
      message: `Gemini STT (${primaryModel}): ${classified.userMessage}`,
    });

    if (classified.category === '401' || classified.isDailyQuotaExhausted) {
      throw Object.assign(new Error(sanitizeErrorText(classified.userMessage)), {
        statusCode: classified.statusCode,
      });
    }

    const fbStart = Date.now();
    try {
      const text = await runTranscribe(fallbackModel);
      const fbLatency = Date.now() - fbStart;
      recordQuotaAndLog({
        source: 'gemini_stt',
        model: fallbackModel,
        fallbackUsed: true,
        ok: true,
        statusCode: 200,
        errorCategory: 'NONE',
        latencyMs: fbLatency,
        retriesAttempted: 1,
        message: `Nhận diện giọng nói chuyển sang ${fallbackModel} thành công.`,
      });
      return {text, modelUsed: fallbackModel, fallbackUsed: true, latencyMs: fbLatency};
    } catch (fbErr) {
      const fbClassified = classifyGeminiError(fbErr);
      recordQuotaAndLog({
        source: 'gemini_stt',
        model: fallbackModel,
        fallbackUsed: true,
        ok: false,
        statusCode: fbClassified.statusCode,
        errorCategory: fbClassified.category,
        latencyMs: Date.now() - fbStart,
        retriesAttempted: 1,
        message: `Gemini STT dự phòng (${fallbackModel}): ${fbClassified.userMessage}`,
      });
      throw Object.assign(new Error(sanitizeErrorText(fbClassified.userMessage)), {
        statusCode: fbClassified.statusCode,
      });
    }
  }
}

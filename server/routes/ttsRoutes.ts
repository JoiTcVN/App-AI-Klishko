import {Router, type Request, type Response} from 'express';
import {requireAllowedOrigin} from '../middleware/originCsrf.ts';
import {ttsRateLimiter} from '../middleware/rateLimit.ts';
import {
  type GeminiTtsModelId,
  type VoiceAccentFilter,
  type VoiceStyleKey,
  generateGeminiTtsAudio,
  listGeminiTtsVoices,
  transcribeVoiceAudio,
} from '../services/geminiTTS.ts';

export interface VieNeuVoiceOption {
  id: string;
  name: string;
  gender: 'male' | 'female';
  region: 'north' | 'south' | 'central';
  style: string;
}

export const VIENEU_VOICES: VieNeuVoiceOption[] = [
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

const VALID_VIENEU_VOICE_IDS = new Set(VIENEU_VOICES.map((v) => v.id));
const HF_VIENEU_BASE = 'https://pnnbao-ump-vieneu-tts-v3-turbo.hf.space';
const MAX_CACHE_ENTRIES = 48;

interface CachedAudioEntry {
  buffer: Buffer;
  contentType: string;
  createdAt: number;
}

const audioCache = new Map<string, CachedAudioEntry>();

function getCachedAudio(key: string): CachedAudioEntry | undefined {
  const hit = audioCache.get(key);
  if (!hit) return undefined;
  // Refresh LRU position
  audioCache.delete(key);
  audioCache.set(key, hit);
  return hit;
}

function setCachedAudio(key: string, entry: CachedAudioEntry): void {
  if (audioCache.has(key)) {
    audioCache.delete(key);
  } else if (audioCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = audioCache.keys().next().value;
    if (oldestKey) audioCache.delete(oldestKey);
  }
  audioCache.set(key, entry);
}

function parseGradioCompletePayload(sseText: string): string {
  const normalized = sseText.replace(/\r\n/g, '\n');
  const blocks = normalized.split('\n\n');

  for (const block of blocks) {
    const lines = block.split('\n');
    let eventName = '';
    const dataLines: string[] = [];
    for (const line of lines) {
      if (line.startsWith('event:')) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith('data:')) {
        dataLines.push(line.slice(5).trim());
      }
    }
    const rawData = dataLines.join('\n');
    if (eventName === 'error') {
      throw new Error(rawData || 'VieNeu-TTS upstream returned an error event.');
    }
    if (eventName === 'complete' && rawData) {
      const parsed = JSON.parse(rawData) as Array<{url?: string; path?: string}>;
      const first = Array.isArray(parsed) ? parsed[0] : null;
      const audioUrl = first?.url;
      if (typeof audioUrl === 'string' && audioUrl.startsWith(`${HF_VIENEU_BASE}/`)) {
        return audioUrl;
      }
      if (typeof first?.path === 'string' && first.path.startsWith('/')) {
        return `${HF_VIENEU_BASE}/gradio_api/file=${first.path}`;
      }
      throw new Error('VieNeu-TTS did not return a valid audio URL.');
    }
  }

  throw new Error('VieNeu-TTS stream ended without a complete audio event.');
}

async function synthesizeViaConfiguredApi(
  text: string,
  voice: string,
): Promise<CachedAudioEntry> {
  const baseUrl = (process.env.VIENEU_API_URL || 'https://api.vieneu.io/api/v1').replace(/\/+$/, '');
  const apiKey = process.env.VIENEU_API_KEY?.trim();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  const resp = await fetch(`${baseUrl}/audio/speech`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: process.env.VIENEU_MODEL || 'vieneu-tts-v3-turbo',
      input: text,
      voice,
      response_format: 'wav',
    }),
    signal: AbortSignal.timeout(25000),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    throw new Error(`VieNeu API HTTP ${resp.status}${errText ? `: ${errText.slice(0, 140)}` : ''}`);
  }

  const arr = await resp.arrayBuffer();
  return {
    buffer: Buffer.from(arr),
    contentType: resp.headers.get('content-type') || 'audio/wav',
    createdAt: Date.now(),
  };
}

async function synthesizeViaVieNeuSpace(
  text: string,
  voice: string,
): Promise<CachedAudioEntry> {
  const callRes = await fetch(`${HF_VIENEU_BASE}/gradio_api/call/synthesize`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      data: [text, voice, null, 0.8, 25, 0.95, 1.2, 300, 256],
    }),
    signal: AbortSignal.timeout(15000),
  });

  if (!callRes.ok) {
    throw new Error(`VieNeu-TTS call failed (HTTP ${callRes.status})`);
  }

  const callJson = (await callRes.json()) as {event_id?: string};
  if (!callJson?.event_id) {
    throw new Error('VieNeu-TTS call did not return event_id.');
  }

  const sseRes = await fetch(
    `${HF_VIENEU_BASE}/gradio_api/call/synthesize/${encodeURIComponent(callJson.event_id)}`,
    {signal: AbortSignal.timeout(28000)},
  );
  if (!sseRes.ok) {
    throw new Error(`VieNeu-TTS result stream failed (HTTP ${sseRes.status})`);
  }

  const sseText = await sseRes.text();
  const audioUrl = parseGradioCompletePayload(sseText);

  const audioRes = await fetch(audioUrl, {signal: AbortSignal.timeout(15000)});
  if (!audioRes.ok) {
    throw new Error(`Failed to fetch generated VieNeu-TTS audio (HTTP ${audioRes.status})`);
  }

  const rawCt = audioRes.headers.get('content-type') || '';
  const contentType =
    rawCt && !rawCt.includes('octet-stream') ? rawCt : 'audio/wav';
  const arr = await audioRes.arrayBuffer();
  return {
    buffer: Buffer.from(arr),
    contentType,
    createdAt: Date.now(),
  };
}

export function createTtsRouter(): Router {
  const router = Router();

  router.get('/api/tts/vieneu/voices', (_req: Request, res: Response) => {
    const usesCustomEndpoint = Boolean(
      process.env.VIENEU_API_KEY?.trim() || process.env.VIENEU_API_URL?.trim(),
    );
    res.json({
      engine: 'vieneu-tts-v3-turbo',
      mode: usesCustomEndpoint ? 'configured-api' : 'public-turbo',
      defaultVoice: 'Hải Đăng',
      voices: VIENEU_VOICES,
    });
  });

  router.post(
    '/api/tts/vieneu',
    ttsRateLimiter,
    requireAllowedOrigin,
    async (req: Request, res: Response) => {
      try {
        const body = (req.body ?? {}) as {text?: unknown; voice?: unknown};
        const rawText = typeof body.text === 'string' ? body.text.trim() : '';
        if (!rawText) {
          res.status(400).json({error: 'Vui lòng cung cấp nội dung văn bản cần đọc.'});
          return;
        }

        const text = rawText.slice(0, 600);
        const requestedVoice = typeof body.voice === 'string' ? body.voice.trim() : '';
        const voice = VALID_VIENEU_VOICE_IDS.has(requestedVoice)
          ? requestedVoice
          : 'Hải Đăng';

        const cacheKey = `${voice}::${text}`;
        const cached = getCachedAudio(cacheKey);
        if (cached) {
          res.setHeader('Content-Type', cached.contentType);
          res.setHeader('Cache-Control', 'private, max-age=3600');
          res.setHeader('X-VieNeu-Cache', 'HIT');
          res.send(cached.buffer);
          return;
        }

        const useConfiguredApi = Boolean(
          process.env.VIENEU_API_KEY?.trim() || process.env.VIENEU_API_URL?.trim(),
        );

        let result: CachedAudioEntry;
        if (useConfiguredApi) {
          try {
            result = await synthesizeViaConfiguredApi(text, voice);
          } catch {
            // Fall back to public VieNeu-TTS v3 Turbo space if configured endpoint fails
            result = await synthesizeViaVieNeuSpace(text, voice);
          }
        } else {
          result = await synthesizeViaVieNeuSpace(text, voice);
        }

        setCachedAudio(cacheKey, result);
        res.setHeader('Content-Type', result.contentType);
        res.setHeader('Cache-Control', 'private, max-age=3600');
        res.setHeader('X-VieNeu-Cache', 'MISS');
        res.send(result.buffer);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Lỗi tổng hợp giọng nói VieNeu-TTS.';
        res.status(502).json({
          error: 'Không thể tổng hợp giọng nói VieNeu-TTS lúc này.',
          detail: message.slice(0, 200),
        });
      }
    },
  );

  // ---------------- KLISHKO – VIETNAMESE VOICE SYSTEM (Google Gemini TTS) ----------------

  router.get('/api/tts/voices', async (req: Request, res: Response) => {
    try {
      const q = typeof req.query.q === 'string' ? req.query.q : undefined;
      const gender = typeof req.query.gender === 'string' ? req.query.gender : undefined;
      const accent = typeof req.query.accent === 'string' ? req.query.accent : undefined;
      const style = typeof req.query.style === 'string' ? req.query.style : undefined;
      const language = typeof req.query.language === 'string' ? req.query.language : undefined;

      const result = await listGeminiTtsVoices({q, gender, accent, style, language});
      res.json({
        systemName: 'KLISHKO – VIETNAMESE VOICE SYSTEM',
        defaultVoiceId: 'Algieba',
        defaultLanguageCode: 'vi-VN, ru',
        preferredModels: ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts'],
        ...result,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Không thể lấy danh sách giọng nói Gemini TTS.';
      res.status(500).json({error: message});
    }
  });

  router.post(
    '/api/tts/generate',
    ttsRateLimiter,
    requireAllowedOrigin,
    async (req: Request, res: Response) => {
      try {
        const body = (req.body ?? {}) as {
          text?: unknown;
          voiceId?: unknown;
          languageCode?: unknown;
          style?: unknown;
          styleKey?: unknown;
          accent?: unknown;
          speed?: unknown;
          model?: unknown;
        };

        const text = typeof body.text === 'string' ? body.text.trim() : '';
        if (!text) {
          res.status(400).json({error: 'Vui lòng nhập nội dung văn bản cần chuyển thành giọng nói.'});
          return;
        }
        if (text.length > 1500) {
          res.status(400).json({error: 'Văn bản vượt quá giới hạn 1500 ký tự mỗi lượt tạo.'});
          return;
        }

        const voiceId = typeof body.voiceId === 'string' ? body.voiceId : 'Algieba';
        const languageCode = typeof body.languageCode === 'string' ? body.languageCode : 'vi-VN, ru';
        const style = typeof body.style === 'string' ? body.style : undefined;
        const styleKey =
          body.styleKey === 'natural' ||
          body.styleKey === 'friendly' ||
          body.styleKey === 'professional' ||
          body.styleKey === 'calm'
            ? (body.styleKey as VoiceStyleKey)
            : 'natural';
        const accent =
          body.accent === 'southern' ||
          body.accent === 'northern' ||
          body.accent === 'central' ||
          body.accent === 'other'
            ? (body.accent as VoiceAccentFilter)
            : 'southern';
        const speed =
          typeof body.speed === 'number' && Number.isFinite(body.speed)
            ? body.speed
            : 1.0;
        const preferredModel =
          body.model === 'gemini-3.8-flash-tts' ||
          body.model === 'gemini-3.8-flash-lite-tts' ||
          body.model === 'auto'
            ? (body.model as 'auto' | GeminiTtsModelId)
            : 'auto';

        const result = await generateGeminiTtsAudio({
          text,
          voiceId,
          languageCode,
          style,
          styleKey,
          accent,
          speed,
          preferredModel,
        });

        res.setHeader('Content-Type', 'audio/wav');
        res.setHeader('Cache-Control', 'private, max-age=3600');
        res.setHeader('X-Gemini-TTS-Model', result.modelUsed);
        res.setHeader('X-Gemini-TTS-Fallback', String(result.fallbackUsed));
        res.setHeader('X-Gemini-TTS-Voice', result.voiceId);
        res.setHeader('X-Gemini-TTS-Cache', result.cacheHit ? 'HIT' : 'MISS');
        res.send(result.wavBuffer);
      } catch (err) {
        const statusCode =
          typeof err === 'object' &&
          err !== null &&
          'statusCode' in err &&
          typeof (err as {statusCode?: unknown}).statusCode === 'number'
            ? (err as {statusCode: number}).statusCode
            : 502;
        const message =
          err instanceof Error ? err.message : 'Lỗi khi gọi Gemini TTS API.';
        res.status(statusCode).json({
          error: message,
          suggestedModel: 'gemini-3.8-flash-lite-tts',
        });
      }
    },
  );

  router.post(
    '/api/tts/test',
    ttsRateLimiter,
    requireAllowedOrigin,
    async (req: Request, res: Response) => {
      try {
        const body = (req.body ?? {}) as {
          voiceId?: unknown;
          languageCode?: unknown;
          styleKey?: unknown;
          accent?: unknown;
          model?: unknown;
        };
        const voiceId = typeof body.voiceId === 'string' && body.voiceId.trim()
          ? body.voiceId.trim()
          : 'Algieba';
        const languageCode = typeof body.languageCode === 'string' && body.languageCode.trim()
          ? body.languageCode.trim()
          : 'vi-VN, ru';
        const preferredModel =
          body.model === 'gemini-3.8-flash-tts' ||
          body.model === 'gemini-3.8-flash-lite-tts' ||
          body.model === 'auto'
            ? (body.model as 'auto' | GeminiTtsModelId)
            : 'auto';
        const styleKey =
          body.styleKey === 'natural' ||
          body.styleKey === 'friendly' ||
          body.styleKey === 'professional' ||
          body.styleKey === 'calm'
            ? (body.styleKey as VoiceStyleKey)
            : 'natural';
        const accent =
          body.accent === 'southern' ||
          body.accent === 'northern' ||
          body.accent === 'central' ||
          body.accent === 'other'
            ? (body.accent as VoiceAccentFilter)
            : 'southern';

        const sampleText =
          'Xin chào Ngài! Tôi là Raven, hệ thống giọng nói tiếng Việt Klishko đã kết nối thành công.';

        const result = await generateGeminiTtsAudio({
          text: sampleText,
          voiceId,
          languageCode,
          styleKey,
          accent,
          preferredModel,
        });

        res.json({
          ok: true,
          modelUsed: result.modelUsed,
          fallbackUsed: result.fallbackUsed,
          voiceId: result.voiceId,
          latencyMs: result.latencyMs,
          mimeType: 'audio/wav',
          audioBase64: result.wavBuffer.toString('base64'),
          message: `Kết nối Gemini TTS thành công (${result.modelUsed}, giọng ${result.voiceId}${result.fallbackUsed ? ', đã dùng model dự phòng' : ''}).`,
        });
      } catch (err) {
        const statusCode =
          typeof err === 'object' &&
          err !== null &&
          'statusCode' in err &&
          typeof (err as {statusCode?: unknown}).statusCode === 'number'
            ? (err as {statusCode: number}).statusCode
            : 502;
        const message =
          err instanceof Error ? err.message : 'Kiểm tra kết nối Gemini TTS thất bại.';
        res.status(statusCode).json({
          ok: false,
          error: message,
          suggestedModel: 'gemini-3.8-flash-lite-tts',
        });
      }
    },
  );

  router.post(
    '/api/tts/transcribe',
    ttsRateLimiter,
    requireAllowedOrigin,
    async (req: Request, res: Response) => {
      try {
        const body = (req.body ?? {}) as {
          audioBase64?: unknown;
          mimeType?: unknown;
          languageHint?: unknown;
        };

        const audioBase64 =
          typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
        const mimeType =
          typeof body.mimeType === 'string' ? body.mimeType : 'audio/webm';
        const languageHint =
          typeof body.languageHint === 'string' ? body.languageHint : 'vi-VN';

        const result = await transcribeVoiceAudio({
          audioBase64,
          mimeType,
          languageHint,
        });

        res.json({
          ok: true,
          text: result.text,
          modelUsed: result.modelUsed,
          fallbackUsed: result.fallbackUsed,
          latencyMs: result.latencyMs,
        });
      } catch (err) {
        const statusCode =
          typeof err === 'object' &&
          err !== null &&
          'statusCode' in err &&
          typeof (err as {statusCode?: unknown}).statusCode === 'number'
            ? (err as {statusCode: number}).statusCode
            : 502;
        const message =
          err instanceof Error
            ? err.message
            : 'Không thể chuyển giọng nói thành văn bản lúc này.';
        res.status(statusCode).json({
          ok: false,
          error: message,
        });
      }
    },
  );

  return router;
}

import {GoogleGenAI, ThinkingLevel} from '@google/genai';

export type AssistAction = 'summarize' | 'refine' | 'takeaways' | 'tags';
export type ErrorCategory = 'NONE' | '401' | '403' | '429' | '503' | '404' | '400' | 'NETWORK';

export interface SupportedModel {
  id: string;
  label: string;
  tier: 'free-friendly' | 'paid';
  description: string;
  supportsThinking: boolean;
  verified: 'unknown' | 'supported' | 'unavailable';
  lastCheckedAt: string | null;
  note?: string;
}

export interface ConnectionLogEntry {
  id: string;
  timestamp: string;
  source:
    | 'test_connection'
    | 'model_probe'
    | 'note_assist'
    | 'ai_assistant'
    | 'ai_planner'
    | 'notebook_ai'
    | 'chess_raven'
    | 'gemini_tts'
    | 'gemini_stt';
  model: string;
  fallbackUsed: boolean;
  ok: boolean;
  statusCode: number;
  errorCategory: ErrorCategory;
  latencyMs: number;
  retriesAttempted: number;
  message: string;
}

export interface QuotaStats {
  date: string;
  totalRequests: number;
  successCount: number;
  failureCount: number;
  errorsByCode: {
    '401': number;
    '403': number;
    '429': number;
    '503': number;
    other: number;
  };
  lastRequestAt: string | null;
}

export interface ApiManagerConfig {
  primaryModel: string;
  fallbackModel: string;
  dailyWarningLimit: number;
  max503Retries: 0 | 1 | 2;
  fallbackOn503: boolean;
  enforceDailyLimit: boolean;
}

export interface ClassifiedError {
  statusCode: number;
  category: ErrorCategory;
  isDailyQuotaExhausted: boolean;
  isRetryable503: boolean;
  userMessage: string;
}

export const SUPPORTED_MODELS: SupportedModel[] = [
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen',
    tier: 'free-friendly',
    description: 'Nhanh, cân bằng cho tóm tắt, biên tập và ghi chú hàng ngày.',
    supportsThinking: true,
    verified: 'unknown',
    lastCheckedAt: null,
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash Lite',
    tier: 'free-friendly',
    description: 'Độ trễ rất thấp, tối ưu cho tác vụ ngắn và gắn thẻ nhanh.',
    supportsThinking: false,
    verified: 'unknown',
    lastCheckedAt: null,
  },
  {
    id: 'gemini-4-neon',
    label: 'Gemini 4 Neon',
    tier: 'paid',
    description: 'Suy luận nâng cao cho phân tích sâu (yêu cầu Paid API Key).',
    supportsThinking: true,
    verified: 'unknown',
    lastCheckedAt: null,
  },
  {
    id: 'gemini-4-argon',
    label: 'Gemini 4 Argon',
    tier: 'paid',
    description: 'Cân bằng tốc độ và độ sâu suy luận (yêu cầu Paid API Key).',
    supportsThinking: true,
    verified: 'unknown',
    lastCheckedAt: null,
  },
  {
    id: 'gemini-4-carbon',
    label: 'Gemini 4 Carbon',
    tier: 'paid',
    description: 'Suy luận chuyên sâu nhất (yêu cầu Paid API Key).',
    supportsThinking: true,
    verified: 'unknown',
    lastCheckedAt: null,
  },
];

export const config: ApiManagerConfig = {
  primaryModel: 'gemini-4-hydrogen',
  fallbackModel: 'gemini-3.5-flash-lite',
  dailyWarningLimit: 100,
  max503Retries: 2,
  fallbackOn503: true,
  enforceDailyLimit: false,
};

export function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export let quotaStats: QuotaStats = {
  date: getTodayDateString(),
  totalRequests: 0,
  successCount: 0,
  failureCount: 0,
  errorsByCode: {
    '401': 0,
    '403': 0,
    '429': 0,
    '503': 0,
    other: 0,
  },
  lastRequestAt: null,
};

export const connectionLogs: ConnectionLogEntry[] = [];
const MAX_LOGS = 50;

export function ensureTodayStats(): void {
  const today = getTodayDateString();
  if (quotaStats.date !== today) {
    quotaStats = {
      date: today,
      totalRequests: 0,
      successCount: 0,
      failureCount: 0,
      errorsByCode: {'401': 0, '403': 0, '429': 0, '503': 0, other: 0},
      lastRequestAt: null,
    };
  }
}

export function getRawApiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY?.trim();
  if (!raw || raw === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return raw;
}

export function getMaskedKeyStatus(): {connected: boolean; maskedKey: string | null} {
  const key = getRawApiKey();
  if (!key) {
    return {connected: false, maskedKey: null};
  }
  return {
    connected: true,
    maskedKey: '••••••••••••••••••••••••••••••••',
  };
}

export function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getRawApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function sanitizeErrorText(text: string): string {
  const key = getRawApiKey();
  let safe = text;
  if (key) {
    safe = safe.split(key).join('[REDACTED]');
  }
  safe = safe.replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]');
  return safe;
}

export function classifyGeminiError(err: unknown): ClassifiedError {
  const rawMessage =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Lỗi không xác định từ Gemini API.';
  const msg = sanitizeErrorText(rawMessage);
  const lower = msg.toLowerCase();

  const statusFromObj =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as {status?: unknown}).status)
      : NaN;

  if (
    statusFromObj === 401 ||
    lower.includes('401') ||
    lower.includes('unauthorized') ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid')
  ) {
    return {
      statusCode: 401,
      category: '401',
      isDailyQuotaExhausted: false,
      isRetryable503: false,
      userMessage: 'Lỗi 401 (Unauthorized): API Key không hợp lệ hoặc đã bị thu hồi.',
    };
  }

  if (
    statusFromObj === 403 ||
    lower.includes('403') ||
    lower.includes('permission_denied') ||
    lower.includes('permission denied')
  ) {
    return {
      statusCode: 403,
      category: '403',
      isDailyQuotaExhausted: false,
      isRetryable503: false,
      userMessage: 'Lỗi 403 (Forbidden): API Key không có quyền truy cập model hoặc tính năng này.',
    };
  }

  if (
    statusFromObj === 429 ||
    lower.includes('429') ||
    lower.includes('resource_exhausted') ||
    lower.includes('quota') ||
    lower.includes('rate limit')
  ) {
    const isDaily =
      lower.includes('per day') ||
      lower.includes('daily') ||
      lower.includes('rpd') ||
      lower.includes('quota exceeded') ||
      lower.includes('free_tier');
    return {
      statusCode: 429,
      category: '429',
      isDailyQuotaExhausted: isDaily || true,
      isRetryable503: false,
      userMessage: isDaily
        ? 'Lỗi 429 (Hết Quota): Đã chạm hạn mức sử dụng hoặc giới hạn ngày của API Key. Hệ thống dừng retry để tránh spam.'
        : 'Lỗi 429 (Rate Limit): Vượt quá tần suất request cho phép. Vui lòng chờ trước khi thử lại.',
    };
  }

  if (
    statusFromObj === 503 ||
    lower.includes('503') ||
    lower.includes('unavailable') ||
    lower.includes('overloaded')
  ) {
    return {
      statusCode: 503,
      category: '503',
      isDailyQuotaExhausted: false,
      isRetryable503: true,
      userMessage: 'Lỗi 503 (Service Unavailable): Máy chủ Gemini đang quá tải tạm thời.',
    };
  }

  if (statusFromObj === 404 || lower.includes('404') || lower.includes('not_found') || lower.includes('not found')) {
    return {
      statusCode: 404,
      category: '404',
      isDailyQuotaExhausted: false,
      isRetryable503: false,
      userMessage: 'Lỗi 404 (Model Not Found): Model không được hỗ trợ hoặc không tồn tại trên API hiện tại.',
    };
  }

  if (statusFromObj === 400 || lower.includes('400') || lower.includes('invalid_argument')) {
    return {
      statusCode: 400,
      category: '400',
      isDailyQuotaExhausted: false,
      isRetryable503: false,
      userMessage: `Lỗi 400 (Bad Request): ${msg}`,
    };
  }

  return {
    statusCode: Number.isFinite(statusFromObj) && statusFromObj >= 400 ? statusFromObj : 500,
    category: 'NETWORK',
    isDailyQuotaExhausted: false,
    isRetryable503: false,
    userMessage: `Lỗi kết nối: ${msg}`,
  };
}

export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function recordQuotaAndLog(
  entry: Omit<ConnectionLogEntry, 'id' | 'timestamp'>,
): ConnectionLogEntry {
  ensureTodayStats();
  const nowIso = new Date().toISOString();
  quotaStats.totalRequests += 1;
  quotaStats.lastRequestAt = nowIso;

  if (entry.ok) {
    quotaStats.successCount += 1;
  } else {
    quotaStats.failureCount += 1;
    if (
      entry.errorCategory === '401' ||
      entry.errorCategory === '403' ||
      entry.errorCategory === '429' ||
      entry.errorCategory === '503'
    ) {
      quotaStats.errorsByCode[entry.errorCategory] += 1;
    } else {
      quotaStats.errorsByCode.other += 1;
    }
  }

  const fullEntry: ConnectionLogEntry = {
    ...entry,
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: nowIso,
  };

  connectionLogs.unshift(fullEntry);
  if (connectionLogs.length > MAX_LOGS) {
    connectionLogs.length = MAX_LOGS;
  }

  return fullEntry;
}

export function updateModelStatus(
  modelId: string,
  verified: 'supported' | 'unavailable',
  note?: string,
): void {
  const target = SUPPORTED_MODELS.find((m) => m.id === modelId);
  if (target) {
    target.verified = verified;
    target.lastCheckedAt = new Date().toISOString();
    target.note = note;
  }
}

export function checkInternalDailyLimit(): string | null {
  ensureTodayStats();
  if (config.enforceDailyLimit && quotaStats.totalRequests >= config.dailyWarningLimit) {
    return `Đã đạt giới hạn request nội bộ trong ngày (${quotaStats.totalRequests}/${config.dailyWarningLimit}). Bạn có thể điều chỉnh giới hạn tại Settings > AI & API.`;
  }
  return null;
}

export type GeminiContentsInput =
  | string
  | Array<{role: 'user' | 'model'; parts: Array<{text: string}>}>;

export async function generateWithBounded503Retry(
  ai: GoogleGenAI,
  modelId: string,
  contents: GeminiContentsInput,
  systemInstruction?: string,
): Promise<{text: string; retriesAttempted: number; latencyMs: number}> {
  const modelMeta = SUPPORTED_MODELS.find((m) => m.id === modelId);
  const max503Retries = config.max503Retries;
  let retriesAttempted = 0;
  const startedAt = Date.now();

  while (true) {
    try {
      const response = await ai.models.generateContent({
        model: modelId,
        contents,
        config: {
          ...(systemInstruction ? {systemInstruction} : {}),
          ...(modelMeta?.supportsThinking
            ? {thinkingConfig: {thinkingLevel: ThinkingLevel.LOW}}
            : {}),
        },
      });

      return {
        text: response.text?.trim() ?? '',
        retriesAttempted,
        latencyMs: Date.now() - startedAt,
      };
    } catch (err) {
      const classified = classifyGeminiError(err);
      if (classified.isRetryable503 && retriesAttempted < max503Retries) {
        retriesAttempted += 1;
        await sleep(600 * retriesAttempted);
        continue;
      }
      throw Object.assign(new Error(classified.userMessage), {
        classified,
        retriesAttempted,
        latencyMs: Date.now() - startedAt,
      });
    }
  }
}

export async function generateWithPrimaryAndFallback(input: {
  source: ConnectionLogEntry['source'];
  contents: GeminiContentsInput;
  systemInstruction?: string;
  actionLabel: string;
}): Promise<{text: string; modelUsed: string; fallbackUsed: boolean}> {
  const limitError = checkInternalDailyLimit();
  if (limitError) {
    throw Object.assign(new Error(limitError), {statusCode: 429});
  }

  const ai = getGeminiClient();
  if (!ai) {
    throw Object.assign(
      new Error('GEMINI_API_KEY chưa được cấu hình trong Settings > Secrets.'),
      {statusCode: 503},
    );
  }

  const primaryId = config.primaryModel;
  try {
    const result = await generateWithBounded503Retry(
      ai,
      primaryId,
      input.contents,
      input.systemInstruction,
    );
    if (!result.text) {
      throw Object.assign(new Error('Không nhận được phản hồi từ Gemini.'), {statusCode: 502});
    }
    updateModelStatus(primaryId, 'supported', 'Hoạt động bình thường');
    recordQuotaAndLog({
      source: input.source,
      model: primaryId,
      fallbackUsed: false,
      ok: true,
      statusCode: 200,
      errorCategory: 'NONE',
      latencyMs: result.latencyMs,
      retriesAttempted: result.retriesAttempted,
      message: `${input.actionLabel} thành công với ${primaryId}.`,
    });
    return {text: result.text, modelUsed: primaryId, fallbackUsed: false};
  } catch (primaryErr) {
    const classified =
      (primaryErr as {classified?: ClassifiedError}).classified ??
      classifyGeminiError(primaryErr);
    const retriesAttempted =
      (primaryErr as {retriesAttempted?: number}).retriesAttempted ?? 0;
    const latencyMs = (primaryErr as {latencyMs?: number}).latencyMs ?? 0;

    recordQuotaAndLog({
      source: input.source,
      model: primaryId,
      fallbackUsed: false,
      ok: false,
      statusCode: classified.statusCode,
      errorCategory: classified.category,
      latencyMs,
      retriesAttempted,
      message: `${input.actionLabel} (${primaryId}): ${classified.userMessage}`,
    });

    const fallbackId = config.fallbackModel;
    const fallbackMeta = SUPPORTED_MODELS.find((m) => m.id === fallbackId);
    const canTryFallback =
      Boolean(fallbackId) &&
      fallbackId !== primaryId &&
      fallbackMeta?.verified !== 'unavailable' &&
      classified.category !== '401' &&
      !classified.isDailyQuotaExhausted &&
      (classified.category !== '503' || config.fallbackOn503);

    if (!canTryFallback) {
      throw Object.assign(new Error(classified.userMessage), {
        statusCode: classified.statusCode,
      });
    }

    try {
      const fbResult = await generateWithBounded503Retry(
        ai,
        fallbackId,
        input.contents,
        input.systemInstruction,
      );
      if (!fbResult.text) {
        throw Object.assign(new Error('Không nhận được phản hồi từ model dự phòng.'), {
          statusCode: 502,
        });
      }
      updateModelStatus(fallbackId, 'supported', 'Hoạt động bình thường (Fallback)');
      recordQuotaAndLog({
        source: input.source,
        model: fallbackId,
        fallbackUsed: true,
        ok: true,
        statusCode: 200,
        errorCategory: 'NONE',
        latencyMs: fbResult.latencyMs,
        retriesAttempted: fbResult.retriesAttempted,
        message: `${input.actionLabel} chuyển sang model dự phòng ${fallbackId} thành công.`,
      });
      return {text: fbResult.text, modelUsed: fallbackId, fallbackUsed: true};
    } catch (fbErr) {
      const fbClassified =
        (fbErr as {classified?: ClassifiedError}).classified ?? classifyGeminiError(fbErr);
      if (fbClassified.category === '403' || fbClassified.category === '404') {
        updateModelStatus(fallbackId, 'unavailable', fbClassified.userMessage);
      }
      recordQuotaAndLog({
        source: input.source,
        model: fallbackId,
        fallbackUsed: true,
        ok: false,
        statusCode: fbClassified.statusCode,
        errorCategory: fbClassified.category,
        latencyMs: (fbErr as {latencyMs?: number}).latencyMs ?? 0,
        retriesAttempted: (fbErr as {retriesAttempted?: number}).retriesAttempted ?? 0,
        message: `${input.actionLabel} dự phòng (${fallbackId}): ${fbClassified.userMessage}`,
      });
      throw Object.assign(new Error(fbClassified.userMessage), {
        statusCode: fbClassified.statusCode,
      });
    }
  }
}

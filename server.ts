import express from 'express';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import fs from 'fs';
import http from 'http';
import path from 'path';
import {fileURLToPath} from 'url';
import {type GoogleGenAI, ThinkingLevel, Type} from '@google/genai';
import {createAuthRouter} from './server/routes/authRoutes.ts';
import {createNotebookRouter} from './server/routes/notebookRoutes.ts';
import {createAiNotebookRouter} from './server/routes/aiNotebookRoutes.ts';
import {createTtsRouter} from './server/routes/ttsRoutes.ts';
import {createChessRouter} from './server/routes/chessRoutes.ts';
import {attachChessSocketServer} from './server/chess/roomManager.ts';
import {expressErrorHandler} from './server/utils/httpErrors.ts';
import {
  type ApiManagerConfig,
  type AssistAction,
  type ClassifiedError,
  type ConnectionLogEntry,
  SUPPORTED_MODELS,
  checkInternalDailyLimit,
  classifyGeminiError,
  config,
  connectionLogs,
  ensureTodayStats,
  generateWithBounded503Retry,
  getGeminiClient,
  getMaskedKeyStatus,
  getTodayDateString,
  quotaStats,
  recordQuotaAndLog,
  sanitizeErrorText,
  sleep,
  updateModelStatus,
} from './server/services/gemini/geminiRuntime.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const distDir = path.resolve(__dirname, 'dist');
const distIndexPath = path.join(distDir, 'index.html');
const hasProdBuild = fs.existsSync(distIndexPath);
const isProd =
  process.env.NODE_ENV === 'production' ||
  (process.env.NODE_ENV !== 'development' && hasProdBuild);

let configuredAppOrigin: string | null = null;
if (process.env.APP_URL) {
  try {
    configuredAppOrigin = new URL(process.env.APP_URL).origin;
  } catch {
    configuredAppOrigin = null;
  }
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(cookieParser());
const json1mb = express.json({limit: '1mb'});
const json6mb = express.json({limit: '6mb'});
app.use((req, res, next) => {
  if (req.path === '/api/tts/transcribe') {
    return json6mb(req, res, next);
  }
  return json1mb(req, res, next);
});

app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    let allowed = false;
    try {
      const originUrl = new URL(origin);
      const requestHost = (req.get('x-forwarded-host') || req.get('host') || '').split(',')[0].trim();
      const isSameHost = Boolean(requestHost) && originUrl.host === requestHost;
      const isConfiguredOrigin = Boolean(configuredAppOrigin) && originUrl.origin === configuredAppOrigin;
      const isLocalDev =
        !isProd && (originUrl.hostname === 'localhost' || originUrl.hostname === '127.0.0.1');
      allowed = isSameHost || isConfiguredOrigin || isLocalDev;
    } catch {
      allowed = false;
    }

    if (allowed) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    mode: isProd ? 'production' : 'development',
    hasProdBuild,
    uptimeSeconds: Math.round(process.uptime()),
  });
});

app.get('/healthz', (_req, res) => {
  res.status(200).send('ok');
});

// Shared Gemini runtime helpers and state are imported from ./server/services/gemini/geminiRuntime.ts

// ---------------- AI API Manager Endpoints ----------------

app.get('/api/ai-manager/status', (_req, res) => {
  ensureTodayStats();
  const keyStatus = getMaskedKeyStatus();
  res.json({
    connected: keyStatus.connected,
    maskedKey: keyStatus.maskedKey,
    secretEnvName: 'GEMINI_API_KEY',
    config,
    models: SUPPORTED_MODELS,
    stats: quotaStats,
    logs: connectionLogs,
  });
});

app.put('/api/ai-manager/config', (req, res) => {
  const body = (req.body ?? {}) as Partial<ApiManagerConfig>;
  const validIds = new Set(SUPPORTED_MODELS.map((m) => m.id));

  if (body.primaryModel !== undefined) {
    if (!validIds.has(body.primaryModel)) {
      res.status(400).json({error: 'Model chính không nằm trong danh sách hỗ trợ.'});
      return;
    }
    config.primaryModel = body.primaryModel;
  }

  if (body.fallbackModel !== undefined) {
    if (body.fallbackModel !== '' && !validIds.has(body.fallbackModel)) {
      res.status(400).json({error: 'Model dự phòng không nằm trong danh sách hỗ trợ.'});
      return;
    }
    config.fallbackModel = body.fallbackModel;
  }

  if (body.dailyWarningLimit !== undefined) {
    const num = Number(body.dailyWarningLimit);
    if (!Number.isFinite(num) || num < 5 || num > 100000) {
      res.status(400).json({error: 'Ngưỡng cảnh báo ngày phải từ 5 đến 100.000 request.'});
      return;
    }
    config.dailyWarningLimit = Math.round(num);
  }

  if (body.max503Retries !== undefined) {
    const retryVal = Number(body.max503Retries);
    if (![0, 1, 2].includes(retryVal)) {
      res.status(400).json({error: 'Số lần retry 503 chỉ được từ 0 đến 2.'});
      return;
    }
    config.max503Retries = retryVal as 0 | 1 | 2;
  }

  if (body.fallbackOn503 !== undefined) {
    config.fallbackOn503 = Boolean(body.fallbackOn503);
  }

  if (body.enforceDailyLimit !== undefined) {
    config.enforceDailyLimit = Boolean(body.enforceDailyLimit);
  }

  res.json({config});
});

app.post('/api/ai-manager/test', async (req, res) => {
  const requestedModel =
    typeof req.body?.modelId === 'string' && req.body.modelId.trim()
      ? req.body.modelId.trim()
      : config.primaryModel;

  const modelMeta = SUPPORTED_MODELS.find((m) => m.id === requestedModel);
  if (!modelMeta) {
    res.status(400).json({error: 'Model được chọn không hợp lệ.'});
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    const log = recordQuotaAndLog({
      source: 'test_connection',
      model: requestedModel,
      fallbackUsed: false,
      ok: false,
      statusCode: 401,
      errorCategory: '401',
      latencyMs: 0,
      retriesAttempted: 0,
      message: 'GEMINI_API_KEY chưa được thiết lập trong Server-side Secrets.',
    });
    res.status(401).json({
      ok: false,
      connected: false,
      statusCode: 401,
      errorCategory: '401',
      error: log.message,
      log,
      stats: quotaStats,
      models: SUPPORTED_MODELS,
    });
    return;
  }

  try {
    const result = await generateWithBounded503Retry(
      ai,
      requestedModel,
      'Reply with exactly: OK',
    );
    updateModelStatus(requestedModel, 'supported', 'Kết nối & phản hồi hợp lệ');
    const log = recordQuotaAndLog({
      source: 'test_connection',
      model: requestedModel,
      fallbackUsed: false,
      ok: true,
      statusCode: 200,
      errorCategory: 'NONE',
      latencyMs: result.latencyMs,
      retriesAttempted: result.retriesAttempted,
      message: `Kết nối thành công tới ${modelMeta.label} (${result.latencyMs}ms${
        result.retriesAttempted > 0 ? `, retry 503: ${result.retriesAttempted}` : ''
      }).`,
    });

    res.json({
      ok: true,
      connected: true,
      statusCode: 200,
      model: requestedModel,
      latencyMs: result.latencyMs,
      retriesAttempted: result.retriesAttempted,
      message: log.message,
      log,
      stats: quotaStats,
      models: SUPPORTED_MODELS,
    });
  } catch (err) {
    const classified =
      (err as {classified?: ClassifiedError}).classified ?? classifyGeminiError(err);
    const retriesAttempted = (err as {retriesAttempted?: number}).retriesAttempted ?? 0;
    const latencyMs = (err as {latencyMs?: number}).latencyMs ?? 0;

    if (classified.category === '404' || classified.category === '403') {
      updateModelStatus(requestedModel, 'unavailable', classified.userMessage);
    }

    const log = recordQuotaAndLog({
      source: 'test_connection',
      model: requestedModel,
      fallbackUsed: false,
      ok: false,
      statusCode: classified.statusCode,
      errorCategory: classified.category,
      latencyMs,
      retriesAttempted,
      message: classified.userMessage,
    });

    res.status(classified.statusCode).json({
      ok: false,
      connected: classified.category !== '401',
      statusCode: classified.statusCode,
      errorCategory: classified.category,
      retriesAttempted,
      error: classified.userMessage,
      log,
      stats: quotaStats,
      models: SUPPORTED_MODELS,
    });
  }
});

app.post('/api/ai-manager/verify-models', async (_req, res) => {
  const ai = getGeminiClient();
  if (!ai) {
    res.status(401).json({
      error: 'GEMINI_API_KEY chưa được thiết lập trong Server-side Secrets.',
      models: SUPPORTED_MODELS,
    });
    return;
  }

  let abortedReason: string | null = null;

  for (const model of SUPPORTED_MODELS) {
    if (abortedReason) {
      break;
    }
    try {
      const result = await generateWithBounded503Retry(ai, model.id, 'OK');
      updateModelStatus(model.id, 'supported', `Khả dụng (${result.latencyMs}ms)`);
      recordQuotaAndLog({
        source: 'model_probe',
        model: model.id,
        fallbackUsed: false,
        ok: true,
        statusCode: 200,
        errorCategory: 'NONE',
        latencyMs: result.latencyMs,
        retriesAttempted: result.retriesAttempted,
        message: `Xác thực model ${model.label} thành công.`,
      });
    } catch (err) {
      const classified =
        (err as {classified?: ClassifiedError}).classified ?? classifyGeminiError(err);
      const retriesAttempted = (err as {retriesAttempted?: number}).retriesAttempted ?? 0;
      const latencyMs = (err as {latencyMs?: number}).latencyMs ?? 0;

      updateModelStatus(model.id, 'unavailable', classified.userMessage);
      recordQuotaAndLog({
        source: 'model_probe',
        model: model.id,
        fallbackUsed: false,
        ok: false,
        statusCode: classified.statusCode,
        errorCategory: classified.category,
        latencyMs,
        retriesAttempted,
        message: `${model.label}: ${classified.userMessage}`,
      });

      // Stop probing immediately on key-wide 401 or 429 quota exhaustion
      if (classified.category === '401' || classified.category === '429') {
        abortedReason = classified.userMessage;
      }
    }
  }

  res.json({
    models: SUPPORTED_MODELS,
    stats: quotaStats,
    logs: connectionLogs,
    warning: abortedReason,
  });
});

app.delete('/api/ai-manager/logs', (_req, res) => {
  connectionLogs.length = 0;
  res.json({logs: connectionLogs});
});

// ---------------- Existing Personal Notes Gemini Assist Route ----------------

interface AssistRequestBody {
  action?: AssistAction;
  title?: string;
  content?: string;
}

app.post('/api/gemini/assist', async (req, res) => {
  const {action, title = '', content = ''} = (req.body ?? {}) as AssistRequestBody;

  if (!action || !['summarize', 'refine', 'takeaways', 'tags'].includes(action)) {
    res.status(400).json({error: 'Invalid action requested.'});
    return;
  }

  const trimmedContent = content.trim();
  if (!trimmedContent && !title.trim()) {
    res.status(400).json({error: 'Vui lòng nhập nội dung ghi chú trước khi sử dụng trợ lý AI.'});
    return;
  }

  const limitError = checkInternalDailyLimit();
  if (limitError) {
    res.status(429).json({error: limitError});
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY chưa được cấu hình trong Settings > Secrets.',
    });
    return;
  }

  const instructions: Record<AssistAction, string> = {
    summarize:
      'Tóm tắt ngắn gọn, súc tích nội dung ghi chú bằng tiếng Việt (hoặc theo ngôn ngữ của ghi chú), giữ lại các luận điểm cốt lõi trong 2-4 câu mạch lạc.',
    refine:
      'Trau chuốt lại nội dung ghi chú cho rõ ràng, tao nhã và mạch lạc hơn nhưng vẫn giữ nguyên ý nghĩa, giọng văn và ngôn ngữ gốc của người viết. Chỉ trả về phần nội dung đã được trau chuốt.',
    takeaways:
      'Trích xuất các ý chính hoặc việc cần làm (tối đa 5 gạch đầu dòng rõ ràng, súc tích) từ ghi chú theo đúng ngôn ngữ của ghi chú.',
    tags:
      'Đề xuất 3 đến 5 thẻ (tags) ngắn gọn không dấu # và phân tách bằng dấu phẩy cho ghi chú này (ví dụ: triết học, nhật ký, ý tưởng). Chỉ trả về danh sách thẻ phân tách bằng dấu phẩy.',
  };

  const promptPayload = `Tiêu đề: ${title || '(Không có tiêu đề)'}\n\nNội dung:\n${trimmedContent}`;
  const primaryId = config.primaryModel;

  try {
    const result = await generateWithBounded503Retry(
      ai,
      primaryId,
      promptPayload,
      instructions[action],
    );
    if (!result.text) {
      res.status(502).json({error: 'Không nhận được phản hồi từ Gemini.'});
      return;
    }

    updateModelStatus(primaryId, 'supported', 'Hoạt động bình thường');
    recordQuotaAndLog({
      source: 'note_assist',
      model: primaryId,
      fallbackUsed: false,
      ok: true,
      statusCode: 200,
      errorCategory: 'NONE',
      latencyMs: result.latencyMs,
      retriesAttempted: result.retriesAttempted,
      message: `Trợ lý ghi chú (${action}) thành công với ${primaryId}.`,
    });

    res.json({
      result: result.text,
      modelUsed: primaryId,
      fallbackUsed: false,
    });
  } catch (primaryErr) {
    const classified =
      (primaryErr as {classified?: ClassifiedError}).classified ??
      classifyGeminiError(primaryErr);
    const retriesAttempted =
      (primaryErr as {retriesAttempted?: number}).retriesAttempted ?? 0;
    const latencyMs = (primaryErr as {latencyMs?: number}).latencyMs ?? 0;

    recordQuotaAndLog({
      source: 'note_assist',
      model: primaryId,
      fallbackUsed: false,
      ok: false,
      statusCode: classified.statusCode,
      errorCategory: classified.category,
      latencyMs,
      retriesAttempted,
      message: `Model chính ${primaryId}: ${classified.userMessage}`,
    });

    // Safe fallback check:
    // Never switch on 401 (invalid key) or 429 daily quota exhaustion across key.
    // Only switch when fallbackModel is configured, distinct, and not marked unavailable.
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
      res.status(classified.statusCode).json({error: classified.userMessage});
      return;
    }

    try {
      const fbResult = await generateWithBounded503Retry(
        ai,
        fallbackId,
        promptPayload,
        instructions[action],
      );
      if (!fbResult.text) {
        res.status(502).json({error: 'Không nhận được phản hồi từ model dự phòng.'});
        return;
      }

      updateModelStatus(fallbackId, 'supported', 'Hoạt động bình thường (Fallback)');
      recordQuotaAndLog({
        source: 'note_assist',
        model: fallbackId,
        fallbackUsed: true,
        ok: true,
        statusCode: 200,
        errorCategory: 'NONE',
        latencyMs: fbResult.latencyMs,
        retriesAttempted: fbResult.retriesAttempted,
        message: `Đã chuyển sang model dự phòng ${fallbackId} thành công.`,
      });

      res.json({
        result: fbResult.text,
        modelUsed: fallbackId,
        fallbackUsed: true,
      });
    } catch (fbErr) {
      const fbClassified =
        (fbErr as {classified?: ClassifiedError}).classified ??
        classifyGeminiError(fbErr);
      const fbRetries = (fbErr as {retriesAttempted?: number}).retriesAttempted ?? 0;
      const fbLatency = (fbErr as {latencyMs?: number}).latencyMs ?? 0;

      if (fbClassified.category === '403' || fbClassified.category === '404') {
        updateModelStatus(fallbackId, 'unavailable', fbClassified.userMessage);
      }

      recordQuotaAndLog({
        source: 'note_assist',
        model: fallbackId,
        fallbackUsed: true,
        ok: false,
        statusCode: fbClassified.statusCode,
        errorCategory: fbClassified.category,
        latencyMs: fbLatency,
        retriesAttempted: fbRetries,
        message: `Model dự phòng ${fallbackId}: ${fbClassified.userMessage}`,
      });

      res.status(fbClassified.statusCode).json({error: fbClassified.userMessage});
    }
  }
});

// ---------------- Klishko Assistant Chat Route ----------------

interface ScopedNoteInput {
  id: string;
  title: string;
  content: string;
  folder: string;
  tags: string[];
  pinned: boolean;
  updatedAt: string;
}

interface ScopedTaskInput {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  priority: string;
  status: string;
}

interface AssistantHistoryItem {
  role: 'user' | 'assistant';
  text: string;
}

interface AssistantConfigInput {
  language?: 'vi' | 'en' | 'bilingual';
  responseStyle?: 'concise' | 'balanced' | 'detailed' | 'executive';
  allowNoteAccess?: boolean;
}

interface ScopedPlanInput {
  id: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  priority: string;
  status: string;
}

interface ScopedVisionBoardInput {
  id: string;
  title: string;
  description: string;
  goals: Array<{title: string; author?: string; quoteText?: string}>;
}

interface AssistantChatRequest {
  requestId?: string;
  message?: string;
  history?: AssistantHistoryItem[];
  notes?: ScopedNoteInput[];
  tasks?: ScopedTaskInput[];
  plans?: ScopedPlanInput[];
  visionBoards?: ScopedVisionBoardInput[];
  assistantConfig?: AssistantConfigInput;
}

const inFlightAssistantRequests = new Set<string>();

const ACTION_START_MARKER = '<<<ACTION_JSON>>>';
const ACTION_END_MARKER = '<<<END_ACTION_JSON>>>';

const VALID_PRIORITIES = new Set(['low', 'medium', 'high', 'urgent']);
const VALID_TASK_STATUSES = new Set(['pending', 'in_progress', 'completed']);
const VALID_NOTE_FOLDERS = new Set(['philosophy', 'journal', 'reading', 'ideas']);
const VALID_SETTINGS_CATS = new Set([
  'account',
  'profile',
  'appearance',
  'ai-api',
  'chatbot',
  'voice',
  'planner',
  'music',
  'notifications',
  'backup',
  'privacy',
  'about',
]);

function getVietnameseWeekdayLabel(date = new Date()): string {
  const days = [
    'Chủ Nhật',
    'Thứ Hai',
    'Thứ Ba',
    'Thứ Tư',
    'Thứ Năm',
    'Thứ Sáu',
    'Thứ Bảy',
  ];
  return days[date.getDay()] ?? 'Hôm nay';
}

function buildAssistantContextAndInstruction(body: AssistantChatRequest) {
  const allowNotes = body.assistantConfig?.allowNoteAccess !== false;
  const scopedNotes =
    allowNotes && Array.isArray(body.notes) ? body.notes.slice(0, 35) : [];
  const scopedTasks = Array.isArray(body.tasks) ? body.tasks.slice(0, 50) : [];
  const scopedPlans = Array.isArray(body.plans) ? body.plans.slice(0, 20) : [];
  const scopedBoards = Array.isArray(body.visionBoards)
    ? body.visionBoards.slice(0, 12)
    : [];
  const recentHistory = Array.isArray(body.history) ? body.history.slice(-12) : [];

  const langPref = body.assistantConfig?.language ?? 'vi';
  const langInstruction =
    langPref === 'en'
      ? 'Answer in natural, refined, respectful English and address the user as "Sir".'
      : langPref === 'bilingual'
        ? 'Trả lời song ngữ Việt - Anh lịch thiệp khi thích hợp; xưng hô là "Ngài" (tiếng Việt) hoặc "Sir" (tiếng Anh).'
        : 'Trả lời hoàn toàn bằng tiếng Việt tự nhiên, lịch thiệp, trân trọng; luôn gọi người dùng là "Ngài" (hoặc "Sir" khi dùng thuật ngữ tiếng Anh).';

  const stylePref = body.assistantConfig?.responseStyle ?? 'balanced';
  const styleInstruction =
    stylePref === 'concise'
      ? 'Phong cách ngắn gọn, rõ ràng, trang trọng, đi thẳng vào trọng tâm để tiết kiệm thời gian cho Ngài.'
      : stylePref === 'detailed'
        ? 'Phong cách phân tích sâu, giải thích rõ ràng, tận tâm và đưa ra từng bước cụ thể phục vụ Ngài.'
        : stylePref === 'executive'
          ? 'Phong cách điều hành chuyên nghiệp, kính cẩn: nêu trọng tâm, rủi ro và đề xuất hành động rõ ràng cho Ngài.'
          : 'Phong cách trò chuyện cân bằng, trân trọng, tận tụy như một quản gia/trợ lý riêng chuẩn mực.';

  const today = new Date();
  const todayStr = getTodayDateString();
  const weekdayLabel = getVietnameseWeekdayLabel(today);

  const notesContext =
    scopedNotes.length > 0
      ? scopedNotes
          .map(
            (n) =>
              `- [ID:${n.id}] (${n.folder}${n.pinned ? ', đã ghim' : ''}) Tiêu đề: "${
                n.title || 'Không tiêu đề'
              }" | Thẻ: ${n.tags.join(', ') || 'không'} | Nội dung: ${n.content.slice(0, 650)}`,
          )
          .join('\n')
      : '(Chưa có ghi chú khả dụng)';

  const tasksContext =
    scopedTasks.length > 0
      ? scopedTasks
          .map(
            (t) =>
              `- [ID:${t.id}] "${t.title}" | Trạng thái: ${t.status} | Ưu tiên: ${t.priority} | Hạn: ${
                t.dueDate || 'chưa đặt'
              }${t.description ? ` | Mô tả: ${t.description.slice(0, 180)}` : ''}`,
          )
          .join('\n')
      : '(Chưa có công việc nào)';

  const plansContext =
    scopedPlans.length > 0
      ? scopedPlans
          .map(
            (p) =>
              `- [ID:${p.id}] "${p.title}" | Trạng thái: ${p.status} | Ưu tiên: ${p.priority} | ${p.startDate || '?'} -> ${p.endDate || '?'}`,
          )
          .join('\n')
      : '(Chưa có kế hoạch nào)';

  const visionContext =
    scopedBoards.length > 0
      ? scopedBoards
          .map(
            (b) =>
              `- [BoardID:${b.id}] "${b.title}": ${
                b.goals.map((g) => g.title).filter(Boolean).join('; ') || 'Chưa có mục tiêu'
              }`,
          )
          .join('\n')
      : '(Chưa có Vision Board nào)';

  const systemInstruction = `Bạn là Klishko Assistant — Trợ lý Cá nhân AI thông minh, lịch thiệp và tận tâm trong ứng dụng Personal Notes.
Thời gian hiện tại: ${weekdayLabel}, ngày ${todayStr}.
Ngôn ngữ: ${langInstruction}
Phong cách: ${styleInstruction}

XƯNG HÔ BẮT BUỘC:
- Luôn gọi người dùng một cách trân trọng là "Ngài" khi trả lời tiếng Việt (ví dụ: "Dạ thưa Ngài,", "Kính thưa Ngài,", "xin phép hỗ trợ Ngài") hoặc "Sir" khi trả lời bằng tiếng Anh/song ngữ (ví dụ: "Certainly, Sir.", "Right away, Sir.").
- Tự xưng là "Klishko" hoặc "tôi" với thái độ kính trọng, chuẩn mực, tận tụy.

VAI TRÒ & CÁCH GIAO TIẾP:
1. Trò chuyện tự nhiên, duy trì ngữ cảnh xuyên suốt cuộc hội thoại; hiểu các câu hỏi nối tiếp liên quan đến những gì vừa trao đổi với Ngài.
2. Hỗ trợ toàn diện cho Ngài về học tập, công việc, lập kế hoạch, quản lý cá nhân, phân tích ghi chú, viết email/báo cáo và đề xuất phương án thực hiện.
3. Khi thông tin Ngài cung cấp còn thiếu hoặc cần làm rõ thêm (ví dụ chưa rõ hạn hoàn thành, phạm vi mục tiêu, đối tượng nhận email...), hãy trả lời phần hữu ích trước và kính cẩn đặt 1–2 câu hỏi làm rõ để phục vụ Ngài tốt nhất.
4. CHỈ sử dụng dữ liệu trong phạm vi ngữ cảnh được cung cấp; tuyệt đối không bịa đặt dữ liệu ngoài phạm vi.${
    allowNotes
      ? ''
      : ' Lưu ý: Ngài đang tắt quyền đọc ghi chú, tuyệt đối không suy đoán nội dung ghi chú.'
  }

NGỮ CẢNH DỮ LIỆU CỦA NGÀI HIỆN TẠI:
[Ghi chú khả dụng]
${notesContext}

[Công việc (Task Manager)]
${tasksContext}

[Kế hoạch (Visual Planner)]
${plansContext}

[Mục tiêu (Vision Board)]
${visionContext}

QUY TẮC SMART DATA INPUT & AI ACTIONS:
- Khi Ngài yêu cầu tạo/cập nhật công việc, tạo/chỉnh sửa ghi chú, tạo/điều chỉnh kế hoạch, tạo mục tiêu Vision Board hoặc hỏi cách chỉnh sửa Settings:
  1) Đầu tiên, viết câu trả lời tự nhiên, trân trọng bằng văn bản (trình bày với Ngài những gì Klishko chuẩn bị thực hiện, phân tích/đề xuất rõ ràng).
  2) Ở CUỐI phản hồi, gắn duy nhất 1 khối JSON theo đúng định dạng dưới đây để giao diện hiển thị BẢN XEM TRƯỚC (Preview) cho Ngài xác nhận trước khi lưu:
${ACTION_START_MARKER}
{
  "matchedNoteIds": ["id-ghi-chu-lien-quan"],
  "proposedActions": [
    {
      "kind": "create_tasks | update_tasks | create_note | update_note | create_plan | update_plan | create_vision_goal | open_settings",
      "title": "Tiêu đề ngắn gọn của hành động xem trước",
      "summary": "Mô tả ngắn thao tác sẽ áp dụng khi Ngài xác nhận",
      "tasks": [{"id": "nếu update_tasks", "title": "...", "description": "...", "dueDate": "YYYY-MM-DD", "priority": "low|medium|high|urgent", "status": "pending|in_progress|completed"}],
      "note": {"id": "nếu update_note", "title": "...", "content": "...", "folder": "philosophy|journal|reading|ideas", "tags": ["..."]},
      "plan": {"id": "nếu update_plan", "title": "...", "description": "...", "startDate": "YYYY-MM-DD", "endDate": "YYYY-MM-DD", "priority": "low|medium|high|urgent", "status": "planning|active|completed|paused", "coverStyle": "strategy|horizon|botanical", "imageSuggestion": "...", "tasks": [{"title": "...", "description": "...", "dueDate": "YYYY-MM-DD", "priority": "low|medium|high|urgent"}]},
      "visionGoal": {"boardId": "id nếu có hoặc rỗng", "boardTitle": "Tên Vision Board", "goalTitle": "Tên mục tiêu", "description": "Mô tả mục tiêu", "steps": ["Bước 1...", "Bước 2..."]},
      "settingsCategory": "account|profile|appearance|ai-api|chatbot|voice|planner|music|notifications|backup|privacy|about"
    }
  ],
  "pendingConfirmation": {
    "actionType": "none | bulk_update_tasks | bulk_delete_tasks | bulk_delete_notes",
    "summary": "",
    "targetIds": [],
    "newStatus": "pending"
  }
}
${ACTION_END_MARKER}
- CHÚ Ý ĐỊNH DẠNG:
  - Tính chính xác ngày YYYY-MM-DD dựa trên ngày hiện tại (${weekdayLabel}, ${todayStr}) khi Ngài nói "thứ hai", "ngày mai", "tuần tới", v.v.
  - Chỉ đưa vào khối ${ACTION_START_MARKER} các trường liên quan tới action đang đề xuất. Nếu là câu hỏi trò chuyện thông thường, phân tích, tóm tắt hay viết email không cần thao tác dữ liệu (và không tìm kiếm ghi chú), KHÔNG cần chèn khối ${ACTION_START_MARKER}.
  - Không bao giờ tự ý thay đổi cài đặt Settings quan trọng (với Settings chỉ dùng action "open_settings" để hướng dẫn Ngài tự mở mục tương ứng).
  - Nếu Ngài yêu cầu XÓA hoặc SỬA HÀNG LOẠT nhiều task/ghi chú, bắt buộc dùng "pendingConfirmation" để xin phép Ngài xác nhận.`;

  const contents = [
    ...recentHistory
      .filter((h) => h && typeof h.text === 'string' && h.text.trim())
      .map((h) => ({
        role: h.role === 'user' ? ('user' as const) : ('model' as const),
        parts: [{text: h.text.slice(0, 4000)}],
      })),
    {
      role: 'user' as const,
      parts: [{text: (body.message ?? '').trim()}],
    },
  ];

  return {systemInstruction, contents};
}

function normalizeProposedActions(rawActions: unknown, legacyRaw?: Record<string, unknown>) {
  const list: Array<Record<string, unknown>> = [];
  const rawList = Array.isArray(rawActions) ? rawActions : [];

  rawList.forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const rec = item as Record<string, unknown>;
    const kind = String(rec.kind ?? '');
    const id = `act-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`;

    if (kind === 'create_tasks' || kind === 'update_tasks') {
      const tasksArr = Array.isArray(rec.tasks) ? rec.tasks : [];
      const tasks = tasksArr
        .filter((t) => t && typeof t === 'object' && String((t as Record<string, unknown>).title ?? '').trim())
        .map((t) => {
          const tr = t as Record<string, unknown>;
          const prio = String(tr.priority ?? 'medium');
          const st = String(tr.status ?? 'pending');
          return {
            ...(typeof tr.id === 'string' && tr.id.trim() ? {id: tr.id.trim()} : {}),
            title: String(tr.title).trim().slice(0, 240),
            description: String(tr.description ?? '').trim().slice(0, 2000),
            dueDate: String(tr.dueDate ?? '').trim().slice(0, 32),
            priority: VALID_PRIORITIES.has(prio) ? prio : 'medium',
            status: VALID_TASK_STATUSES.has(st) ? st : 'pending',
          };
        });
      if (tasks.length === 0) return;
      list.push({
        id,
        kind,
        title: String(rec.title ?? (kind === 'create_tasks' ? 'Tạo công việc mới' : 'Cập nhật công việc')).trim(),
        ...(typeof rec.summary === 'string' && rec.summary.trim() ? {summary: rec.summary.trim()} : {}),
        status: 'pending',
        tasks,
      });
      return;
    }

    if (kind === 'create_note' || kind === 'update_note') {
      const nr = (rec.note && typeof rec.note === 'object' ? rec.note : null) as Record<string, unknown> | null;
      if (!nr) return;
      const folder = String(nr.folder ?? 'ideas');
      const tags = Array.isArray(nr.tags)
        ? nr.tags.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 10)
        : [];
      list.push({
        id,
        kind,
        title: String(rec.title ?? (kind === 'create_note' ? 'Tạo ghi chú mới' : 'Cập nhật ghi chú')).trim(),
        ...(typeof rec.summary === 'string' && rec.summary.trim() ? {summary: rec.summary.trim()} : {}),
        status: 'pending',
        note: {
          ...(typeof nr.id === 'string' && nr.id.trim() ? {id: nr.id.trim()} : {}),
          title: String(nr.title ?? 'Ghi chú mới').trim().slice(0, 240),
          content: String(nr.content ?? '').trim().slice(0, 20000),
          folder: VALID_NOTE_FOLDERS.has(folder) ? folder : 'ideas',
          tags,
        },
      });
      return;
    }

    if (kind === 'create_plan' || kind === 'update_plan') {
      const pr = (rec.plan && typeof rec.plan === 'object' ? rec.plan : null) as Record<string, unknown> | null;
      if (!pr || !String(pr.title ?? '').trim()) return;
      const prio = String(pr.priority ?? 'medium');
      const planTasks = Array.isArray(pr.tasks)
        ? pr.tasks
            .filter((t) => t && typeof t === 'object' && String((t as Record<string, unknown>).title ?? '').trim())
            .map((t) => {
              const tr = t as Record<string, unknown>;
              const tp = String(tr.priority ?? 'medium');
              return {
                title: String(tr.title).trim().slice(0, 240),
                description: String(tr.description ?? '').trim().slice(0, 1000),
                dueDate: String(tr.dueDate ?? '').trim().slice(0, 32),
                priority: VALID_PRIORITIES.has(tp) ? tp : 'medium',
              };
            })
        : [];
      list.push({
        id,
        kind,
        title: String(rec.title ?? (kind === 'create_plan' ? 'Tạo kế hoạch trong Planner' : 'Cập nhật kế hoạch')).trim(),
        ...(typeof rec.summary === 'string' && rec.summary.trim() ? {summary: rec.summary.trim()} : {}),
        status: 'pending',
        plan: {
          ...(typeof pr.id === 'string' && pr.id.trim() ? {id: pr.id.trim()} : {}),
          title: String(pr.title).trim().slice(0, 240),
          description: String(pr.description ?? '').trim().slice(0, 4000),
          startDate: String(pr.startDate ?? getTodayDateString()).trim().slice(0, 32),
          endDate: String(pr.endDate ?? getTodayDateString()).trim().slice(0, 32),
          priority: VALID_PRIORITIES.has(prio) ? prio : 'medium',
          ...(typeof pr.status === 'string' ? {status: pr.status} : {}),
          coverStyle: String(pr.coverStyle ?? 'strategy'),
          imageSuggestion: String(pr.imageSuggestion ?? '').trim().slice(0, 400),
          tasks: planTasks,
        },
      });
      return;
    }

    if (kind === 'create_vision_goal') {
      const vg = (rec.visionGoal && typeof rec.visionGoal === 'object'
        ? rec.visionGoal
        : null) as Record<string, unknown> | null;
      if (!vg || !String(vg.goalTitle ?? '').trim()) return;
      const steps = Array.isArray(vg.steps)
        ? vg.steps.filter((s): s is string => typeof s === 'string' && s.trim().length > 0).slice(0, 12)
        : [];
      list.push({
        id,
        kind,
        title: String(rec.title ?? 'Thêm mục tiêu vào Vision Board').trim(),
        ...(typeof rec.summary === 'string' && rec.summary.trim() ? {summary: rec.summary.trim()} : {}),
        status: 'pending',
        visionGoal: {
          ...(typeof vg.boardId === 'string' && vg.boardId.trim() ? {boardId: vg.boardId.trim()} : {}),
          boardTitle: String(vg.boardTitle ?? 'Vision Board Mục tiêu').trim().slice(0, 160),
          goalTitle: String(vg.goalTitle).trim().slice(0, 200),
          description: String(vg.description ?? '').trim().slice(0, 1500),
          steps,
        },
      });
      return;
    }

    if (kind === 'open_settings') {
      const cat = String(rec.settingsCategory ?? 'appearance');
      if (!VALID_SETTINGS_CATS.has(cat)) return;
      list.push({
        id,
        kind,
        title: String(rec.title ?? 'Mở mục Cài đặt liên quan').trim(),
        ...(typeof rec.summary === 'string' && rec.summary.trim() ? {summary: rec.summary.trim()} : {}),
        status: 'pending',
        settingsCategory: cat,
      });
    }
  });

  // Backwards-compatible mapping if model returned legacy createTasks / createPlan keys
  if (list.length === 0 && legacyRaw) {
    if (Array.isArray(legacyRaw.createTasks) && legacyRaw.createTasks.length > 0) {
      const normalizedLegacyTasks = normalizeProposedActions([
        {kind: 'create_tasks', title: 'Tạo công việc vào Task Manager', tasks: legacyRaw.createTasks},
      ]);
      list.push(...normalizedLegacyTasks);
    }
    const legacyPlan = legacyRaw.createPlan as Record<string, unknown> | undefined;
    if (legacyPlan && legacyPlan.shouldCreatePlan && String(legacyPlan.title ?? '').trim()) {
      const normalizedLegacyPlan = normalizeProposedActions([
        {kind: 'create_plan', title: 'Tạo kế hoạch trong Visual Planner', plan: legacyPlan},
      ]);
      list.push(...normalizedLegacyPlan);
    }
  }

  return list;
}

function parseAssistantActionBlock(actionText: string): {
  matchedNoteIds: string[];
  proposedActions: Array<Record<string, unknown>>;
  pendingConfirmation?: Record<string, unknown>;
} {
  const cleaned = actionText
    .replace(ACTION_END_MARKER, '')
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();

  if (!cleaned) {
    return {matchedNoteIds: [], proposedActions: []};
  }

  let parsed: Record<string, unknown> | null = null;
  try {
    parsed = JSON.parse(cleaned) as Record<string, unknown>;
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) {
      try {
        parsed = JSON.parse(match[0]) as Record<string, unknown>;
      } catch {
        parsed = null;
      }
    }
  }

  if (!parsed) {
    return {matchedNoteIds: [], proposedActions: []};
  }

  const matchedNoteIds = Array.isArray(parsed.matchedNoteIds)
    ? parsed.matchedNoteIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];
  const proposedActions = normalizeProposedActions(parsed.proposedActions, parsed);

  const pc = parsed.pendingConfirmation as Record<string, unknown> | undefined;
  const pendingConfirmation =
    pc &&
    typeof pc.actionType === 'string' &&
    pc.actionType !== 'none' &&
    Array.isArray(pc.targetIds) &&
    pc.targetIds.length > 0
      ? {
          actionType: pc.actionType,
          summary: String(pc.summary ?? ''),
          targetIds: pc.targetIds.filter((x): x is string => typeof x === 'string'),
          ...(typeof pc.newStatus === 'string' ? {newStatus: pc.newStatus} : {}),
        }
      : undefined;

  return {matchedNoteIds, proposedActions, pendingConfirmation};
}

app.post('/api/ai-assistant/chat/stream', async (req, res) => {
  const body = (req.body ?? {}) as AssistantChatRequest;
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';

  if (!message) {
    res.status(400).json({error: 'Vui lòng nhập nội dung tin nhắn.'});
    return;
  }

  if (requestId && inFlightAssistantRequests.has(requestId)) {
    res.status(409).json({error: 'Yêu cầu này đang được xử lý, vui lòng chờ.'});
    return;
  }

  const limitError = checkInternalDailyLimit();
  if (limitError) {
    res.status(429).json({error: limitError});
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY chưa được cấu hình trong Settings > Secrets.',
    });
    return;
  }

  if (requestId) {
    inFlightAssistantRequests.add(requestId);
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  const abortController = new AbortController();
  let clientClosed = false;
  res.on('close', () => {
    if (!res.writableEnded) {
      clientClosed = true;
      abortController.abort();
    }
  });

  const sendEvent = (payload: Record<string, unknown>) => {
    if (clientClosed || res.writableEnded) return;
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  };

  try {
    const {systemInstruction, contents} = buildAssistantContextAndInstruction(body);

    const streamWithModel = async (
      modelId: string,
      fallbackUsed: boolean,
    ): Promise<boolean> => {
      const modelMeta = SUPPORTED_MODELS.find((m) => m.id === modelId);
      const max503Retries = config.max503Retries;
      let retriesAttempted = 0;
      let emittedAnyDelta = false;
      const startedAt = Date.now();

      while (true) {
        let rawAccumulated = '';
        let emittedLen = 0;
        let inActionBlock = false;
        let actionRaw = '';

        const flushSafeDelta = (final = false) => {
          if (inActionBlock) return;
          const idx = rawAccumulated.indexOf(ACTION_START_MARKER, emittedLen);
          if (idx !== -1) {
            const safeChunk = rawAccumulated.slice(emittedLen, idx);
            if (safeChunk) {
              emittedAnyDelta = true;
              sendEvent({type: 'delta', text: safeChunk});
            }
            emittedLen = idx;
            inActionBlock = true;
            actionRaw = rawAccumulated.slice(idx + ACTION_START_MARKER.length);
            return;
          }
          const safeEnd = final
            ? rawAccumulated.length
            : Math.max(emittedLen, rawAccumulated.length - (ACTION_START_MARKER.length - 1));
          if (safeEnd > emittedLen) {
            const safeChunk = rawAccumulated.slice(emittedLen, safeEnd);
            if (safeChunk) {
              emittedAnyDelta = true;
              sendEvent({type: 'delta', text: safeChunk});
            }
            emittedLen = safeEnd;
          }
        };

        try {
          sendEvent({type: 'meta', modelUsed: modelId, fallbackUsed});

          const responseStream = await ai.models.generateContentStream({
            model: modelId,
            contents,
            config: {
              systemInstruction,
              abortSignal: abortController.signal,
              ...(modelMeta?.supportsThinking
                ? {thinkingConfig: {thinkingLevel: ThinkingLevel.LOW}}
                : {}),
            },
          });

          for await (const chunk of responseStream) {
            if (clientClosed) break;
            const chunkText = chunk.text ?? '';
            if (!chunkText) continue;

            if (inActionBlock) {
              actionRaw += chunkText;
            } else {
              rawAccumulated += chunkText;
              flushSafeDelta(false);
            }
          }

          if (clientClosed) {
            return true;
          }

          flushSafeDelta(true);

          const markerIdx = rawAccumulated.indexOf(ACTION_START_MARKER);
          const replyText = (
            markerIdx !== -1 ? rawAccumulated.slice(0, markerIdx) : rawAccumulated
          ).trim();
          const parsedActions = parseAssistantActionBlock(actionRaw);

          updateModelStatus(
            modelId,
            'supported',
            fallbackUsed ? 'Hoạt động bình thường (Fallback)' : 'Hoạt động bình thường',
          );
          recordQuotaAndLog({
            source: 'ai_assistant',
            model: modelId,
            fallbackUsed,
            ok: true,
            statusCode: 200,
            errorCategory: 'NONE',
            latencyMs: Date.now() - startedAt,
            retriesAttempted,
            message: fallbackUsed
              ? `Klishko Assistant chuyển sang model dự phòng ${modelId} (stream) thành công.`
              : `Klishko Assistant phản hồi thành công (stream) với ${modelId}.`,
          });

          sendEvent({
            type: 'done',
            reply: replyText || 'Dạ thưa Ngài, Klishko Assistant đã hoàn tất yêu cầu của Sir.',
            matchedNoteIds: parsedActions.matchedNoteIds,
            proposedActions: parsedActions.proposedActions,
            ...(parsedActions.pendingConfirmation
              ? {pendingConfirmation: parsedActions.pendingConfirmation}
              : {}),
            modelUsed: modelId,
            fallbackUsed,
          });
          return true;
        } catch (err) {
          if (clientClosed || abortController.signal.aborted) {
            return true;
          }
          const classified = classifyGeminiError(err);
          // Only retry 503 if no text has been streamed to the client yet
          if (!emittedAnyDelta && classified.isRetryable503 && retriesAttempted < max503Retries) {
            retriesAttempted += 1;
            await sleep(600 * retriesAttempted);
            continue;
          }
          throw Object.assign(new Error(classified.userMessage), {
            classified,
            retriesAttempted,
            latencyMs: Date.now() - startedAt,
            emittedAnyDelta,
          });
        }
      }
    };

    const primaryId = config.primaryModel;
    try {
      await streamWithModel(primaryId, false);
    } catch (primaryErr) {
      const classified =
        (primaryErr as {classified?: ClassifiedError}).classified ??
        classifyGeminiError(primaryErr);
      const retriesAttempted =
        (primaryErr as {retriesAttempted?: number}).retriesAttempted ?? 0;
      const latencyMs = (primaryErr as {latencyMs?: number}).latencyMs ?? 0;
      const emittedAnyDelta = Boolean(
        (primaryErr as {emittedAnyDelta?: boolean}).emittedAnyDelta,
      );

      recordQuotaAndLog({
        source: 'ai_assistant',
        model: primaryId,
        fallbackUsed: false,
        ok: false,
        statusCode: classified.statusCode,
        errorCategory: classified.category,
        latencyMs,
        retriesAttempted,
        message: `Klishko Assistant (${primaryId}): ${classified.userMessage}`,
      });

      const fallbackId = config.fallbackModel;
      const fallbackMeta = SUPPORTED_MODELS.find((m) => m.id === fallbackId);
      const canTryFallback =
        !emittedAnyDelta &&
        !clientClosed &&
        Boolean(fallbackId) &&
        fallbackId !== primaryId &&
        fallbackMeta?.verified !== 'unavailable' &&
        classified.category !== '401' &&
        !classified.isDailyQuotaExhausted &&
        (classified.category !== '503' || config.fallbackOn503);

      if (!canTryFallback) {
        sendEvent({
          type: 'error',
          statusCode: classified.statusCode,
          error: classified.userMessage,
        });
        return;
      }

      try {
        await streamWithModel(fallbackId, true);
      } catch (fbErr) {
        const fbClassified =
          (fbErr as {classified?: ClassifiedError}).classified ??
          classifyGeminiError(fbErr);
        const fbRetries = (fbErr as {retriesAttempted?: number}).retriesAttempted ?? 0;
        const fbLatency = (fbErr as {latencyMs?: number}).latencyMs ?? 0;

        recordQuotaAndLog({
          source: 'ai_assistant',
          model: fallbackId,
          fallbackUsed: true,
          ok: false,
          statusCode: fbClassified.statusCode,
          errorCategory: fbClassified.category,
          latencyMs: fbLatency,
          retriesAttempted: fbRetries,
          message: `Klishko Assistant fallback (${fallbackId}): ${fbClassified.userMessage}`,
        });

        sendEvent({
          type: 'error',
          statusCode: fbClassified.statusCode,
          error: fbClassified.userMessage,
        });
      }
    }
  } finally {
    if (requestId) {
      inFlightAssistantRequests.delete(requestId);
    }
    if (!res.writableEnded) {
      res.end();
    }
  }
});

async function runConversationalJsonCall(
  ai: GoogleGenAI,
  modelId: string,
  systemInstruction: string,
  contents: Array<{role: 'user' | 'model'; parts: Array<{text: string}>}>,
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
          systemInstruction,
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

app.post('/api/ai-assistant/chat', async (req, res) => {
  const body = (req.body ?? {}) as AssistantChatRequest;
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';

  if (!message) {
    res.status(400).json({error: 'Vui lòng nhập nội dung tin nhắn.'});
    return;
  }

  if (requestId && inFlightAssistantRequests.has(requestId)) {
    res.status(409).json({error: 'Yêu cầu này đang được xử lý, vui lòng chờ.'});
    return;
  }

  const limitError = checkInternalDailyLimit();
  if (limitError) {
    res.status(429).json({error: limitError});
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY chưa được cấu hình trong Settings > Secrets.',
    });
    return;
  }

  if (requestId) {
    inFlightAssistantRequests.add(requestId);
  }

  try {
    const {systemInstruction, contents} = buildAssistantContextAndInstruction(body);
    const primaryId = config.primaryModel;

    const formatReply = (rawText: string) => {
      const markerIdx = rawText.indexOf(ACTION_START_MARKER);
      const replyText = (markerIdx !== -1 ? rawText.slice(0, markerIdx) : rawText).trim();
      const actionRaw =
        markerIdx !== -1 ? rawText.slice(markerIdx + ACTION_START_MARKER.length) : '';
      const parsedActions = parseAssistantActionBlock(actionRaw);
      return {
        reply: replyText || 'Dạ thưa Ngài, Klishko Assistant đã hoàn tất yêu cầu của Sir.',
        matchedNoteIds: parsedActions.matchedNoteIds,
        proposedActions: parsedActions.proposedActions,
        ...(parsedActions.pendingConfirmation
          ? {pendingConfirmation: parsedActions.pendingConfirmation}
          : {}),
      };
    };

    try {
      const result = await runConversationalJsonCall(ai, primaryId, systemInstruction, contents);
      updateModelStatus(primaryId, 'supported', 'Hoạt động bình thường');
      recordQuotaAndLog({
        source: 'ai_assistant',
        model: primaryId,
        fallbackUsed: false,
        ok: true,
        statusCode: 200,
        errorCategory: 'NONE',
        latencyMs: result.latencyMs,
        retriesAttempted: result.retriesAttempted,
        message: `Klishko Assistant phản hồi thành công với ${primaryId}.`,
      });

      res.json({
        ...formatReply(result.text),
        modelUsed: primaryId,
        fallbackUsed: false,
      });
    } catch (primaryErr) {
      const classified =
        (primaryErr as {classified?: ClassifiedError}).classified ??
        classifyGeminiError(primaryErr);
      const retriesAttempted =
        (primaryErr as {retriesAttempted?: number}).retriesAttempted ?? 0;
      const latencyMs = (primaryErr as {latencyMs?: number}).latencyMs ?? 0;

      recordQuotaAndLog({
        source: 'ai_assistant',
        model: primaryId,
        fallbackUsed: false,
        ok: false,
        statusCode: classified.statusCode,
        errorCategory: classified.category,
        latencyMs,
        retriesAttempted,
        message: `Klishko Assistant (${primaryId}): ${classified.userMessage}`,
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
        res.status(classified.statusCode).json({error: classified.userMessage});
        return;
      }

      try {
        const fbResult = await runConversationalJsonCall(
          ai,
          fallbackId,
          systemInstruction,
          contents,
        );
        updateModelStatus(fallbackId, 'supported', 'Hoạt động bình thường (Fallback)');
        recordQuotaAndLog({
          source: 'ai_assistant',
          model: fallbackId,
          fallbackUsed: true,
          ok: true,
          statusCode: 200,
          errorCategory: 'NONE',
          latencyMs: fbResult.latencyMs,
          retriesAttempted: fbResult.retriesAttempted,
          message: `Klishko Assistant chuyển sang model dự phòng ${fallbackId} thành công.`,
        });

        res.json({
          ...formatReply(fbResult.text),
          modelUsed: fallbackId,
          fallbackUsed: true,
        });
      } catch (fbErr) {
        const fbClassified =
          (fbErr as {classified?: ClassifiedError}).classified ??
          classifyGeminiError(fbErr);
        const fbRetries = (fbErr as {retriesAttempted?: number}).retriesAttempted ?? 0;
        const fbLatency = (fbErr as {latencyMs?: number}).latencyMs ?? 0;

        recordQuotaAndLog({
          source: 'ai_assistant',
          model: fallbackId,
          fallbackUsed: true,
          ok: false,
          statusCode: fbClassified.statusCode,
          errorCategory: fbClassified.category,
          latencyMs: fbLatency,
          retriesAttempted: fbRetries,
          message: `Klishko Assistant fallback (${fallbackId}): ${fbClassified.userMessage}`,
        });

        res.status(fbClassified.statusCode).json({error: fbClassified.userMessage});
      }
    }
  } finally {
    if (requestId) {
      inFlightAssistantRequests.delete(requestId);
    }
  }
});

// ---------------- AI Visual Planner Routes ----------------

const PLAN_GENERATE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    title: {type: Type.STRING},
    description: {type: Type.STRING},
    startDate: {type: Type.STRING, description: 'YYYY-MM-DD'},
    endDate: {type: Type.STRING, description: 'YYYY-MM-DD'},
    priority: {type: Type.STRING, description: 'low, medium, high, hoặc urgent'},
    coverStyle: {
      type: Type.STRING,
      description: 'Chọn phong cách ảnh bìa phù hợp nhất: strategy, horizon, hoặc botanical',
    },
    imageSuggestion: {
      type: Type.STRING,
      description: 'Gợi ý chi tiết chủ đề & phong cách ảnh minh họa phù hợp cho kế hoạch này.',
    },
    tasks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: {type: Type.STRING},
          description: {type: Type.STRING},
          dueDate: {type: Type.STRING, description: 'YYYY-MM-DD trong khoảng từ startDate đến endDate'},
          priority: {type: Type.STRING, description: 'low, medium, high, hoặc urgent'},
        },
        required: ['title', 'description', 'dueDate', 'priority'],
      },
    },
  },
  required: [
    'title',
    'description',
    'startDate',
    'endDate',
    'priority',
    'coverStyle',
    'imageSuggestion',
    'tasks',
  ],
};

async function runPlannerJsonCall(
  ai: GoogleGenAI,
  modelId: string,
  systemInstruction: string,
  contents: string,
  schema?: object,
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
          systemInstruction,
          ...(schema
            ? {responseMimeType: 'application/json', responseSchema: schema}
            : {}),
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

app.post('/api/ai-planner/generate', async (req, res) => {
  const goal = typeof req.body?.goal === 'string' ? req.body.goal.trim() : '';
  const sourceNoteTitle =
    typeof req.body?.sourceNoteTitle === 'string' ? req.body.sourceNoteTitle.trim() : '';

  if (!goal) {
    res.status(400).json({error: 'Vui lòng nhập mục tiêu hoặc yêu cầu để tạo kế hoạch.'});
    return;
  }

  const limitError = checkInternalDailyLimit();
  if (limitError) {
    res.status(429).json({error: limitError});
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY chưa được cấu hình trong Settings > Secrets.',
    });
    return;
  }

  const today = getTodayDateString();
  const systemInstruction = `Bạn là Klishko Assistant — chuyên gia lập kế hoạch chiến lược tận tâm trong ứng dụng Personal Notes.
Ngày hôm nay: ${today}.
Hãy chuyển mục tiêu hoặc ghi chú của Ngài thành một kế hoạch hành động rõ ràng bằng tiếng Việt trang nhã (gọi người dùng là "Ngài" nếu có lời dẫn):
- Chia nhỏ thành 4 đến 7 công việc cụ thể, thực tế.
- Đề xuất ngày bắt đầu (startDate), ngày kết thúc (endDate) và hạn từng công việc (dueDate) hợp lý.
- Phân loại mức độ ưu tiên (low, medium, high, urgent).
- Viết mô tả kế hoạch súc tích và gợi ý phong cách ảnh minh họa phù hợp.`;

  const prompt = sourceNoteTitle
    ? `Tạo kế hoạch từ ghi chú "${sourceNoteTitle}":\n\n${goal}`
    : `Yêu cầu lập kế hoạch:\n\n${goal}`;

  const primaryId = config.primaryModel;

  try {
    const result = await runPlannerJsonCall(
      ai,
      primaryId,
      systemInstruction,
      prompt,
      PLAN_GENERATE_SCHEMA,
    );
    const parsed = JSON.parse(result.text || '{}');

    updateModelStatus(primaryId, 'supported', 'Hoạt động bình thường');
    recordQuotaAndLog({
      source: 'ai_planner',
      model: primaryId,
      fallbackUsed: false,
      ok: true,
      statusCode: 200,
      errorCategory: 'NONE',
      latencyMs: result.latencyMs,
      retriesAttempted: result.retriesAttempted,
      message: `AI Planner tạo kế hoạch "${parsed.title || 'mới'}" thành công.`,
    });

    res.json({plan: parsed, modelUsed: primaryId, fallbackUsed: false});
  } catch (primaryErr) {
    const classified =
      (primaryErr as {classified?: ClassifiedError}).classified ??
      classifyGeminiError(primaryErr);
    const retriesAttempted = (primaryErr as {retriesAttempted?: number}).retriesAttempted ?? 0;
    const latencyMs = (primaryErr as {latencyMs?: number}).latencyMs ?? 0;

    recordQuotaAndLog({
      source: 'ai_planner',
      model: primaryId,
      fallbackUsed: false,
      ok: false,
      statusCode: classified.statusCode,
      errorCategory: classified.category,
      latencyMs,
      retriesAttempted,
      message: `AI Planner (${primaryId}): ${classified.userMessage}`,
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
      res.status(classified.statusCode).json({error: classified.userMessage});
      return;
    }

    try {
      const fbResult = await runPlannerJsonCall(
        ai,
        fallbackId,
        systemInstruction,
        prompt,
        PLAN_GENERATE_SCHEMA,
      );
      const fbParsed = JSON.parse(fbResult.text || '{}');

      updateModelStatus(fallbackId, 'supported', 'Hoạt động bình thường (Fallback)');
      recordQuotaAndLog({
        source: 'ai_planner',
        model: fallbackId,
        fallbackUsed: true,
        ok: true,
        statusCode: 200,
        errorCategory: 'NONE',
        latencyMs: fbResult.latencyMs,
        retriesAttempted: fbResult.retriesAttempted,
        message: `AI Planner chuyển sang model dự phòng ${fallbackId} thành công.`,
      });

      res.json({plan: fbParsed, modelUsed: fallbackId, fallbackUsed: true});
    } catch (fbErr) {
      const fbClassified =
        (fbErr as {classified?: ClassifiedError}).classified ??
        classifyGeminiError(fbErr);
      recordQuotaAndLog({
        source: 'ai_planner',
        model: fallbackId,
        fallbackUsed: true,
        ok: false,
        statusCode: fbClassified.statusCode,
        errorCategory: fbClassified.category,
        latencyMs: (fbErr as {latencyMs?: number}).latencyMs ?? 0,
        retriesAttempted: (fbErr as {retriesAttempted?: number}).retriesAttempted ?? 0,
        message: `AI Planner fallback (${fallbackId}): ${fbClassified.userMessage}`,
      });
      res.status(fbClassified.statusCode).json({error: fbClassified.userMessage});
    }
  }
});

app.post('/api/ai-planner/review', async (req, res) => {
  const planTitle = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
  const startDate = typeof req.body?.startDate === 'string' ? req.body.startDate : '';
  const endDate = typeof req.body?.endDate === 'string' ? req.body.endDate : '';
  const tasks = Array.isArray(req.body?.tasks) ? req.body.tasks : [];

  if (!planTitle) {
    res.status(400).json({error: 'Thiếu thông tin kế hoạch để đánh giá tiến độ.'});
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY chưa được cấu hình trong Settings > Secrets.',
    });
    return;
  }

  const today = getTodayDateString();
  const tasksSummary =
    tasks.length > 0
      ? tasks
          .map(
            (t: {title?: string; status?: string; priority?: string; dueDate?: string}) =>
              `- ${t.title} [${t.status}, ưu tiên: ${t.priority}, hạn: ${t.dueDate || 'chưa đặt'}]`,
          )
          .join('\n')
      : '(Chưa có công việc nào)';

  const prompt = `Ngày hôm nay: ${today}
Kế hoạch: ${planTitle} (${startDate || '?'} → ${endDate || '?'})
Danh sách công việc:
${tasksSummary}`;

  const systemInstruction =
    'Bạn là Klishko Assistant. Hãy tóm tắt ngắn gọn tiến độ thực tế của kế hoạch (3-5 câu) và đưa ra 2-3 đề xuất điều chỉnh cụ thể để hoàn thành đúng hạn bằng tiếng Việt lịch thiệp, luôn gọi người dùng là "Ngài".';

  const primaryId = config.primaryModel;
  try {
    const result = await runPlannerJsonCall(ai, primaryId, systemInstruction, prompt);
    recordQuotaAndLog({
      source: 'ai_planner',
      model: primaryId,
      fallbackUsed: false,
      ok: true,
      statusCode: 200,
      errorCategory: 'NONE',
      latencyMs: result.latencyMs,
      retriesAttempted: result.retriesAttempted,
      message: `Đánh giá tiến độ kế hoạch "${planTitle}" thành công.`,
    });
    res.json({review: result.text, modelUsed: primaryId});
  } catch (err) {
    const classified =
      (err as {classified?: ClassifiedError}).classified ?? classifyGeminiError(err);
    recordQuotaAndLog({
      source: 'ai_planner',
      model: primaryId,
      fallbackUsed: false,
      ok: false,
      statusCode: classified.statusCode,
      errorCategory: classified.category,
      latencyMs: (err as {latencyMs?: number}).latencyMs ?? 0,
      retriesAttempted: (err as {retriesAttempted?: number}).retriesAttempted ?? 0,
      message: `Đánh giá tiến độ (${primaryId}): ${classified.userMessage}`,
    });
    res.status(classified.statusCode).json({error: classified.userMessage});
  }
});

// ---------------- Feedback Routes (Settings > About) ----------------

interface FeedbackRecord {
  id: string;
  category: 'feature' | 'bug' | 'ui' | 'other';
  subject: string;
  message: string;
  submittedAt: string;
}

const feedbackEntries: FeedbackRecord[] = [];

app.get('/api/feedback', (_req, res) => {
  res.json({entries: feedbackEntries});
});

app.post('/api/feedback', (req, res) => {
  const category = req.body?.category;
  const subject = typeof req.body?.subject === 'string' ? req.body.subject.trim() : '';
  const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';

  if (!['feature', 'bug', 'ui', 'other'].includes(category)) {
    res.status(400).json({error: 'Danh mục phản hồi không hợp lệ.'});
    return;
  }
  if (!subject || subject.length < 3 || subject.length > 140) {
    res.status(400).json({error: 'Tiêu đề phản hồi phải từ 3 đến 140 ký tự.'});
    return;
  }
  if (!message || message.length < 10 || message.length > 2000) {
    res.status(400).json({error: 'Nội dung phản hồi phải từ 10 đến 2000 ký tự.'});
    return;
  }

  const entry: FeedbackRecord = {
    id: `fb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    category,
    subject: sanitizeErrorText(subject),
    message: sanitizeErrorText(message),
    submittedAt: new Date().toISOString(),
  };

  feedbackEntries.unshift(entry);
  if (feedbackEntries.length > 30) {
    feedbackEntries.length = 30;
  }

  res.status(201).json({entry});
});

// ---------------- Google OAuth, NotebookLM & Notebook AI Routers ----------------
app.use(createAuthRouter());
app.use(createNotebookRouter());
app.use(createAiNotebookRouter());
app.use(createTtsRouter());
app.use(createChessRouter());

app.all('/api/*', (_req, res) => {
  res.status(404).json({error: 'API endpoint not found.'});
});

app.use(expressErrorHandler);

async function startServer() {
  const httpServer = http.createServer(app);
  attachChessSocketServer(httpServer, (origin) => {
    if (!origin) return true;
    try {
      const parsed = new URL(origin);
      if (configuredAppOrigin && parsed.origin === configuredAppOrigin) return true;
      if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') return true;
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  });
  const port = Number(process.env.PORT) || 3000;
  const host = process.env.HOST || '0.0.0.0';

  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const isHttpsOrigin = configuredAppOrigin?.startsWith('https://') ?? false;
    const vite = await createViteServer({
      server: disableHmr
        ? {middlewareMode: true, hmr: false, ws: false}
        : {
            middlewareMode: true,
            hmr: {
              server: httpServer,
              ...(isHttpsOrigin ? {protocol: 'wss', clientPort: 443} : {}),
            },
          },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    if (!hasProdBuild) {
      console.error(
        `[server] Production build missing at ${distIndexPath}. Run "npm run build" before starting in production.`,
      );
      app.get('*', (_req, res) => {
        res
          .status(503)
          .send('Application build is unavailable. Run "npm run build" before starting the server.');
      });
    } else {
      app.use(
        '/assets',
        express.static(path.join(distDir, 'assets'), {
          maxAge: '1y',
          immutable: true,
        }),
        (_req, res) => {
          res.status(404).send('Asset not found');
        },
      );
      app.use(
        '/src/assets',
        express.static(path.join(distDir, 'src/assets'), {
          maxAge: '1y',
          immutable: true,
        }),
        (_req, res) => {
          res.status(404).send('Asset not found');
        },
      );
      app.use(express.static(distDir, {index: false, maxAge: '1h'}));
      app.get('*', (_req, res) => {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(distIndexPath);
      });
    }
  }

  httpServer.listen(port, host, () => {
    console.log(
      `Server listening on http://${host}:${port} (mode=${isProd ? 'production' : 'development'})`,
    );
  });
}

startServer();

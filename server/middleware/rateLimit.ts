import {rateLimit} from 'express-rate-limit';

export const oauthRateLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Quá nhiều yêu cầu xác thực OAuth. Vui lòng thử lại sau ít phút.',
    code: 'RATE_LIMITED',
  },
});

export const notebookApiRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 90,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Tốc độ gọi API NotebookLM vượt ngưỡng tạm thời. Vui lòng chờ giây lát.',
    code: 'RATE_LIMITED',
  },
});

export const aiNotebookRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 35,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Bạn đang gửi yêu cầu Gemini AI quá nhanh. Vui lòng đợi một chút.',
    code: 'RATE_LIMITED',
  },
});

export const ttsRateLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: 'Tốc độ tạo giọng nói VieNeu-TTS vượt ngưỡng tạm thời. Vui lòng chờ giây lát.',
    code: 'RATE_LIMITED',
  },
});

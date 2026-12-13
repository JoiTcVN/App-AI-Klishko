import express, {type Request, type Response} from 'express';
import rateLimit from 'express-rate-limit';
import {requireFirebaseUser} from '../middleware/authUser.ts';
import {
  generateRavenChessResponse,
  type RavenChatMode,
  type RavenGameContext,
  type RavenPersonality,
} from '../services/gemini/ravenChessAiService.ts';
import {getPublicRoomSummary} from '../chess/roomManager.ts';

const VALID_PERSONALITIES: RavenPersonality[] = ['strategist', 'rival', 'mentor', 'raven'];
const VALID_MODES: RavenChatMode[] = ['chat', 'commentary', 'explain'];

export function createChessRouter(): express.Router {
  const router = express.Router();

  const ravenRateLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 24,
    standardHeaders: true,
    legacyHeaders: false,
    message: {error: 'Quá nhiều yêu cầu tới Raven AI trong phút qua. Vui lòng thử lại sau.'},
  });

  router.post(
    '/api/chess/raven-chat',
    requireFirebaseUser,
    ravenRateLimiter,
    async (req: Request, res: Response) => {
      const body = req.body as {
        mode?: unknown;
        personality?: unknown;
        message?: unknown;
        gameContext?: Partial<RavenGameContext>;
      };

      const mode: RavenChatMode =
        typeof body.mode === 'string' && VALID_MODES.includes(body.mode as RavenChatMode)
          ? (body.mode as RavenChatMode)
          : 'chat';

      const personality: RavenPersonality =
        typeof body.personality === 'string' &&
        VALID_PERSONALITIES.includes(body.personality as RavenPersonality)
          ? (body.personality as RavenPersonality)
          : 'strategist';

      const message =
        typeof body.message === 'string' ? body.message.trim().slice(0, 800) : '';

      if (mode === 'chat' && !message) {
        res.status(400).json({error: 'Vui lòng nhập nội dung câu hỏi cho Raven.'});
        return;
      }

      const rawCtx = body.gameContext;
      if (!rawCtx || typeof rawCtx.fen !== 'string' || !rawCtx.fen.trim()) {
        res.status(400).json({error: 'Thiếu dữ liệu FEN hợp lệ của ván cờ.'});
        return;
      }

      const gameContext: RavenGameContext = {
        fen: rawCtx.fen.trim().slice(0, 120),
        pgn: typeof rawCtx.pgn === 'string' ? rawCtx.pgn.slice(0, 8000) : undefined,
        historySan: Array.isArray(rawCtx.historySan)
          ? rawCtx.historySan
              .filter((m): m is string => typeof m === 'string')
              .slice(-120)
          : [],
        turn: rawCtx.turn === 'b' ? 'b' : 'w',
        playerColor:
          rawCtx.playerColor === 'w' || rawCtx.playerColor === 'b'
            ? rawCtx.playerColor
            : undefined,
        aiColor:
          rawCtx.aiColor === 'w' || rawCtx.aiColor === 'b' ? rawCtx.aiColor : undefined,
        aiElo: typeof rawCtx.aiElo === 'number' ? rawCtx.aiElo : undefined,
        mode: typeof rawCtx.mode === 'string' ? rawCtx.mode.slice(0, 40) : 'chess',
        status: typeof rawCtx.status === 'string' ? rawCtx.status.slice(0, 40) : 'active',
        lastMove:
          typeof rawCtx.lastMove === 'string' ? rawCtx.lastMove.slice(0, 32) : null,
        stockfishEvalCpWhite:
          typeof rawCtx.stockfishEvalCpWhite === 'number'
            ? rawCtx.stockfishEvalCpWhite
            : null,
        stockfishBestMove:
          typeof rawCtx.stockfishBestMove === 'string'
            ? rawCtx.stockfishBestMove.slice(0, 16)
            : null,
      };

      try {
        const result = await generateRavenChessResponse({
          mode,
          personality,
          message,
          gameContext,
        });
        res.json(result);
      } catch (err) {
        const status =
          typeof err === 'object' &&
          err !== null &&
          'statusCode' in err &&
          typeof (err as {statusCode?: unknown}).statusCode === 'number'
            ? (err as {statusCode: number}).statusCode
            : 500;
        const msg =
          err instanceof Error
            ? err.message
            : 'Không thể kết nối Raven AI lúc này.';
        res.status(status).json({error: msg});
      }
    },
  );

  router.get('/api/chess/rooms/:roomId', requireFirebaseUser, (req: Request, res: Response) => {
    const roomId = String(req.params.roomId || '').trim();
    if (!roomId || !/^[A-Za-z0-9_-]{6,32}$/.test(roomId)) {
      res.status(400).json({error: 'Mã phòng không hợp lệ.'});
      return;
    }
    const summary = getPublicRoomSummary(roomId);
    if (!summary) {
      res.status(404).json({error: 'Không tìm thấy phòng chơi hoặc phòng đã hết hạn.'});
      return;
    }
    res.json({room: summary});
  });

  return router;
}

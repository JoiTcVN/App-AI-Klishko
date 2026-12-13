import {Router} from 'express';
import {
  askNotesHandler,
  summarizeNotesHandler,
} from '../controllers/aiNotebookController.ts';
import {requireFirebaseUser} from '../middleware/authUser.ts';
import {requireAllowedOrigin} from '../middleware/originCsrf.ts';
import {aiNotebookRateLimiter} from '../middleware/rateLimit.ts';

export function createAiNotebookRouter(): Router {
  const router = Router();

  router.post(
    '/api/ai/summarize',
    aiNotebookRateLimiter,
    requireAllowedOrigin,
    requireFirebaseUser,
    summarizeNotesHandler,
  );

  router.post(
    '/api/ai/ask',
    aiNotebookRateLimiter,
    requireAllowedOrigin,
    requireFirebaseUser,
    askNotesHandler,
  );

  return router;
}

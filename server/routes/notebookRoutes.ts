import {Router} from 'express';
import {
  createNotebookHandler,
  createSourceFromNoteHandler,
  getNotebookHandler,
  getSourceStatusHandler,
  getSyncHistoryHandler,
  listNotebooksHandler,
  listSourcesHandler,
  renameNotebookHandler,
  syncNotebookHandler,
} from '../controllers/notebookController.ts';
import {requireFirebaseUser} from '../middleware/authUser.ts';
import {requireAllowedOrigin} from '../middleware/originCsrf.ts';
import {notebookApiRateLimiter} from '../middleware/rateLimit.ts';

export function createNotebookRouter(): Router {
  const router = Router();

  router.use('/api/notebooks', notebookApiRateLimiter, requireFirebaseUser);
  router.get('/api/notebooks', listNotebooksHandler);
  router.post('/api/notebooks', requireAllowedOrigin, createNotebookHandler);
  router.get('/api/notebooks/:id', getNotebookHandler);
  router.patch('/api/notebooks/:id', requireAllowedOrigin, renameNotebookHandler);
  router.get('/api/notebooks/:id/sources', listSourcesHandler);
  router.get('/api/notebooks/:id/sources/:sourceId', getSourceStatusHandler);
  router.post('/api/notebooks/:id/sources', requireAllowedOrigin, createSourceFromNoteHandler);
  router.post('/api/notebooks/:id/sync', requireAllowedOrigin, syncNotebookHandler);

  router.get('/api/sync/history', notebookApiRateLimiter, requireFirebaseUser, getSyncHistoryHandler);

  return router;
}

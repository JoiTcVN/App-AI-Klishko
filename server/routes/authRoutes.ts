import {Router} from 'express';
import {
  disconnectGoogleOAuth,
  getGoogleOAuthStatus,
  handleGoogleOAuthCallback,
  startGoogleOAuth,
} from '../controllers/authController.ts';
import {requireFirebaseUser} from '../middleware/authUser.ts';
import {requireAllowedOrigin} from '../middleware/originCsrf.ts';
import {oauthRateLimiter} from '../middleware/rateLimit.ts';

export function createAuthRouter(): Router {
  const router = Router();

  router.get('/auth/google', oauthRateLimiter, requireFirebaseUser, startGoogleOAuth);
  router.get(['/auth/google/callback', '/auth/google/callback/'], oauthRateLimiter, handleGoogleOAuthCallback);
  router.post(
    '/auth/google/disconnect',
    oauthRateLimiter,
    requireAllowedOrigin,
    requireFirebaseUser,
    disconnectGoogleOAuth,
  );
  router.get('/api/auth/status', requireFirebaseUser, getGoogleOAuthStatus);

  return router;
}

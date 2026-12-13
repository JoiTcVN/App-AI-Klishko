import type {NextFunction, Request, Response} from 'express';
import {getExpectedOrigin} from '../utils/env.ts';

export function isAllowedRequestOrigin(req: Request): boolean {
  const originHeader = req.headers.origin;
  if (!originHeader || typeof originHeader !== 'string') return false;

  try {
    const originUrl = new URL(originHeader);
    const expectedOrigin = getExpectedOrigin(req);
    if (originUrl.origin === expectedOrigin) return true;

    const requestHost = (req.get('x-forwarded-host') || req.get('host') || '')
      .split(',')[0]
      .trim();
    if (requestHost && originUrl.host === requestHost) return true;

    const isProd = process.env['NODE_ENV'] === 'production';
    if (!isProd && (originUrl.hostname === 'localhost' || originUrl.hostname === '127.0.0.1')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export function requireAllowedOrigin(req: Request, res: Response, next: NextFunction): void {
  if (!isAllowedRequestOrigin(req)) {
    res.status(403).json({
      error: 'Forbidden origin for cross-origin cookie-authenticated request.',
      code: 'CSRF_ORIGIN_FORBIDDEN',
    });
    return;
  }
  next();
}

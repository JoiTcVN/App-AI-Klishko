import type {NextFunction, Request, Response} from 'express';

export class HttpError extends Error {
  statusCode: number;
  code: string;
  details?: unknown;

  constructor(statusCode: number, message: string, code = 'HTTP_ERROR', details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

export function sanitizeSensitiveText(text: string): string {
  let safe = String(text ?? '');
  const sensitiveValues = [
    process.env['GEMINI_API_KEY'],
    process.env['GOOGLE_CLIENT_SECRET'],
    process.env['OAUTH_TOKEN_ENCRYPTION_KEY'],
  ];

  for (const val of sensitiveValues) {
    const trimmed = val?.trim();
    if (trimmed && trimmed.length >= 6) {
      safe = safe.split(trimmed).join('[REDACTED]');
    }
  }

  safe = safe
    .replace(/AIza[0-9A-Za-z_-]{10,}/g, '[REDACTED_KEY]')
    .replace(/GOCSPX-[0-9A-Za-z_-]{10,}/g, '[REDACTED_SECRET]')
    .replace(/ya29\.[0-9A-Za-z._-]{15,}/g, '[REDACTED_TOKEN]')
    .replace(/Bearer\s+[A-Za-z0-9._\-~+/]+=*/gi, 'Bearer [REDACTED]');

  return safe;
}

export function expressErrorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (res.headersSent) return;

  if (err instanceof HttpError) {
    res.status(err.statusCode).json({
      error: sanitizeSensitiveText(err.message),
      code: err.code,
      ...(err.details ? {details: err.details} : {}),
    });
    return;
  }

  const message = err instanceof Error ? err.message : 'Internal Server Error';
  res.status(500).json({
    error: sanitizeSensitiveText(message),
    code: 'INTERNAL_SERVER_ERROR',
  });
}

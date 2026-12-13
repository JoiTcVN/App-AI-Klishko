import type {Request} from 'express';

export function getEnv(name: string): string {
  return (process.env[name] ?? '').trim();
}

export function getAppUrl(req?: Request): string {
  const configured = getEnv('APP_URL');
  if (configured && configured !== 'MY_APP_URL') {
    return configured.replace(/\/+$/, '');
  }
  if (req) {
    const protoHeader = (req.get('x-forwarded-proto') || req.protocol || 'http').split(',')[0].trim();
    const hostHeader = (req.get('x-forwarded-host') || req.get('host') || 'localhost:3000')
      .split(',')[0]
      .trim();
    if (hostHeader) {
      return `${protoHeader}://${hostHeader}`.replace(/\/+$/, '');
    }
  }
  const port = Number(process.env['PORT']) || 3000;
  return `http://localhost:${port}`;
}

export function getExpectedOrigin(req?: Request): string {
  try {
    return new URL(getAppUrl(req)).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

export function getGoogleRedirectUri(req?: Request): string {
  return `${getAppUrl(req)}/auth/google/callback`;
}

export function getGoogleClientId(): string {
  return getEnv('GOOGLE_CLIENT_ID');
}

export function getGoogleClientSecret(): string {
  return getEnv('GOOGLE_CLIENT_SECRET');
}

export function getGoogleCloudProjectId(): string {
  return getEnv('GOOGLE_CLOUD_PROJECT_ID');
}

export function getGoogleOAuthConfigStatus(req?: Request): {
  configured: boolean;
  missingEnv: string[];
  callbackUrl: string;
} {
  const missingEnv: string[] = [];
  if (!getGoogleClientId()) missingEnv.push('GOOGLE_CLIENT_ID');
  if (!getGoogleClientSecret()) missingEnv.push('GOOGLE_CLIENT_SECRET');

  return {
    configured: missingEnv.length === 0,
    missingEnv,
    callbackUrl: getGoogleRedirectUri(req),
  };
}

export function isProdMode(hasProdBuild: boolean): boolean {
  return (
    process.env['NODE_ENV'] === 'production' ||
    (process.env['NODE_ENV'] !== 'development' && hasProdBuild)
  );
}

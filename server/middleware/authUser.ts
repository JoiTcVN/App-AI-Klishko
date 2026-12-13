import fs from 'node:fs';
import path from 'node:path';
import type {NextFunction, Request, Response} from 'express';
import {getApp, getApps, initializeApp, type App} from 'firebase-admin/app';
import {getAuth} from 'firebase-admin/auth';

export interface AuthenticatedUser {
  uid: string;
  email: string;
  emailVerified: boolean;
}

declare global {
  namespace Express {
    interface Request {
      authUser?: AuthenticatedUser;
    }
  }
}

interface FirebaseAppletConfig {
  projectId?: string;
}

let cachedFirebaseApp: App | null = null;

function getFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as FirebaseAppletConfig;
    const projectId = parsed.projectId?.trim();
    if (!projectId || projectId === 'remixed-project-id') {
      return null;
    }
    return projectId;
  } catch {
    return null;
  }
}

function getFirebaseAdminApp(): App {
  if (cachedFirebaseApp) return cachedFirebaseApp;
  if (getApps().length > 0) {
    cachedFirebaseApp = getApp();
    return cachedFirebaseApp;
  }
  const projectId = getFirebaseProjectId();
  cachedFirebaseApp = projectId ? initializeApp({projectId}) : initializeApp();
  return cachedFirebaseApp;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<AuthenticatedUser> {
  const app = getFirebaseAdminApp();
  const decoded = await getAuth(app).verifyIdToken(idToken);
  return {
    uid: decoded.uid,
    email: typeof decoded.email === 'string' ? decoded.email : '',
    emailVerified: decoded.email_verified === true,
  };
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || typeof authHeader !== 'string') return null;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() : null;
}

export async function requireFirebaseUser(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({
      error: 'Yêu cầu xác thực Firebase Auth (thiếu Authorization Bearer token).',
      code: 'AUTH_REQUIRED',
    });
    return;
  }

  try {
    const user = await verifyFirebaseIdToken(token);
    if (!user.emailVerified) {
      res.status(403).json({
        error: 'Tài khoản Google chưa xác minh email.',
        code: 'EMAIL_NOT_VERIFIED',
      });
      return;
    }
    req.authUser = user;
    next();
  } catch {
    res.status(401).json({
      error: 'Phiên đăng nhập Firebase không hợp lệ hoặc đã hết hạn. Vui lòng đăng nhập lại.',
      code: 'INVALID_FIREBASE_TOKEN',
    });
  }
}

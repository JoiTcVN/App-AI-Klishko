import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {decryptSecret, encryptSecret} from '../utils/crypto.ts';
import {getGoogleClientId, getGoogleClientSecret} from '../utils/env.ts';
import {HttpError, sanitizeSensitiveText} from '../utils/httpErrors.ts';

const GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token';
const GOOGLE_REVOKE_URL = 'https://oauth2.googleapis.com/revoke';

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_SESSIONS = 5000;

interface StoredEncryptedOAuthRecord {
  uid: string;
  email: string;
  encryptedRefreshToken?: string;
  encryptedAccessToken?: string;
  accessTokenExpiresAt: number;
  scope: string;
  connectedAt: string;
  updatedAt: string;
}

interface OAuthSessionEntry {
  uid: string;
  expiresAt: number;
}

const globalForTokenStore = globalThis as typeof globalThis & {
  __notebookOAuthRecords?: Map<string, StoredEncryptedOAuthRecord>;
  __notebookOAuthSessions?: Map<string, OAuthSessionEntry>;
  __notebookOAuthLoaded?: boolean;
};

const tokenRecords = (globalForTokenStore.__notebookOAuthRecords ??= new Map());
const oauthSessions = (globalForTokenStore.__notebookOAuthSessions ??= new Map());

function getStoreFilePath(): string {
  return path.resolve(process.cwd(), '.data', 'notebook-oauth-tokens.enc.json');
}

function loadRecordsFromDiskOnce(): void {
  if (globalForTokenStore.__notebookOAuthLoaded) return;
  globalForTokenStore.__notebookOAuthLoaded = true;

  try {
    const filePath = getStoreFilePath();
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw) as Record<string, StoredEncryptedOAuthRecord>;
    if (!parsed || typeof parsed !== 'object') return;
    for (const [uid, rec] of Object.entries(parsed)) {
      if (rec && typeof rec.uid === 'string' && rec.uid === uid) {
        tokenRecords.set(uid, rec);
      }
    }
  } catch {
    // Non-fatal: corrupted or unreadable encrypted store resets cleanly
  }
}

function persistRecordsToDisk(): void {
  try {
    const filePath = getStoreFilePath();
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, {recursive: true, mode: 0o700});
    }
    const obj: Record<string, StoredEncryptedOAuthRecord> = {};
    for (const [uid, rec] of tokenRecords.entries()) {
      obj[uid] = rec;
    }
    fs.writeFileSync(filePath, JSON.stringify(obj, null, 2), {mode: 0o600});
  } catch {
    // In-memory store continues to operate even if filesystem is read-only
  }
}

export function createOAuthSessionCookie(uid: string): string {
  const now = Date.now();
  for (const [sid, entry] of oauthSessions.entries()) {
    if (entry.expiresAt <= now) oauthSessions.delete(sid);
  }
  while (oauthSessions.size >= MAX_SESSIONS) {
    const oldest = oauthSessions.keys().next().value;
    if (!oldest) break;
    oauthSessions.delete(oldest);
  }
  const sessionId = crypto.randomBytes(32).toString('hex');
  oauthSessions.set(sessionId, {uid, expiresAt: now + SESSION_TTL_MS});
  return sessionId;
}

export function deleteOAuthSessionsForUid(uid: string, sessionId?: string): void {
  if (sessionId) oauthSessions.delete(sessionId);
  for (const [sid, entry] of oauthSessions.entries()) {
    if (entry.uid === uid) oauthSessions.delete(sid);
  }
}

export function saveUserGoogleOAuthTokens(input: {
  uid: string;
  email: string;
  accessToken: string;
  refreshToken?: string;
  expiresInSec: number;
  scope: string;
}): void {
  loadRecordsFromDiskOnce();
  const existing = tokenRecords.get(input.uid);
  const nowIso = new Date().toISOString();
  const expiresAt = Date.now() + Math.max(60, input.expiresInSec) * 1000;

  const encryptedRefreshToken = input.refreshToken
    ? encryptSecret(input.refreshToken)
    : existing?.encryptedRefreshToken;

  const next: StoredEncryptedOAuthRecord = {
    uid: input.uid,
    email: input.email || existing?.email || '',
    encryptedRefreshToken,
    encryptedAccessToken: encryptSecret(input.accessToken),
    accessTokenExpiresAt: expiresAt,
    scope: input.scope || existing?.scope || '',
    connectedAt: existing?.connectedAt || nowIso,
    updatedAt: nowIso,
  };

  tokenRecords.set(input.uid, next);
  persistRecordsToDisk();
}

export function getUserOAuthStatus(uid: string): {
  connected: boolean;
  email: string | null;
  expiresAt: string | null;
  hasRefreshToken: boolean;
  scope: string | null;
  connectedAt: string | null;
} {
  loadRecordsFromDiskOnce();
  const rec = tokenRecords.get(uid);
  if (!rec) {
    return {
      connected: false,
      email: null,
      expiresAt: null,
      hasRefreshToken: false,
      scope: null,
      connectedAt: null,
    };
  }

  // Verify token decryptability with current key
  let canUseAccess = false;
  let canUseRefresh = false;

  if (rec.encryptedAccessToken && rec.accessTokenExpiresAt > Date.now() + 30_000) {
    try {
      decryptSecret(rec.encryptedAccessToken);
      canUseAccess = true;
    } catch {
      canUseAccess = false;
    }
  }

  if (rec.encryptedRefreshToken) {
    try {
      decryptSecret(rec.encryptedRefreshToken);
      canUseRefresh = true;
    } catch {
      canUseRefresh = false;
    }
  }

  if (!canUseAccess && !canUseRefresh) {
    return {
      connected: false,
      email: null,
      expiresAt: null,
      hasRefreshToken: false,
      scope: null,
      connectedAt: null,
    };
  }

  return {
    connected: true,
    email: rec.email || null,
    expiresAt: new Date(rec.accessTokenExpiresAt).toISOString(),
    hasRefreshToken: canUseRefresh,
    scope: rec.scope || null,
    connectedAt: rec.connectedAt || null,
  };
}

export async function getValidGoogleAccessToken(uid: string): Promise<string> {
  loadRecordsFromDiskOnce();
  const rec = tokenRecords.get(uid);
  if (!rec) {
    throw new HttpError(
      401,
      'Tài khoản Google NotebookLM chưa được kết nối. Vui lòng kết nối OAuth 2.0 trước.',
      'NOTEBOOK_OAUTH_NOT_CONNECTED',
    );
  }

  if (rec.encryptedAccessToken && rec.accessTokenExpiresAt > Date.now() + 60_000) {
    try {
      return decryptSecret(rec.encryptedAccessToken);
    } catch {
      // Fall through to refresh token if access token cannot be decrypted
    }
  }

  if (!rec.encryptedRefreshToken) {
    tokenRecords.delete(uid);
    persistRecordsToDisk();
    throw new HttpError(
      401,
      'Phiên Google NotebookLM đã hết hạn và không có refresh token. Vui lòng kết nối lại.',
      'NOTEBOOK_OAUTH_EXPIRED',
    );
  }

  let refreshToken: string;
  try {
    refreshToken = decryptSecret(rec.encryptedRefreshToken);
  } catch {
    tokenRecords.delete(uid);
    persistRecordsToDisk();
    throw new HttpError(
      401,
      'Không thể giải mã khóa phiên OAuth sau khi khởi động lại. Vui lòng kết nối lại Google NotebookLM.',
      'NOTEBOOK_OAUTH_RECONNECT_REQUIRED',
    );
  }

  const clientId = getGoogleClientId();
  const clientSecret = getGoogleClientSecret();
  if (!clientId || !clientSecret) {
    throw new HttpError(
      500,
      'Thiếu GOOGLE_CLIENT_ID hoặc GOOGLE_CLIENT_SECRET trên máy chủ.',
      'OAUTH_NOT_CONFIGURED',
    );
  }

  const resp = await fetch(GOOGLE_TOKEN_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: new URLSearchParams({
      grant_type: 'refresh_token',
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as {
    access_token?: string;
    expires_in?: number;
    scope?: string;
    error?: string;
    error_description?: string;
  };

  if (!resp.ok || !data.access_token) {
    if (data.error === 'invalid_grant') {
      tokenRecords.delete(uid);
      persistRecordsToDisk();
      throw new HttpError(
        401,
        'Quyền truy cập Google NotebookLM đã bị thu hồi hoặc hết hạn. Vui lòng kết nối lại.',
        'NOTEBOOK_OAUTH_REVOKED',
      );
    }
    throw new HttpError(
      502,
      sanitizeSensitiveText(data.error_description || data.error || 'Làm mới access token thất bại.'),
      'NOTEBOOK_OAUTH_REFRESH_FAILED',
    );
  }

  saveUserGoogleOAuthTokens({
    uid,
    email: rec.email,
    accessToken: data.access_token,
    refreshToken,
    expiresInSec: Number(data.expires_in) || 3500,
    scope: data.scope || rec.scope,
  });

  return data.access_token;
}

export async function disconnectUserGoogleOAuth(uid: string): Promise<void> {
  loadRecordsFromDiskOnce();
  const rec = tokenRecords.get(uid);
  if (rec) {
    let tokenToRevoke: string | null = null;
    try {
      if (rec.encryptedRefreshToken) {
        tokenToRevoke = decryptSecret(rec.encryptedRefreshToken);
      } else if (rec.encryptedAccessToken) {
        tokenToRevoke = decryptSecret(rec.encryptedAccessToken);
      }
    } catch {
      tokenToRevoke = null;
    }

    tokenRecords.delete(uid);
    persistRecordsToDisk();

    if (tokenToRevoke) {
      try {
        await fetch(GOOGLE_REVOKE_URL, {
          method: 'POST',
          headers: {'Content-Type': 'application/x-www-form-urlencoded'},
          body: new URLSearchParams({token: tokenToRevoke}),
        });
      } catch {
        // Ignore network errors during remote revoke; local token is already deleted
      }
    }
  }
}

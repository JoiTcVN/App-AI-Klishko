import crypto from 'node:crypto';
import {sha256Hex, timingSafeEqualHex} from '../utils/crypto.ts';

const STATE_TTL_MS = 10 * 60 * 1000;
const MAX_PENDING_STATES = 1000;

interface PendingStateEntry {
  uid: string;
  nonceHash: string;
  expiresAt: number;
}

const globalForOAuthState = globalThis as typeof globalThis & {
  __notebookOAuthPendingStates?: Map<string, PendingStateEntry>;
};

const pendingStates = (globalForOAuthState.__notebookOAuthPendingStates ??= new Map());

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'notebook_oauth_session';

export function createOAuthState(uid: string): {state: string; nonce: string} {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const state = crypto.randomBytes(32).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  pendingStates.set(state, {
    uid,
    nonceHash: sha256Hex(nonce),
    expiresAt: now + STATE_TTL_MS,
  });

  return {state, nonce};
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined,
): {ok: true; uid: string} | {ok: false; reason: string} {
  if (!incomingState || !cookieNonce) {
    return {ok: false, reason: 'Thiếu tham số state hoặc cookie xác thực phiên OAuth.'};
  }

  const entry = pendingStates.get(incomingState);
  if (!entry) {
    return {ok: false, reason: 'Mã state OAuth không tồn tại hoặc đã được sử dụng.'};
  }

  // Single-use deletion
  pendingStates.delete(incomingState);

  if (entry.expiresAt <= Date.now()) {
    return {ok: false, reason: 'Phiên xác thực OAuth đã hết hạn (quá 10 phút). Vui lòng thử lại.'};
  }

  const actualHash = sha256Hex(cookieNonce);
  if (!timingSafeEqualHex(entry.nonceHash, actualHash)) {
    return {ok: false, reason: 'Cookie xác thực trình duyệt không khớp với yêu cầu OAuth.'};
  }

  return {ok: true, uid: entry.uid};
}

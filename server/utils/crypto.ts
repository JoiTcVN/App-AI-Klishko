import crypto from 'node:crypto';

const globalForCrypto = globalThis as typeof globalThis & {
  __ephemeralTokenKey?: Buffer;
};

function getTokenEncryptionKey(): Buffer {
  const raw = (process.env['OAUTH_TOKEN_ENCRYPTION_KEY'] ?? '').trim();
  if (raw) {
    // Support 64-char hex directly, otherwise derive a 32-byte key via SHA-256
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      return Buffer.from(raw, 'hex');
    }
    return crypto.createHash('sha256').update(raw, 'utf8').digest();
  }
  if (!globalForCrypto.__ephemeralTokenKey) {
    globalForCrypto.__ephemeralTokenKey = crypto.randomBytes(32);
  }
  return globalForCrypto.__ephemeralTokenKey;
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

export function encryptSecret(plaintext: string): string {
  const key = getTokenEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${authTag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function decryptSecret(payload: string): string {
  const parts = payload.split('.');
  if (parts.length !== 3) {
    throw new Error('Encrypted payload format is invalid');
  }
  const [ivB64, tagB64, dataB64] = parts;
  const key = getTokenEncryptionKey();
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const ciphertext = Buffer.from(dataB64, 'base64');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

export function computeNoteContentHash(input: {
  title: string;
  content: string;
  folder?: string;
  tags?: string[];
}): string {
  const normalizedTags = Array.isArray(input.tags)
    ? [...input.tags].map((t) => t.trim().toLowerCase()).sort()
    : [];
  const canonical = JSON.stringify({
    title: (input.title || '').trim(),
    content: (input.content || '').trim(),
    folder: input.folder || 'philosophy',
    tags: normalizedTags,
  });
  return sha256Hex(canonical);
}

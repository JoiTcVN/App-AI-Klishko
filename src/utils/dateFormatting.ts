import {DateFormatOption} from '../types/note';

export function formatDateWithPreference(
  dateInput: string | undefined,
  format: DateFormatOption = 'dd/MM/yyyy',
): string {
  if (!dateInput) return '';
  const trimmed = dateInput.trim();
  if (!trimmed) return '';

  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(trimmed);
  let year: string;
  let month: string;
  let day: string;

  if (isoMatch) {
    year = isoMatch[1];
    month = isoMatch[2];
    day = isoMatch[3];
  } else {
    const parsed = new Date(trimmed);
    if (Number.isNaN(parsed.getTime())) return trimmed;
    year = String(parsed.getFullYear());
    month = String(parsed.getMonth() + 1).padStart(2, '0');
    day = String(parsed.getDate()).padStart(2, '0');
  }

  if (format === 'yyyy-MM-dd') {
    return `${year}-${month}-${day}`;
  }
  if (format === 'MM/dd/yyyy') {
    return `${month}/${day}/${year}`;
  }
  return `${day}/${month}/${year}`;
}

export function generateSalt(): string {
  const bytes = new Uint8Array(16);
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    window.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function hashPasscode(pin: string, salt: string): Promise<string> {
  const payload = `${salt}:${pin}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const digest = await window.crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest), (b) =>
      b.toString(16).padStart(2, '0'),
    ).join('');
  }
  // Fallback deterministic hash only if WebCrypto subtle is unavailable
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < payload.length; i += 1) {
    const ch = payload.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return `${(h1 >>> 0).toString(16)}-${(h2 >>> 0).toString(16)}`;
}

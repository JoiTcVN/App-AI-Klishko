import {HttpError} from '../utils/httpErrors.ts';

const SAFE_RESOURCE_ID_RE = /^[a-zA-Z0-9_-]{1,160}$/;

export function assertValidResourceId(rawId: unknown, label = 'id'): string {
  const val = typeof rawId === 'string' ? rawId.trim() : '';
  if (!val || !SAFE_RESOURCE_ID_RE.test(val)) {
    throw new HttpError(400, `${label} không hợp lệ.`, 'INVALID_RESOURCE_ID');
  }
  return val;
}

export function assertNonEmptyString(
  raw: unknown,
  label: string,
  maxLen = 300,
): string {
  const val = typeof raw === 'string' ? raw.trim() : '';
  if (!val) {
    throw new HttpError(400, `${label} không được để trống.`, 'VALIDATION_ERROR');
  }
  if (val.length > maxLen) {
    throw new HttpError(
      400,
      `${label} vượt quá độ dài tối đa (${maxLen} ký tự).`,
      'VALIDATION_ERROR',
    );
  }
  return val;
}

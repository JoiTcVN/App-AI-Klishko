import {getGoogleCloudProjectId} from '../../utils/env.ts';
import {HttpError, sanitizeSensitiveText} from '../../utils/httpErrors.ts';

const NOTEBOOK_API_BASE = 'https://notebook.googleapis.com/v1';

export type NotebookSourceState = 'PROCESSING' | 'ACTIVE' | 'FAILED' | 'DELETING' | 'UNKNOWN';

export interface NormalizedNotebook {
  notebookId: string;
  name: string;
  displayName: string;
  createTime: string | null;
  updateTime: string | null;
}

export interface NormalizedNotebookSource {
  sourceId: string;
  notebookId: string;
  name: string;
  displayName: string;
  state: NotebookSourceState;
  createTime: string | null;
  originalUrl: string | null;
  errorMessage: string | null;
}

interface RawGoogleErrorBody {
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
  message?: string;
}

function extractIdFromResourceName(name: unknown, prefix: string): string {
  if (typeof name !== 'string' || !name.trim()) return '';
  const cleaned = name.trim().replace(/^\/+/, '');
  const parts = cleaned.split('/');
  const idx = parts.lastIndexOf(prefix);
  if (idx !== -1 && parts[idx + 1]) {
    return parts[idx + 1];
  }
  return parts[parts.length - 1] || '';
}

function normalizeNotebook(raw: Record<string, unknown>): NormalizedNotebook {
  const name = typeof raw['name'] === 'string' ? raw['name'] : '';
  const notebookId =
    (typeof raw['notebookId'] === 'string' && raw['notebookId']) ||
    extractIdFromResourceName(name, 'notebooks');
  const displayName =
    (typeof raw['displayName'] === 'string' && raw['displayName']) ||
    (typeof raw['title'] === 'string' && raw['title']) ||
    'Notebook chưa đặt tên';

  return {
    notebookId,
    name: name || `notebooks/${notebookId}`,
    displayName,
    createTime: typeof raw['createTime'] === 'string' ? raw['createTime'] : null,
    updateTime: typeof raw['updateTime'] === 'string' ? raw['updateTime'] : null,
  };
}

function normalizeSourceState(rawState: unknown): NotebookSourceState {
  const upper = typeof rawState === 'string' ? rawState.toUpperCase() : '';
  if (upper === 'PROCESSING' || upper === 'ACTIVE' || upper === 'FAILED' || upper === 'DELETING') {
    return upper;
  }
  return 'UNKNOWN';
}

function normalizeSource(
  raw: Record<string, unknown>,
  fallbackNotebookId = '',
): NormalizedNotebookSource {
  const name = typeof raw['name'] === 'string' ? raw['name'] : '';
  const sourceId =
    (typeof raw['sourceId'] === 'string' && raw['sourceId']) ||
    extractIdFromResourceName(name, 'sources');
  const notebookId = extractIdFromResourceName(name, 'notebooks') || fallbackNotebookId;
  const displayName =
    (typeof raw['displayName'] === 'string' && raw['displayName']) ||
    (typeof raw['title'] === 'string' && raw['title']) ||
    `Nguồn ${sourceId || 'mới'}`;

  const rawError = raw['error'];
  let errorMessage: string | null = null;
  if (rawError && typeof rawError === 'object') {
    const msg = (rawError as Record<string, unknown>)['message'];
    if (typeof msg === 'string' && msg.trim()) {
      errorMessage = sanitizeSensitiveText(msg.trim());
    }
  } else if (typeof rawError === 'string' && rawError.trim()) {
    errorMessage = sanitizeSensitiveText(rawError.trim());
  }

  return {
    sourceId,
    notebookId,
    name: name || `notebooks/${notebookId}/sources/${sourceId}`,
    displayName,
    state: normalizeSourceState(raw['state'] ?? raw['status']),
    createTime: typeof raw['createTime'] === 'string' ? raw['createTime'] : null,
    originalUrl:
      typeof raw['originalUrl'] === 'string'
        ? raw['originalUrl']
        : typeof raw['original_url'] === 'string'
          ? raw['original_url']
          : null,
    errorMessage,
  };
}

async function notebookFetch<T>(
  accessToken: string,
  path: string,
  init?: RequestInit,
): Promise<T> {
  const quotaProject = getGoogleCloudProjectId();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${accessToken}`,
    Accept: 'application/json',
    ...(init?.body ? {'Content-Type': 'application/json'} : {}),
    ...(quotaProject ? {'x-goog-user-project': quotaProject} : {}),
  };

  let resp: Response;
  try {
    resp = await fetch(`${NOTEBOOK_API_BASE}${path}`, {
      ...init,
      headers: {
        ...headers,
        ...((init?.headers as Record<string, string> | undefined) ?? {}),
      },
    });
  } catch (err) {
    throw new HttpError(
      502,
      sanitizeSensitiveText(
        `Không thể kết nối tới Google Notebook API: ${err instanceof Error ? err.message : String(err)}`,
      ),
      'NOTEBOOK_API_NETWORK_ERROR',
    );
  }

  const text = await resp.text();
  let parsed: unknown = {};
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = {message: text};
    }
  }

  if (!resp.ok) {
    const errBody = parsed as RawGoogleErrorBody;
    const rawMsg =
      errBody?.error?.message || errBody?.message || `Google Notebook API lỗi HTTP ${resp.status}`;
    const safeMsg = sanitizeSensitiveText(rawMsg);

    if (resp.status === 401) {
      throw new HttpError(
        401,
        `Phiên OAuth Google NotebookLM đã hết hạn hoặc bị thu hồi (${safeMsg}). Vui lòng kết nối lại.`,
        'NOTEBOOK_OAUTH_UNAUTHORIZED',
      );
    }
    if (resp.status === 403) {
      throw new HttpError(
        403,
        `Google Notebook API từ chối quyền truy cập (${safeMsg}). Kiểm tra scope https://www.googleapis.com/auth/notebook hoặc quyền dự án Google Cloud.`,
        'NOTEBOOK_API_FORBIDDEN',
      );
    }
    if (resp.status === 404) {
      throw new HttpError(404, `Không tìm thấy tài nguyên trên Google NotebookLM (${safeMsg}).`, 'NOTEBOOK_NOT_FOUND');
    }
    if (resp.status === 429) {
      throw new HttpError(
        429,
        `Google Notebook API đang giới hạn tần suất (${safeMsg}). Vui lòng thử lại sau.`,
        'NOTEBOOK_API_RATE_LIMIT',
      );
    }
    throw new HttpError(resp.status >= 400 ? resp.status : 500, safeMsg, 'NOTEBOOK_API_ERROR');
  }

  return parsed as T;
}

export async function listRemoteNotebooks(accessToken: string): Promise<NormalizedNotebook[]> {
  const results: NormalizedNotebook[] = [];
  let pageToken = '';
  let pages = 0;

  do {
    const qs = new URLSearchParams({pageSize: '50'});
    if (pageToken) qs.set('pageToken', pageToken);
    const data = await notebookFetch<{
      notebooks?: Array<Record<string, unknown>>;
      nextPageToken?: string;
    }>(accessToken, `/notebooks?${qs.toString()}`);

    if (Array.isArray(data.notebooks)) {
      results.push(...data.notebooks.map(normalizeNotebook));
    }
    pageToken = typeof data.nextPageToken === 'string' ? data.nextPageToken : '';
    pages += 1;
  } while (pageToken && pages < 10);

  return results;
}

export async function createRemoteNotebook(
  accessToken: string,
  displayName: string,
): Promise<NormalizedNotebook> {
  const data = await notebookFetch<Record<string, unknown>>(accessToken, '/notebooks', {
    method: 'POST',
    body: JSON.stringify({displayName}),
  });
  return normalizeNotebook(data);
}

export async function getRemoteNotebook(
  accessToken: string,
  notebookId: string,
): Promise<NormalizedNotebook> {
  const data = await notebookFetch<Record<string, unknown>>(
    accessToken,
    `/notebooks/${encodeURIComponent(notebookId)}`,
  );
  return normalizeNotebook(data);
}

export async function renameRemoteNotebook(
  accessToken: string,
  notebookId: string,
  displayName: string,
): Promise<NormalizedNotebook> {
  const data = await notebookFetch<Record<string, unknown>>(
    accessToken,
    `/notebooks/${encodeURIComponent(notebookId)}?updateMask=displayName`,
    {
      method: 'PATCH',
      body: JSON.stringify({displayName}),
    },
  );
  return normalizeNotebook(data);
}

export async function listRemoteSources(
  accessToken: string,
  notebookId: string,
): Promise<NormalizedNotebookSource[]> {
  const results: NormalizedNotebookSource[] = [];
  let pageToken = '';
  let pages = 0;

  do {
    const qs = new URLSearchParams({pageSize: '100'});
    if (pageToken) qs.set('pageToken', pageToken);
    const data = await notebookFetch<{
      sources?: Array<Record<string, unknown>>;
      nextPageToken?: string;
    }>(accessToken, `/notebooks/${encodeURIComponent(notebookId)}/sources?${qs.toString()}`);

    if (Array.isArray(data.sources)) {
      results.push(...data.sources.map((s) => normalizeSource(s, notebookId)));
    }
    pageToken = typeof data.nextPageToken === 'string' ? data.nextPageToken : '';
    pages += 1;
  } while (pageToken && pages < 10);

  return results;
}

export async function getRemoteSource(
  accessToken: string,
  notebookId: string,
  sourceId: string,
): Promise<NormalizedNotebookSource> {
  const data = await notebookFetch<Record<string, unknown>>(
    accessToken,
    `/notebooks/${encodeURIComponent(notebookId)}/sources/${encodeURIComponent(sourceId)}`,
  );
  return normalizeSource(data, notebookId);
}

export async function createRemoteTextSource(
  accessToken: string,
  notebookId: string,
  input: {
    displayName: string;
    content: string;
    mimeType?: 'text/markdown' | 'text/plain';
  },
): Promise<NormalizedNotebookSource> {
  const data = await notebookFetch<Record<string, unknown>>(
    accessToken,
    `/notebooks/${encodeURIComponent(notebookId)}/sources`,
    {
      method: 'POST',
      body: JSON.stringify({
        displayName: input.displayName.slice(0, 250),
        mimeType: input.mimeType ?? 'text/markdown',
        textContent: {
          content: input.content,
        },
      }),
    },
  );
  return normalizeSource(data, notebookId);
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function pollRemoteSourceUntilSettled(
  accessToken: string,
  notebookId: string,
  sourceId: string,
  maxAttempts = 8,
): Promise<NormalizedNotebookSource> {
  const delays = [700, 1000, 1400, 1800, 2200, 2500, 2800, 3000];
  let latest: NormalizedNotebookSource | null = null;

  for (let i = 0; i < maxAttempts; i += 1) {
    latest = await getRemoteSource(accessToken, notebookId, sourceId);
    if (latest.state === 'ACTIVE' || latest.state === 'FAILED' || latest.state === 'DELETING') {
      return latest;
    }
    if (i < maxAttempts - 1) {
      await sleep(delays[Math.min(i, delays.length - 1)]);
    }
  }

  return (
    latest ?? {
      sourceId,
      notebookId,
      name: `notebooks/${notebookId}/sources/${sourceId}`,
      displayName: sourceId,
      state: 'PROCESSING',
      createTime: null,
      originalUrl: null,
      errorMessage: null,
    }
  );
}

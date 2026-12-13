import {auth} from '../firebase';
import {
  AiCitedNote,
  Note,
  NotebookConnectionStatus,
  NotebookSourceState,
  NotebookSyncHistoryRecord,
} from '../types/note';

export interface RemoteNotebookDto {
  notebookId: string;
  name: string;
  displayName: string;
  createTime: string | null;
}

export interface RemoteNotebookSourceDto {
  sourceId: string;
  notebookId: string;
  name: string;
  displayName: string;
  state: NotebookSourceState;
  createTime: string | null;
  originalUrl: string | null;
  errorMessage: string | null;
}

export interface SyncedMappingDto {
  noteId?: string;
  sourceId: string;
  notebookId: string;
  displayName: string;
  state: NotebookSourceState;
  contentHash?: string;
  originalUrl: string | null;
  errorMessage: string | null;
  remoteMissing: boolean;
  remoteCreateTime: string | null;
  lastSyncedAt: string;
}

export interface SyncNotebookResponse {
  notebook: RemoteNotebookDto;
  remoteSources: RemoteNotebookSourceDto[];
  upsertedMappings: SyncedMappingDto[];
  missingMappingIds: string[];
  pushedCount: number;
  skippedCount: number;
  failedCount: number;
  newRemoteCount: number;
  historyEntries: Array<Omit<NotebookSyncHistoryRecord, 'createdAt' | 'updatedAt'> & {
    createdAt: string;
    updatedAt: string;
  }>;
}

export interface PushSingleNoteResponse {
  skippedUnchanged: boolean;
  contentHash: string;
  source: RemoteNotebookSourceDto;
  historyEntry: NotebookSyncHistoryRecord;
}

export interface SummarizeNotesResponse {
  summaryMarkdown: string;
  suggestedTitle: string;
  modelUsed: string;
  fallbackUsed: boolean;
  noteCountUsed: number;
  citedNotes: AiCitedNote[];
}

export interface AskNotesResponse {
  answerMarkdown: string;
  citations: AiCitedNote[];
  modelUsed: string;
  fallbackUsed: boolean;
  disclaimer: string;
}

export class NotebookApiClientError extends Error {
  status: number;
  code?: string;

  constructor(status: number, message: string, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function getFirebaseIdToken(): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new NotebookApiClientError(
      401,
      'Vui lòng đăng nhập tài khoản Google trước khi kết nối NotebookLM.',
      'AUTH_REQUIRED',
    );
  }
  return currentUser.getIdToken();
}

async function authorizedJsonFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const idToken = await getFirebaseIdToken();
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${idToken}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(path, {
    ...options,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let parsed: Record<string, unknown> = {};
  if (text) {
    try {
      parsed = JSON.parse(text) as Record<string, unknown>;
    } catch {
      parsed = {error: text};
    }
  }

  if (!res.ok) {
    const errMsg =
      typeof parsed['error'] === 'string' && parsed['error']
        ? parsed['error']
        : `Yêu cầu thất bại (${res.status})`;
    const code = typeof parsed['code'] === 'string' ? parsed['code'] : undefined;
    throw new NotebookApiClientError(res.status, errMsg, code);
  }

  return parsed as T;
}

export async function getNotebookAuthStatus(): Promise<NotebookConnectionStatus> {
  return authorizedJsonFetch<NotebookConnectionStatus>('/api/auth/status', {method: 'GET'});
}

export async function getGoogleOAuthUrl(): Promise<{authUrl: string; redirectUri: string}> {
  return authorizedJsonFetch<{authUrl: string; redirectUri: string}>(
    '/auth/google?format=json',
    {method: 'GET'},
  );
}

export async function disconnectGoogleOAuth(): Promise<{connected: boolean}> {
  return authorizedJsonFetch<{connected: boolean}>('/auth/google/disconnect', {
    method: 'POST',
  });
}

export async function fetchRemoteNotebooks(): Promise<{notebooks: RemoteNotebookDto[]}> {
  return authorizedJsonFetch<{notebooks: RemoteNotebookDto[]}>('/api/notebooks', {
    method: 'GET',
  });
}

export async function createRemoteNotebook(
  displayName: string,
): Promise<{notebook: RemoteNotebookDto}> {
  return authorizedJsonFetch<{notebook: RemoteNotebookDto}>('/api/notebooks', {
    method: 'POST',
    body: JSON.stringify({displayName}),
  });
}

export async function getRemoteNotebook(
  notebookId: string,
): Promise<{notebook: RemoteNotebookDto}> {
  return authorizedJsonFetch<{notebook: RemoteNotebookDto}>(
    `/api/notebooks/${encodeURIComponent(notebookId)}`,
    {method: 'GET'},
  );
}

export async function renameRemoteNotebook(
  notebookId: string,
  displayName: string,
): Promise<{notebook: RemoteNotebookDto}> {
  return authorizedJsonFetch<{notebook: RemoteNotebookDto}>(
    `/api/notebooks/${encodeURIComponent(notebookId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({displayName}),
    },
  );
}

export async function fetchRemoteSources(
  notebookId: string,
): Promise<{sources: RemoteNotebookSourceDto[]}> {
  return authorizedJsonFetch<{sources: RemoteNotebookSourceDto[]}>(
    `/api/notebooks/${encodeURIComponent(notebookId)}/sources`,
    {method: 'GET'},
  );
}

export async function getRemoteSourceStatus(
  notebookId: string,
  sourceId: string,
): Promise<{source: RemoteNotebookSourceDto}> {
  return authorizedJsonFetch<{source: RemoteNotebookSourceDto}>(
    `/api/notebooks/${encodeURIComponent(notebookId)}/sources/${encodeURIComponent(sourceId)}`,
    {method: 'GET'},
  );
}

export async function pushNoteToNotebook(input: {
  notebookId: string;
  note: Pick<Note, 'id' | 'title' | 'content' | 'folder' | 'tags' | 'updatedAt'>;
  previousContentHash?: string;
  isVersionedEdit?: boolean;
}): Promise<PushSingleNoteResponse> {
  return authorizedJsonFetch<PushSingleNoteResponse>(
    `/api/notebooks/${encodeURIComponent(input.notebookId)}/sources`,
    {
      method: 'POST',
      body: JSON.stringify({
        note: input.note,
        previousContentHash: input.previousContentHash,
        isVersionedEdit: input.isVersionedEdit,
      }),
    },
  );
}

export async function syncNotebookWithApp(input: {
  notebookId: string;
  direction: 'app_to_notebook' | 'notebook_to_app' | 'bidirectional';
  notes: Array<Pick<Note, 'id' | 'title' | 'content' | 'folder' | 'tags' | 'updatedAt'>>;
  existingMappings: Array<{
    id: string;
    noteId?: string;
    sourceId: string;
    contentHash?: string;
    displayName?: string;
  }>;
}): Promise<SyncNotebookResponse> {
  return authorizedJsonFetch<SyncNotebookResponse>(
    `/api/notebooks/${encodeURIComponent(input.notebookId)}/sync`,
    {
      method: 'POST',
      body: JSON.stringify({
        direction: input.direction,
        notes: input.notes,
        existingMappings: input.existingMappings,
      }),
    },
  );
}

export async function summarizeNotesAi(input: {
  notes: Array<Pick<Note, 'id' | 'title' | 'content' | 'folder' | 'tags' | 'pinned' | 'updatedAt'>>;
  notebookName?: string;
  topic?: string;
  style?: 'concise' | 'balanced' | 'detailed';
  language?: 'vi' | 'en' | 'bilingual';
}): Promise<SummarizeNotesResponse> {
  return authorizedJsonFetch<SummarizeNotesResponse>('/api/ai/summarize', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function askNotesAi(input: {
  question: string;
  history?: Array<{role: 'user' | 'assistant'; content: string}>;
  notes: Array<Pick<Note, 'id' | 'title' | 'content' | 'folder' | 'tags' | 'pinned' | 'updatedAt'>>;
  notebookName?: string;
  folderFilter?: string;
  tagFilter?: string;
  language?: 'vi' | 'en' | 'bilingual';
}): Promise<AskNotesResponse> {
  return authorizedJsonFetch<AskNotesResponse>('/api/ai/ask', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

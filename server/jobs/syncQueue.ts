import {
  createRemoteTextSource,
  getRemoteNotebook,
  listRemoteSources,
  type NormalizedNotebook,
  type NormalizedNotebookSource,
  pollRemoteSourceUntilSettled,
} from '../services/notebook/notebookApiClient.ts';
import {computeNoteContentHash} from '../utils/crypto.ts';
import {HttpError, sanitizeSensitiveText} from '../utils/httpErrors.ts';
import {noteToMarkdown} from '../utils/markdown.ts';

export interface SyncHistoryItem {
  id: string;
  uid: string;
  notebookId: string;
  noteId?: string;
  sourceId?: string;
  direction: 'app_to_notebook' | 'notebook_to_app' | 'bidirectional';
  action: string;
  status: 'queued' | 'processing' | 'success' | 'failed';
  message: string;
  retryable: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SyncInputNote {
  id: string;
  title: string;
  content: string;
  folder?: string;
  tags?: string[];
  updatedAt?: string;
}

export interface ExistingSourceMappingInput {
  id: string;
  noteId?: string;
  sourceId: string;
  contentHash?: string;
  displayName?: string;
}

export interface SyncedSourceMappingResult {
  noteId?: string;
  sourceId: string;
  notebookId: string;
  displayName: string;
  state: NormalizedNotebookSource['state'];
  contentHash?: string;
  originalUrl: string | null;
  errorMessage: string | null;
  remoteMissing: boolean;
  remoteCreateTime: string | null;
  lastSyncedAt: string;
}

const MAX_HISTORY_PER_USER = 100;

const globalForSync = globalThis as typeof globalThis & {
  __notebookActiveSyncKeys?: Set<string>;
  __notebookSyncHistoryByUid?: Map<string, SyncHistoryItem[]>;
};

const activeSyncKeys = (globalForSync.__notebookActiveSyncKeys ??= new Set());
const syncHistoryByUid = (globalForSync.__notebookSyncHistoryByUid ??= new Map());

export function recordSyncHistory(item: Omit<SyncHistoryItem, 'id' | 'createdAt' | 'updatedAt'>): SyncHistoryItem {
  const now = new Date().toISOString();
  const full: SyncHistoryItem = {
    ...item,
    id: `sync-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: now,
    updatedAt: now,
  };
  const existing = syncHistoryByUid.get(item.uid) ?? [];
  existing.unshift(full);
  if (existing.length > MAX_HISTORY_PER_USER) {
    existing.length = MAX_HISTORY_PER_USER;
  }
  syncHistoryByUid.set(item.uid, existing);
  return full;
}

export function getUserSyncHistory(uid: string): SyncHistoryItem[] {
  return syncHistoryByUid.get(uid) ?? [];
}

export function isSyncInFlight(uid: string, notebookId: string): boolean {
  return activeSyncKeys.has(`${uid}:${notebookId}`);
}

export async function pushSingleNoteToNotebook(input: {
  uid: string;
  accessToken: string;
  notebookId: string;
  note: SyncInputNote;
  previousContentHash?: string;
  isVersionedEdit?: boolean;
}): Promise<{
  skippedUnchanged: boolean;
  contentHash: string;
  source: NormalizedNotebookSource;
  historyEntry: SyncHistoryItem;
}> {
  const lockKey = `${input.uid}:${input.notebookId}:note:${input.note.id}`;
  if (activeSyncKeys.has(lockKey)) {
    throw new HttpError(
      409,
      'Ghi chú này đang được đồng bộ tới NotebookLM. Vui lòng đợi hoàn tất.',
      'SYNC_ALREADY_IN_PROGRESS',
    );
  }

  activeSyncKeys.add(lockKey);
  try {
    const contentHash = computeNoteContentHash(input.note);
    if (input.previousContentHash && input.previousContentHash === contentHash) {
      const dummySource: NormalizedNotebookSource = {
        sourceId: '',
        notebookId: input.notebookId,
        name: '',
        displayName: input.note.title || 'Ghi chú không tiêu đề',
        state: 'ACTIVE',
        createTime: null,
        originalUrl: null,
        errorMessage: null,
      };
      const entry = recordSyncHistory({
        uid: input.uid,
        notebookId: input.notebookId,
        noteId: input.note.id,
        direction: 'app_to_notebook',
        action: 'skip_unchanged_note',
        status: 'success',
        message: `Ghi chú "${input.note.title || input.note.id}" không thay đổi nội dung nên bỏ qua đồng bộ trùng lặp.`,
        retryable: false,
      });
      return {skippedUnchanged: true, contentHash, source: dummySource, historyEntry: entry};
    }

    const versionTag = input.isVersionedEdit
      ? `bản cập nhật ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`
      : undefined;
    const {displayName, markdown} = noteToMarkdown(input.note, versionTag);

    const created = await createRemoteTextSource(input.accessToken, input.notebookId, {
      displayName,
      content: markdown,
      mimeType: 'text/markdown',
    });

    let settled = created;
    if (created.sourceId && created.state === 'PROCESSING') {
      settled = await pollRemoteSourceUntilSettled(
        input.accessToken,
        input.notebookId,
        created.sourceId,
        6,
      );
    }

    const failed = settled.state === 'FAILED';
    const historyEntry = recordSyncHistory({
      uid: input.uid,
      notebookId: input.notebookId,
      noteId: input.note.id,
      sourceId: settled.sourceId || undefined,
      direction: 'app_to_notebook',
      action: input.isVersionedEdit ? 'push_note_version' : 'push_note',
      status: failed ? 'failed' : 'success',
      message: failed
        ? `Đồng bộ ghi chú "${displayName}" thất bại: ${settled.errorMessage || 'FAILED'}`
        : `Đã gửi ghi chú "${displayName}" lên NotebookLM (${settled.state}).`,
      retryable: failed,
    });

    return {
      skippedUnchanged: false,
      contentHash,
      source: settled,
      historyEntry,
    };
  } catch (err) {
    const safeMsg = sanitizeSensitiveText(
      err instanceof Error ? err.message : 'Đồng bộ ghi chú lên NotebookLM thất bại.',
    );
    recordSyncHistory({
      uid: input.uid,
      notebookId: input.notebookId,
      noteId: input.note.id,
      direction: 'app_to_notebook',
      action: 'push_note',
      status: 'failed',
      message: safeMsg,
      retryable: true,
    });
    throw err;
  } finally {
    activeSyncKeys.delete(lockKey);
  }
}

export async function runBidirectionalNotebookSync(input: {
  uid: string;
  accessToken: string;
  notebookId: string;
  notesToPush: SyncInputNote[];
  existingMappings: ExistingSourceMappingInput[];
  direction: 'app_to_notebook' | 'notebook_to_app' | 'bidirectional';
}): Promise<{
  notebook: NormalizedNotebook;
  remoteSources: NormalizedNotebookSource[];
  upsertedMappings: SyncedSourceMappingResult[];
  missingMappingIds: string[];
  pushedCount: number;
  skippedCount: number;
  failedCount: number;
  newRemoteCount: number;
  historyEntries: SyncHistoryItem[];
}> {
  const lockKey = `${input.uid}:${input.notebookId}`;
  if (activeSyncKeys.has(lockKey)) {
    throw new HttpError(
      409,
      'Notebook này đang có tác vụ đồng bộ đang chạy. Vui lòng đợi hoàn tất.',
      'SYNC_ALREADY_IN_PROGRESS',
    );
  }

  activeSyncKeys.add(lockKey);
  const nowIso = new Date().toISOString();
  const historyEntries: SyncHistoryItem[] = [];
  const upsertedMappings: SyncedSourceMappingResult[] = [];
  let pushedCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  try {
    const notebook = await getRemoteNotebook(input.accessToken, input.notebookId);
    const existingByNoteId = new Map<string, ExistingSourceMappingInput>();
    const existingBySourceId = new Map<string, ExistingSourceMappingInput>();

    for (const m of input.existingMappings) {
      if (m.noteId) existingByNoteId.set(m.noteId, m);
      if (m.sourceId) existingBySourceId.set(m.sourceId, m);
    }

    // 1. App -> NotebookLM
    if (input.direction === 'app_to_notebook' || input.direction === 'bidirectional') {
      for (const note of input.notesToPush.slice(0, 30)) {
        const contentHash = computeNoteContentHash(note);
        const existingMap = existingByNoteId.get(note.id);

        if (existingMap && existingMap.contentHash === contentHash) {
          skippedCount += 1;
          continue;
        }

        const isEdit = Boolean(existingMap);
        const versionTag = isEdit
          ? `cập nhật ${new Date().toISOString().slice(0, 16).replace('T', ' ')}`
          : undefined;
        const {displayName, markdown} = noteToMarkdown(note, versionTag);

        try {
          const created = await createRemoteTextSource(input.accessToken, input.notebookId, {
            displayName,
            content: markdown,
            mimeType: 'text/markdown',
          });
          let settled = created;
          if (created.sourceId && created.state === 'PROCESSING') {
            settled = await pollRemoteSourceUntilSettled(
              input.accessToken,
              input.notebookId,
              created.sourceId,
              5,
            );
          }

          if (settled.state === 'FAILED') {
            failedCount += 1;
          } else {
            pushedCount += 1;
          }

          upsertedMappings.push({
            noteId: note.id,
            sourceId: settled.sourceId,
            notebookId: input.notebookId,
            displayName: settled.displayName,
            state: settled.state,
            contentHash,
            originalUrl: settled.originalUrl,
            errorMessage: settled.errorMessage,
            remoteMissing: false,
            remoteCreateTime: settled.createTime,
            lastSyncedAt: nowIso,
          });

          historyEntries.push(
            recordSyncHistory({
              uid: input.uid,
              notebookId: input.notebookId,
              noteId: note.id,
              sourceId: settled.sourceId || undefined,
              direction: 'app_to_notebook',
              action: isEdit ? 'sync_note_version' : 'sync_note',
              status: settled.state === 'FAILED' ? 'failed' : 'success',
              message:
                settled.state === 'FAILED'
                  ? `Ghi chú "${displayName}" lỗi xử lý trên NotebookLM: ${settled.errorMessage || 'FAILED'}`
                  : `Đã đồng bộ "${displayName}" (${settled.state}).`,
              retryable: settled.state === 'FAILED',
            }),
          );
        } catch (err) {
          failedCount += 1;
          const msg = sanitizeSensitiveText(
            err instanceof Error ? err.message : 'Lỗi gửi ghi chú lên NotebookLM.',
          );
          historyEntries.push(
            recordSyncHistory({
              uid: input.uid,
              notebookId: input.notebookId,
              noteId: note.id,
              direction: 'app_to_notebook',
              action: 'sync_note',
              status: 'failed',
              message: `Ghi chú "${note.title || note.id}": ${msg}`,
              retryable: true,
            }),
          );
        }
      }
    }

    // 2. NotebookLM -> App metadata sync (never overwrites local notes)
    const remoteSources = await listRemoteSources(input.accessToken, input.notebookId);
    const remoteSourceIdSet = new Set(remoteSources.map((s) => s.sourceId));
    let newRemoteCount = 0;

    for (const remote of remoteSources) {
      const matchedExisting = existingBySourceId.get(remote.sourceId);
      const alreadyAddedInPush = upsertedMappings.some((m) => m.sourceId === remote.sourceId);
      if (!matchedExisting && !alreadyAddedInPush) {
        newRemoteCount += 1;
      }
      if (!alreadyAddedInPush) {
        upsertedMappings.push({
          ...(matchedExisting?.noteId ? {noteId: matchedExisting.noteId} : {}),
          sourceId: remote.sourceId,
          notebookId: input.notebookId,
          displayName: remote.displayName,
          state: remote.state,
          ...(matchedExisting?.contentHash ? {contentHash: matchedExisting.contentHash} : {}),
          originalUrl: remote.originalUrl,
          errorMessage: remote.errorMessage,
          remoteMissing: false,
          remoteCreateTime: remote.createTime,
          lastSyncedAt: nowIso,
        });
      }
    }

    const missingMappingIds: string[] = [];
    for (const m of input.existingMappings) {
      const wasJustPushed = upsertedMappings.some((u) => u.sourceId === m.sourceId);
      if (!wasJustPushed && m.sourceId && !remoteSourceIdSet.has(m.sourceId)) {
        missingMappingIds.push(m.id);
      }
    }

    historyEntries.push(
      recordSyncHistory({
        uid: input.uid,
        notebookId: input.notebookId,
        direction: input.direction,
        action: 'sync_notebook',
        status: failedCount > 0 && pushedCount === 0 && remoteSources.length === 0 ? 'failed' : 'success',
        message: `Đồng bộ "${notebook.displayName}": đẩy ${pushedCount} ghi chú mới/sửa (bỏ qua ${skippedCount} không đổi, lỗi ${failedCount}); phát hiện ${remoteSources.length} nguồn trên NotebookLM (${newRemoteCount} nguồn mới, ${missingMappingIds.length} nguồn không còn trên remote).`,
        retryable: failedCount > 0,
      }),
    );

    return {
      notebook,
      remoteSources,
      upsertedMappings,
      missingMappingIds,
      pushedCount,
      skippedCount,
      failedCount,
      newRemoteCount,
      historyEntries,
    };
  } finally {
    activeSyncKeys.delete(lockKey);
  }
}

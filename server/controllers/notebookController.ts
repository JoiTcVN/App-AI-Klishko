import type {NextFunction, Request, Response} from 'express';
import {getValidGoogleAccessToken} from '../auth/tokenStore.ts';
import {
  getUserSyncHistory,
  pushSingleNoteToNotebook,
  recordSyncHistory,
  runBidirectionalNotebookSync,
  type ExistingSourceMappingInput,
  type SyncInputNote,
} from '../jobs/syncQueue.ts';
import {assertNonEmptyString, assertValidResourceId} from '../middleware/validate.ts';
import {
  createRemoteNotebook,
  getRemoteNotebook,
  getRemoteSource,
  listRemoteNotebooks,
  listRemoteSources,
  renameRemoteNotebook,
} from '../services/notebook/notebookApiClient.ts';
import {HttpError} from '../utils/httpErrors.ts';

export async function listNotebooksHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const uid = req.authUser!.uid;
    const accessToken = await getValidGoogleAccessToken(uid);
    const notebooks = await listRemoteNotebooks(accessToken);
    res.json({notebooks});
  } catch (err) {
    next(err);
  }
}

export async function createNotebookHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const uid = req.authUser!.uid;
    const displayName = assertNonEmptyString(req.body?.displayName, 'Tên Notebook', 250);
    const accessToken = await getValidGoogleAccessToken(uid);
    const notebook = await createRemoteNotebook(accessToken, displayName);

    recordSyncHistory({
      uid,
      notebookId: notebook.notebookId,
      direction: 'app_to_notebook',
      action: 'create_notebook',
      status: 'success',
      message: `Đã tạo Notebook mới "${notebook.displayName}".`,
      retryable: false,
    });

    res.status(201).json({notebook});
  } catch (err) {
    next(err);
  }
}

export async function getNotebookHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const uid = req.authUser!.uid;
    const notebookId = assertValidResourceId(req.params['id'], 'notebookId');
    const accessToken = await getValidGoogleAccessToken(uid);
    const notebook = await getRemoteNotebook(accessToken, notebookId);
    res.json({notebook});
  } catch (err) {
    next(err);
  }
}

export async function renameNotebookHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const uid = req.authUser!.uid;
    const notebookId = assertValidResourceId(req.params['id'], 'notebookId');
    const displayName = assertNonEmptyString(req.body?.displayName, 'Tên Notebook mới', 250);
    const accessToken = await getValidGoogleAccessToken(uid);
    const notebook = await renameRemoteNotebook(accessToken, notebookId, displayName);

    recordSyncHistory({
      uid,
      notebookId,
      direction: 'app_to_notebook',
      action: 'rename_notebook',
      status: 'success',
      message: `Đã đổi tên Notebook thành "${notebook.displayName}".`,
      retryable: false,
    });

    res.json({notebook});
  } catch (err) {
    next(err);
  }
}

export async function listSourcesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const uid = req.authUser!.uid;
    const notebookId = assertValidResourceId(req.params['id'], 'notebookId');
    const accessToken = await getValidGoogleAccessToken(uid);
    const sources = await listRemoteSources(accessToken, notebookId);
    res.json({sources});
  } catch (err) {
    next(err);
  }
}

export async function getSourceStatusHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const uid = req.authUser!.uid;
    const notebookId = assertValidResourceId(req.params['id'], 'notebookId');
    const sourceId = assertValidResourceId(req.params['sourceId'], 'sourceId');
    const accessToken = await getValidGoogleAccessToken(uid);
    const source = await getRemoteSource(accessToken, notebookId, sourceId);
    res.json({source});
  } catch (err) {
    next(err);
  }
}

export async function createSourceFromNoteHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const uid = req.authUser!.uid;
    const notebookId = assertValidResourceId(req.params['id'], 'notebookId');
    const rawNote = req.body?.note as Record<string, unknown> | undefined;

    const noteId =
      typeof rawNote?.['id'] === 'string' && rawNote['id'].trim()
        ? rawNote['id'].trim().slice(0, 128)
        : `note-${Date.now()}`;
    const title = typeof rawNote?.['title'] === 'string' ? rawNote['title'] : String(req.body?.title ?? '');
    const content =
      typeof rawNote?.['content'] === 'string' ? rawNote['content'] : String(req.body?.content ?? '');

    if (!title.trim() && !content.trim()) {
      throw new HttpError(400, 'Ghi chú cần có tiêu đề hoặc nội dung để đồng bộ.', 'EMPTY_NOTE');
    }

    const note: SyncInputNote = {
      id: noteId,
      title,
      content,
      folder: typeof rawNote?.['folder'] === 'string' ? rawNote['folder'] : undefined,
      tags: Array.isArray(rawNote?.['tags'])
        ? rawNote['tags'].filter((t): t is string => typeof t === 'string').slice(0, 20)
        : undefined,
      updatedAt: typeof rawNote?.['updatedAt'] === 'string' ? rawNote['updatedAt'] : undefined,
    };

    const previousContentHash =
      typeof req.body?.previousContentHash === 'string'
        ? req.body.previousContentHash.trim()
        : undefined;
    const isVersionedEdit = Boolean(req.body?.isVersionedEdit);

    const accessToken = await getValidGoogleAccessToken(uid);
    const result = await pushSingleNoteToNotebook({
      uid,
      accessToken,
      notebookId,
      note,
      previousContentHash,
      isVersionedEdit,
    });

    res.status(result.skippedUnchanged ? 200 : 201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function syncNotebookHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const uid = req.authUser!.uid;
    const notebookId = assertValidResourceId(req.params['id'], 'notebookId');

    const rawDirection = req.body?.direction;
    const direction =
      rawDirection === 'app_to_notebook' ||
      rawDirection === 'notebook_to_app' ||
      rawDirection === 'bidirectional'
        ? rawDirection
        : 'bidirectional';

    const rawNotes: unknown[] = Array.isArray(req.body?.notes) ? req.body.notes : [];
    const notesToPush: SyncInputNote[] = rawNotes
      .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object'))
      .slice(0, 30)
      .map((n) => ({
        id: String(n['id'] ?? '').slice(0, 128),
        title: String(n['title'] ?? ''),
        content: String(n['content'] ?? ''),
        folder: typeof n['folder'] === 'string' ? n['folder'] : undefined,
        tags: Array.isArray(n['tags'])
          ? n['tags'].filter((t): t is string => typeof t === 'string').slice(0, 20)
          : undefined,
        updatedAt: typeof n['updatedAt'] === 'string' ? n['updatedAt'] : undefined,
      }))
      .filter((n) => Boolean(n.id) && Boolean(n.title.trim() || n.content.trim()));

    const rawMappings: unknown[] = Array.isArray(req.body?.existingMappings)
      ? req.body.existingMappings
      : [];
    const existingMappings: ExistingSourceMappingInput[] = rawMappings
      .filter((m): m is Record<string, unknown> => Boolean(m && typeof m === 'object'))
      .map((m) => ({
        id: String(m['id'] ?? ''),
        sourceId: String(m['sourceId'] ?? ''),
        ...(typeof m['noteId'] === 'string' && m['noteId'] ? {noteId: m['noteId']} : {}),
        ...(typeof m['contentHash'] === 'string' && m['contentHash']
          ? {contentHash: m['contentHash']}
          : {}),
        ...(typeof m['displayName'] === 'string' ? {displayName: m['displayName']} : {}),
      }))
      .filter((m) => Boolean(m.id || m.sourceId));

    const accessToken = await getValidGoogleAccessToken(uid);
    const syncResult = await runBidirectionalNotebookSync({
      uid,
      accessToken,
      notebookId,
      notesToPush,
      existingMappings,
      direction,
    });

    res.json(syncResult);
  } catch (err) {
    next(err);
  }
}

export function getSyncHistoryHandler(req: Request, res: Response): void {
  const uid = req.authUser!.uid;
  res.json({history: getUserSyncHistory(uid)});
}

import type {NextFunction, Request, Response} from 'express';
import {
  askUserNotes,
  summarizeUserNotes,
  type NotebookAiNoteInput,
} from '../services/gemini/notebookAiService.ts';
import {HttpError} from '../utils/httpErrors.ts';

function parseIncomingNotes(raw: unknown): NotebookAiNoteInput[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      id: typeof item['id'] === 'string' ? item['id'] : '',
      title: typeof item['title'] === 'string' ? item['title'] : '',
      content: typeof item['content'] === 'string' ? item['content'] : '',
      folder: typeof item['folder'] === 'string' ? item['folder'] : undefined,
      tags: Array.isArray(item['tags'])
        ? item['tags'].filter((t): t is string => typeof t === 'string')
        : [],
      pinned: Boolean(item['pinned']),
      updatedAt: typeof item['updatedAt'] === 'string' ? item['updatedAt'] : undefined,
    }));
}

export async function summarizeNotesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const notes = parseIncomingNotes(req.body?.notes);
    const style =
      req.body?.style === 'concise' ||
      req.body?.style === 'balanced' ||
      req.body?.style === 'detailed'
        ? req.body.style
        : 'balanced';
    const language =
      req.body?.language === 'vi' ||
      req.body?.language === 'en' ||
      req.body?.language === 'bilingual'
        ? req.body.language
        : 'vi';

    const result = await summarizeUserNotes({
      notes,
      notebookName:
        typeof req.body?.notebookName === 'string' ? req.body.notebookName.trim() : undefined,
      topic: typeof req.body?.topic === 'string' ? req.body.topic.trim() : undefined,
      style,
      language,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function askNotesHandler(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const question = typeof req.body?.question === 'string' ? req.body.question.trim() : '';
    if (!question) {
      throw new HttpError(400, 'Vui lòng nhập câu hỏi.', 'EMPTY_QUESTION');
    }

    const notes = parseIncomingNotes(req.body?.notes);
    const history = Array.isArray(req.body?.history)
      ? req.body.history
          .filter(
            (h: unknown): h is {role: 'user' | 'assistant'; content: string} =>
              Boolean(
                h &&
                  typeof h === 'object' &&
                  ((h as Record<string, unknown>)['role'] === 'user' ||
                    (h as Record<string, unknown>)['role'] === 'assistant') &&
                  typeof (h as Record<string, unknown>)['content'] === 'string',
              ),
          )
          .slice(-12)
      : [];

    const language =
      req.body?.language === 'vi' ||
      req.body?.language === 'en' ||
      req.body?.language === 'bilingual'
        ? req.body.language
        : 'vi';

    const result = await askUserNotes({
      question,
      history,
      notes,
      notebookName:
        typeof req.body?.notebookName === 'string' ? req.body.notebookName.trim() : undefined,
      folderFilter:
        typeof req.body?.folderFilter === 'string' ? req.body.folderFilter.trim() : undefined,
      tagFilter:
        typeof req.body?.tagFilter === 'string' ? req.body.tagFilter.trim() : undefined,
      language,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
}

import {HttpError} from '../../utils/httpErrors.ts';
import {
  generateWithPrimaryAndFallback,
  type GeminiContentsInput,
} from './geminiRuntime.ts';

export interface NotebookAiNoteInput {
  id: string;
  title: string;
  content: string;
  folder?: string;
  tags?: string[];
  pinned?: boolean;
  updatedAt?: string;
}

export interface CitedNoteRef {
  noteId: string;
  title: string;
  folder?: string;
  excerpt: string;
}

export interface SummarizeNotesResult {
  summaryMarkdown: string;
  suggestedTitle: string;
  modelUsed: string;
  fallbackUsed: boolean;
  noteCountUsed: number;
  citedNotes: CitedNoteRef[];
}

export interface AskNotesResult {
  answerMarkdown: string;
  citations: CitedNoteRef[];
  modelUsed: string;
  fallbackUsed: boolean;
  disclaimer: string;
}

function sanitizeNotes(rawNotes: NotebookAiNoteInput[]): NotebookAiNoteInput[] {
  return rawNotes
    .filter((n) => n && typeof n.id === 'string' && (n.title?.trim() || n.content?.trim()))
    .slice(0, 35)
    .map((n) => ({
      id: n.id.trim().slice(0, 128),
      title: (n.title || 'Ghi chú không tiêu đề').trim().slice(0, 260),
      content: (n.content || '').trim().slice(0, 4500),
      folder: typeof n.folder === 'string' ? n.folder.trim().slice(0, 64) : undefined,
      tags: Array.isArray(n.tags)
        ? n.tags.filter((t): t is string => typeof t === 'string').slice(0, 12)
        : [],
      pinned: Boolean(n.pinned),
      updatedAt: typeof n.updatedAt === 'string' ? n.updatedAt : undefined,
    }));
}

function buildExcerpt(content: string): string {
  const clean = content.replace(/\s+/g, ' ').trim();
  if (!clean) return '(Ghi chú trống)';
  return clean.length > 140 ? `${clean.slice(0, 140)}...` : clean;
}

export async function summarizeUserNotes(input: {
  notes: NotebookAiNoteInput[];
  notebookName?: string;
  topic?: string;
  style?: 'concise' | 'balanced' | 'detailed';
  language?: 'vi' | 'en' | 'bilingual';
}): Promise<SummarizeNotesResult> {
  const scoped = sanitizeNotes(input.notes);
  if (scoped.length === 0) {
    throw new HttpError(
      400,
      'Cần ít nhất 1 ghi chú có nội dung để thực hiện tóm tắt.',
      'NO_NOTES_TO_SUMMARIZE',
    );
  }

  const styleGuide =
    input.style === 'concise'
      ? 'Trình bày cô đọng trong 150–250 từ, tập trung vào điểm mấu chốt và việc cần làm.'
      : input.style === 'detailed'
        ? 'Phân tích sâu, cấu trúc rõ ràng từng chủ đề, mối liên hệ giữa các ghi chú và đề xuất hành động cụ thể.'
        : 'Cân bằng giữa tổng quan súc tích và các gạch đầu dòng cụ thể, dễ đọc.';

  const langGuide =
    input.language === 'en'
      ? 'Write the entire summary in natural English.'
      : input.language === 'bilingual'
        ? 'Viết song ngữ Việt - Anh súc tích, rõ ràng.'
        : 'Viết hoàn toàn bằng tiếng Việt tự nhiên, mạch lạc.';

  const notesBlock = scoped
    .map((n, index) => {
      const tagsText = n.tags && n.tags.length > 0 ? ` | Tags: ${n.tags.join(', ')}` : '';
      return `### [${index + 1}] ${n.title} (ID: ${n.id})
Thư mục: ${n.folder || 'chung'}${tagsText}
Nội dung:
${n.content}`;
    })
    .join('\n\n---\n\n');

  const systemInstruction = `Bạn là Klishko Assistant — trợ lý tổng hợp tri thức lịch thiệp và tận tâm trong ứng dụng Personal Notes tích hợp Google NotebookLM.
${langGuide}
${styleGuide}
QUY TẮC BẮT BUỘC:
1. Luôn xưng hô một cách trân trọng với người dùng là "Ngài" (khi viết tiếng Việt) hoặc "Sir" (khi viết tiếng Anh).
2. Chỉ tổng hợp dựa trên các ghi chú được cung cấp, KHÔNG bịa đặt thông tin không có trong nguồn.
3. Trả về Markdown sạch gồm:
   - Tiêu đề H1 ngắn gọn phản ánh chủ đề chính.
   - Phần "## Tổng quan" (2–4 câu).
   - Phần "## Các luận điểm & kiến thức chính" (gạch đầu dòng có trích dẫn tên ghi chú nguồn).
   - Phần "## Hành động & Gợi ý tiếp theo" (nếu có dữ liệu liên quan).
4. Nếu có nhiều ghi chú, ghi rõ mối liên kết hoặc điểm lặp lại giữa chúng.`;

  const promptParts = [
    input.notebookName ? `Notebook đích: ${input.notebookName}` : '',
    input.topic ? `Chủ đề trọng tâm yêu cầu: ${input.topic}` : '',
    `Số lượng ghi chú nguồn: ${scoped.length}`,
    '',
    notesBlock,
  ].filter(Boolean);

  try {
    const result = await generateWithPrimaryAndFallback({
      source: 'notebook_ai',
      contents: promptParts.join('\n'),
      systemInstruction,
      actionLabel: 'Tóm tắt ghi chú NotebookLM',
    });

    const firstHeadingMatch = result.text.match(/^#\s+(.+)$/m);
    const suggestedTitle = firstHeadingMatch
      ? firstHeadingMatch[1].trim().slice(0, 140)
      : input.topic?.trim()
        ? `Tóm tắt: ${input.topic.trim()}`
        : scoped.length === 1
          ? `Tóm tắt: ${scoped[0].title}`
          : `Tổng hợp ${scoped.length} ghi chú`;

    return {
      summaryMarkdown: result.text,
      suggestedTitle,
      modelUsed: result.modelUsed,
      fallbackUsed: result.fallbackUsed,
      noteCountUsed: scoped.length,
      citedNotes: scoped.slice(0, 12).map((n) => ({
        noteId: n.id,
        title: n.title,
        folder: n.folder,
        excerpt: buildExcerpt(n.content),
      })),
    };
  } catch (err) {
    const status =
      typeof (err as {statusCode?: unknown}).statusCode === 'number'
        ? Number((err as {statusCode: number}).statusCode)
        : 500;
    const msg = err instanceof Error ? err.message : 'Không thể tóm tắt ghi chú với Gemini.';
    throw new HttpError(status, msg, 'GEMINI_SUMMARIZE_ERROR');
  }
}

function rankNotesForQuestion(
  notes: NotebookAiNoteInput[],
  question: string,
): NotebookAiNoteInput[] {
  const tokens = question
    .toLowerCase()
    .split(/[^a-z0-9\u00c0-\u024f\u1e00-\u1eff]+/i)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);

  if (tokens.length === 0) {
    return notes.slice(0, 20);
  }

  const scored = notes.map((note) => {
    const titleLower = note.title.toLowerCase();
    const contentLower = note.content.toLowerCase();
    const tagsLower = (note.tags ?? []).join(' ').toLowerCase();

    let score = note.pinned ? 1.5 : 0;
    for (const token of tokens) {
      if (titleLower.includes(token)) score += 4;
      if (tagsLower.includes(token)) score += 3;
      if (contentLower.includes(token)) score += 1.5;
    }
    return {note, score};
  });

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 20).map((s) => s.note);
}

export async function askUserNotes(input: {
  question: string;
  history?: Array<{role: 'user' | 'assistant'; content: string}>;
  notes: NotebookAiNoteInput[];
  notebookName?: string;
  folderFilter?: string;
  tagFilter?: string;
  language?: 'vi' | 'en' | 'bilingual';
}): Promise<AskNotesResult> {
  const question = input.question.trim();
  if (!question) {
    throw new HttpError(400, 'Vui lòng nhập câu hỏi để hỏi đáp trên ghi chú.', 'EMPTY_QUESTION');
  }

  let filtered = sanitizeNotes(input.notes);
  if (input.folderFilter && input.folderFilter !== 'all') {
    filtered = filtered.filter((n) => n.folder === input.folderFilter);
  }
  if (input.tagFilter && input.tagFilter !== 'all') {
    const targetTag = input.tagFilter.toLowerCase();
    filtered = filtered.filter((n) =>
      (n.tags ?? []).some((t) => t.toLowerCase() === targetTag),
    );
  }

  if (filtered.length === 0) {
    return {
      answerMarkdown:
        'Hiện không có ghi chú nào khớp với phạm vi/bộ lọc đã chọn để trả lời câu hỏi này. Hãy bỏ bớt bộ lọc hoặc tạo thêm ghi chú.',
      citations: [],
      modelUsed: 'none',
      fallbackUsed: false,
      disclaimer:
        'Trả lời được tạo bởi Gemini API dựa trên ghi chú trong ứng dụng (không truy vấn trực tiếp AI nội bộ của NotebookLM).',
    };
  }

  const rankedNotes = rankNotesForQuestion(filtered, question);
  const notesBlock = rankedNotes
    .map(
      (n) =>
        `[ID: ${n.id}] Tiêu đề: "${n.title}" | Thư mục: ${n.folder || 'chung'} | Tags: ${
          n.tags?.join(', ') || 'không'
        }\nNội dung:\n${n.content}`,
    )
    .join('\n\n---\n\n');

  const langGuide =
    input.language === 'en'
      ? 'Answer in clear, natural English.'
      : input.language === 'bilingual'
        ? 'Trả lời song ngữ Việt - Anh tự nhiên khi phù hợp.'
        : 'Trả lời hoàn toàn bằng tiếng Việt tự nhiên, rõ ràng và súc tích.';

  const systemInstruction = `Bạn là Klishko Assistant — Trợ lý Hỏi & Đáp lịch thiệp và tận tâm dựa trên kho ghi chú cá nhân (RAG over Personal Notes) trong ứng dụng tích hợp Google NotebookLM.
${langGuide}
${input.notebookName ? `Ngữ cảnh Notebook đang chọn: "${input.notebookName}".` : ''}

NGUYÊN TẮC TRẢ LỜI BẮT BUỘC:
1. Luôn xưng hô trân trọng với người dùng là "Ngài" khi trả lời tiếng Việt (ví dụ: "Dạ thưa Ngài,") hoặc "Sir" khi trả lời tiếng Anh (ví dụ: "Yes, Sir,").
2. CHỈ trả lời dựa trên nội dung các ghi chú được cung cấp dưới đây.
3. Mọi thông tin trích dẫn phải nêu rõ tiêu đề ghi chú nguồn theo dạng [Tên ghi chú | ID:<id>].
4. Nếu các ghi chú hiện có KHÔNG chứa đủ thông tin để trả lời câu hỏi, hãy kính cẩn trình bày rõ "Dạ thưa Ngài, trong các ghi chú hiện tại chưa có thông tin về..." và gợi ý phần nào còn thiếu — tuyệt đối KHÔNG bịa đặt kiến thức ngoài ghi chú.
5. Định dạng câu trả lời bằng Markdown dễ đọc.

KHO GHI CHÚ ĐƯỢC PHÉP TRUY CẬP (${rankedNotes.length} ghi chú liên quan nhất):
${notesBlock}`;

  const recentHistory = Array.isArray(input.history) ? input.history.slice(-10) : [];
  const contents: GeminiContentsInput = [
    ...recentHistory
      .filter((h) => h && typeof h.content === 'string' && h.content.trim())
      .map((h) => ({
        role: h.role === 'user' ? ('user' as const) : ('model' as const),
        parts: [{text: h.content.slice(0, 3500)}],
      })),
    {
      role: 'user' as const,
      parts: [{text: question}],
    },
  ];

  try {
    const result = await generateWithPrimaryAndFallback({
      source: 'notebook_ai',
      contents,
      systemInstruction,
      actionLabel: 'Hỏi AI theo ghi chú NotebookLM',
    });

    const answerLower = result.text.toLowerCase();
    const matchedCitations = rankedNotes.filter(
      (n) =>
        result.text.includes(n.id) ||
        (n.title.length >= 4 && answerLower.includes(n.title.toLowerCase())),
    );
    const finalCitations = (matchedCitations.length > 0 ? matchedCitations : rankedNotes.slice(0, 3))
      .slice(0, 6)
      .map((n) => ({
        noteId: n.id,
        title: n.title,
        folder: n.folder,
        excerpt: buildExcerpt(n.content),
      }));

    return {
      answerMarkdown: result.text,
      citations: finalCitations,
      modelUsed: result.modelUsed,
      fallbackUsed: result.fallbackUsed,
      disclaimer:
        'Trả lời được tạo bởi Gemini API dựa trên dữ liệu ghi chú trong ứng dụng (API chính thức của Google NotebookLM hiện chưa cung cấp endpoint Q&A nội bộ).',
    };
  } catch (err) {
    const status =
      typeof (err as {statusCode?: unknown}).statusCode === 'number'
        ? Number((err as {statusCode: number}).statusCode)
        : 500;
    const msg = err instanceof Error ? err.message : 'Không thể hỏi đáp với Gemini.';
    throw new HttpError(status, msg, 'GEMINI_ASK_ERROR');
  }
}

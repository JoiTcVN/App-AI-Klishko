import {useEffect, useRef, useState} from 'react';
import {
  Archive,
  ArchiveRestore,
  CalendarRange,
  Check,
  Loader2,
  Pause,
  Pin,
  Play,
  Plus,
  RotateCcw,
  Settings,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import {useSpeechSynthesis} from '../hooks/useSpeechSynthesis';
import {AssistAction, Note, NoteFolder} from '../types/note';
import {GreekMeanderDivider} from './GreekOrnament';

type SpeechController = ReturnType<typeof useSpeechSynthesis>;

interface NoteEditorModalProps {
  note: Note | null;
  onClose: () => void;
  onSave: (updated: Note) => void;
  onMoveToTrash: (id: string) => void;
  onRestoreFromTrash: (id: string) => void;
  onDeleteForever: (id: string) => void;
  onConvertToPlan?: (note: Note) => void;
  tts?: SpeechController;
  onOpenVoiceSettings?: () => void;
}

const FOLDER_OPTIONS: Array<{value: NoteFolder; label: string}> = [
  {value: 'philosophy', label: 'Triết học & Suy ngẫm'},
  {value: 'journal', label: 'Nhật ký cá nhân'},
  {value: 'reading', label: 'Đọc sách & Trích dẫn'},
  {value: 'ideas', label: 'Ý tưởng sáng tạo'},
];

export function NoteEditorModal({
  note,
  onClose,
  onSave,
  onMoveToTrash,
  onRestoreFromTrash,
  onDeleteForever,
  onConvertToPlan,
  tts,
  onOpenVoiceSettings,
}: NoteEditorModalProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [folder, setFolder] = useState<NoteFolder>('philosophy');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [pinned, setPinned] = useState(false);
  const [archived, setArchived] = useState(false);
  const [selectedSnippet, setSelectedSnippet] = useState('');

  const contentTextareaRef = useRef<HTMLTextAreaElement>(null);

  const [aiLoading, setAiLoading] = useState<AssistAction | null>(null);
  const [aiOutput, setAiOutput] = useState<string | null>(null);
  const [aiModelInfo, setAiModelInfo] = useState<{
    modelUsed?: string;
    fallbackUsed?: boolean;
  } | null>(null);
  const [aiActionUsed, setAiActionUsed] = useState<AssistAction | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  useEffect(() => {
    if (!note) return;
    setTitle(note.title);
    setContent(note.content);
    setFolder(note.folder);
    setTags(note.tags);
    setPinned(note.pinned);
    setArchived(note.archived);
    setTagInput('');
    setSelectedSnippet('');
    setAiOutput(null);
    setAiError(null);
    setAiActionUsed(null);
  }, [note]);

  useEffect(() => {
    if (!note) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCommitAndClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  });

  if (!note) return null;

  const buildUpdatedNote = (overrides?: Partial<Note>): Note => ({
    ...note,
    title,
    content,
    folder,
    tags,
    pinned,
    archived,
    updatedAt: new Date().toISOString(),
    ...overrides,
  });

  const handleCommitAndClose = () => {
    onSave(buildUpdatedNote());
    onClose();
  };

  const handleAddTag = () => {
    const cleaned = tagInput.trim().replace(/^#/, '').toLowerCase();
    if (!cleaned || tags.includes(cleaned)) {
      setTagInput('');
      return;
    }
    const nextTags = [...tags, cleaned];
    setTags(nextTags);
    setTagInput('');
    onSave(buildUpdatedNote({tags: nextTags}));
  };

  const handleRemoveTag = (target: string) => {
    const nextTags = tags.filter((t) => t !== target);
    setTags(nextTags);
    onSave(buildUpdatedNote({tags: nextTags}));
  };

  const handleGeminiAssist = async (action: AssistAction) => {
    setAiLoading(action);
    setAiError(null);
    setAiOutput(null);
    setAiModelInfo(null);
    setAiActionUsed(action);

    try {
      const res = await fetch('/api/gemini/assist', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({action, title, content}),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'Không thể xử lý yêu cầu Gemini.');
      } else {
        setAiOutput(data.result);
        setAiModelInfo({
          modelUsed: data.modelUsed,
          fallbackUsed: data.fallbackUsed,
        });
      }
    } catch {
      setAiError('Không thể kết nối máy chủ để gọi trợ lý Gemini.');
    } finally {
      setAiLoading(null);
    }
  };

  const applyAiResult = () => {
    if (!aiOutput || !aiActionUsed) return;

    if (aiActionUsed === 'refine') {
      setContent(aiOutput);
      onSave(buildUpdatedNote({content: aiOutput}));
    } else if (aiActionUsed === 'tags') {
      const parsedTags = aiOutput
        .split(',')
        .map((t) => t.trim().replace(/^#/, '').toLowerCase())
        .filter((t) => t.length > 0);
      const merged = Array.from(new Set([...tags, ...parsedTags])).slice(0, 8);
      setTags(merged);
      onSave(buildUpdatedNote({tags: merged}));
    } else {
      const appended = `${content.trim()}\n\n---\n${aiOutput}`.trim();
      setContent(appended);
      onSave(buildUpdatedNote({content: appended}));
    }

    setAiOutput(null);
    setAiActionUsed(null);
  };

  const wordCount = content.trim() ? content.trim().split(/\s+/).length : 0;
  const noteSpeechId = `note-${note.id}`;
  const isReadingThisNote =
    Boolean(tts) &&
    (tts?.activeMessageId === noteSpeechId ||
      tts?.activeMessageId === `${noteSpeechId}-selection`) &&
    tts?.status !== 'idle';

  const syncTextareaSelection = () => {
    const el = contentTextareaRef.current;
    if (!el) return;
    const start = el.selectionStart ?? 0;
    const end = el.selectionEnd ?? 0;
    if (end > start) {
      setSelectedSnippet(el.value.slice(start, end).trim());
    } else {
      setSelectedSnippet('');
    }
  };

  const handleReadEntireNote = () => {
    if (!tts) return;
    const fullText = [title.trim(), content.trim()].filter(Boolean).join('. ');
    if (!fullText) return;
    if (tts.prefs.muted) {
      tts.toggleMute();
    }
    tts.speak(noteSpeechId, fullText);
  };

  const handleReadSelectedSnippet = () => {
    if (!tts || !selectedSnippet) return;
    if (tts.prefs.muted) {
      tts.toggleMute();
    }
    tts.speak(`${noteSpeechId}-selection`, selectedSnippet);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-stone-950/50 backdrop-blur-sm"
      onClick={handleCommitAndClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Chỉnh sửa ghi chú"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border shadow-2xl transition-all
          border-stone-900/12 bg-[#FCFBF7]/92 backdrop-blur-2xl text-stone-900
          dark:border-amber-200/20 dark:bg-[#13120F]/94 dark:text-[#F4F1EA]"
      >
        {/* Top Editor Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-stone-900/10 dark:border-amber-200/10">
          <div className="flex items-center gap-2.5">
            <select
              value={folder}
              onChange={(e) => {
                const next = e.target.value as NoteFolder;
                setFolder(next);
                onSave(buildUpdatedNote({folder: next}));
              }}
              aria-label="Chọn thư mục"
              className="rounded-xl border border-stone-900/10 bg-white/75 px-3 py-1.5 text-[12.5px] font-medium text-stone-800 focus:outline-none focus:ring-2 focus:ring-amber-600/30 dark:border-amber-200/15 dark:bg-white/[0.06] dark:text-amber-200"
            >
              {FOLDER_OPTIONS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  className="bg-white text-stone-900 dark:bg-[#171511] dark:text-[#F4F1EA]"
                >
                  {opt.label}
                </option>
              ))}
            </select>

            <span className="font-mono text-[11.5px] tabular-nums text-stone-400 dark:text-[#8E8675]">
              {wordCount} từ
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {tts && (title.trim() || content.trim()) && (
              isReadingThisNote ? (
                <div className="flex items-center gap-1 rounded-xl border border-amber-500/35 bg-amber-500/12 px-2 py-1">
                  {tts.status === 'loading' ? (
                    <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-amber-900 dark:text-amber-200 px-1">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      <span className="hidden sm:inline">Đang tạo giọng...</span>
                    </span>
                  ) : tts.status === 'speaking' ? (
                    <button
                      type="button"
                      onClick={tts.pause}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold text-amber-900 hover:bg-amber-500/20 dark:text-amber-200 cursor-pointer"
                    >
                      <Pause className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Tạm dừng</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={tts.resume}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold text-amber-950 hover:bg-amber-500/20 dark:text-amber-200 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Tiếp tục</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={tts.stop}
                    aria-label="Dừng đọc ghi chú"
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-semibold text-rose-700 hover:bg-rose-500/15 dark:text-rose-300 cursor-pointer"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span className="hidden sm:inline">Dừng</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={handleReadEntireNote}
                  title="Đọc toàn bộ văn bản ghi chú thành tiếng"
                  className="flex h-9 items-center gap-1.5 rounded-xl border border-amber-600/25 bg-amber-500/10 px-3 text-[12.5px] font-semibold text-amber-900 hover:bg-amber-500/20 dark:border-amber-300/25 dark:bg-amber-400/10 dark:text-amber-200 cursor-pointer"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Đọc ghi chú</span>
                </button>
              )
            )}

            {!note.trashed && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    const next = !pinned;
                    setPinned(next);
                    onSave(buildUpdatedNote({pinned: next}));
                  }}
                  aria-label={pinned ? 'Bỏ ghim' : 'Ghim ghi chú'}
                  className={`flex h-9 items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-medium transition-colors cursor-pointer ${
                    pinned
                      ? 'bg-amber-500/15 text-amber-800 dark:bg-amber-400/20 dark:text-amber-200'
                      : 'text-stone-600 hover:bg-stone-900/5 dark:text-[#C5BEB0] dark:hover:bg-white/10'
                  }`}
                >
                  <Pin className={`h-3.5 w-3.5 ${pinned ? 'fill-current' : ''}`} />
                  <span className="hidden sm:inline">{pinned ? 'Đã ghim' : 'Ghim'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const next = !archived;
                    setArchived(next);
                    onSave(buildUpdatedNote({archived: next}));
                  }}
                  aria-label={archived ? 'Bỏ lưu trữ' : 'Lưu trữ'}
                  className="flex h-9 items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-medium text-stone-600 hover:bg-stone-900/5 dark:text-[#C5BEB0] dark:hover:bg-white/10 cursor-pointer"
                >
                  {archived ? (
                    <ArchiveRestore className="h-3.5 w-3.5" />
                  ) : (
                    <Archive className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">{archived ? 'Khôi phục' : 'Lưu trữ'}</span>
                </button>

                {onConvertToPlan && (
                  <button
                    type="button"
                    onClick={() => {
                      const saved = buildUpdatedNote();
                      onSave(saved);
                      onConvertToPlan(saved);
                    }}
                    title="Chuyển ghi chú này thành kế hoạch trong Visual Planner"
                    className="flex h-9 items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-medium text-amber-800 hover:bg-amber-500/12 dark:text-amber-300 dark:hover:bg-amber-400/15 cursor-pointer"
                  >
                    <CalendarRange className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Lập kế hoạch</span>
                  </button>
                )}
              </>
            )}

            {note.trashed ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onRestoreFromTrash(note.id);
                    onClose();
                  }}
                  className="flex h-9 items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-medium text-stone-700 hover:bg-stone-900/5 dark:text-amber-200 dark:hover:bg-white/10 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Khôi phục</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteForever(note.id);
                    onClose();
                  }}
                  className="flex h-9 items-center gap-1.5 rounded-xl px-3 text-[12.5px] font-medium text-rose-600 hover:bg-rose-500/10 dark:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Xóa hẳn</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onMoveToTrash(note.id);
                  onClose();
                }}
                aria-label="Chuyển vào thùng rác"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-stone-500 hover:bg-rose-500/10 hover:text-rose-700 dark:text-[#9A9281] dark:hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleCommitAndClose}
              className="ml-1 flex h-9 items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 text-[12.5px] font-semibold text-[#FAF8F3] hover:bg-stone-800 dark:bg-amber-400 dark:text-stone-950 dark:hover:bg-amber-300 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Xong</span>
            </button>

            <button
              type="button"
              onClick={handleCommitAndClose}
              aria-label="Đóng trình chỉnh sửa"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-900/5 dark:text-[#9A9281] dark:hover:bg-white/10 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Writing Surface */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-8 py-6 space-y-5">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tiêu đề ghi chú..."
            className="w-full bg-transparent font-serif text-2xl sm:text-3xl font-bold tracking-tight text-stone-950 placeholder:text-stone-400 focus:outline-none dark:text-[#F6F2E9] dark:placeholder:text-[#6E6759]"
          />

          <GreekMeanderDivider />

          <textarea
            ref={contentTextareaRef}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            onSelect={syncTextareaSelection}
            onKeyUp={syncTextareaSelection}
            onMouseUp={syncTextareaSelection}
            placeholder="Viết suy ngẫm, ý tưởng hoặc trích dẫn của bạn tại đây..."
            rows={10}
            className="w-full resize-none bg-transparent text-[15px] leading-[1.75] text-stone-800 placeholder:text-stone-400 focus:outline-none dark:text-[#DAD3C4] dark:placeholder:text-[#6E6759]"
          />

          {/* Note Text-to-Speech Reader Controls */}
          {tts && (
            <div className="rounded-2xl border border-stone-900/10 bg-white/70 p-3.5 dark:border-amber-200/15 dark:bg-white/[0.03] space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center gap-1.5 text-[12.5px] font-semibold text-stone-900 dark:text-amber-200">
                    <Volume2 className="h-4 w-4 text-amber-700 dark:text-amber-300" />
                    <span>Đọc văn bản ghi chú</span>
                  </div>
                  <span className="text-[11.5px] text-stone-500 dark:text-stone-400">
                    {tts.prefs.engine === 'gemini'
                      ? `Klishko · ${tts.resolvedGeminiVoice.name}`
                      : tts.prefs.engine === 'vieneu'
                        ? `VieNeu-TTS · ${tts.resolvedVieNeuVoice.name}`
                        : 'Trình duyệt'}
                    {isReadingThisNote && tts.chunkProgress && tts.chunkProgress.total > 1
                      ? ` · Đoạn ${tts.chunkProgress.current}/${tts.chunkProgress.total}`
                      : ''}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={!title.trim() && !content.trim()}
                    onClick={handleReadEntireNote}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-stone-950 px-3 py-1.5 text-[12px] font-semibold text-[#FAF8F3] hover:bg-stone-800 disabled:opacity-45 dark:bg-amber-400 dark:text-stone-950 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Đọc toàn bộ</span>
                  </button>

                  {selectedSnippet && (
                    <button
                      type="button"
                      onClick={handleReadSelectedSnippet}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-amber-600/35 bg-amber-500/15 px-3 py-1.5 text-[12px] font-semibold text-amber-950 hover:bg-amber-500/25 dark:text-amber-200 cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Đọc đoạn đang chọn</span>
                    </button>
                  )}

                  {isReadingThisNote && tts.status === 'speaking' && (
                    <button
                      type="button"
                      onClick={tts.pause}
                      className="inline-flex items-center gap-1 rounded-xl border border-stone-900/12 bg-white px-2.5 py-1.5 text-[12px] font-medium text-stone-800 hover:bg-stone-50 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-amber-200 cursor-pointer"
                    >
                      <Pause className="h-3.5 w-3.5" />
                      <span>Tạm dừng</span>
                    </button>
                  )}

                  {isReadingThisNote && tts.status === 'paused' && (
                    <button
                      type="button"
                      onClick={tts.resume}
                      className="inline-flex items-center gap-1 rounded-xl border border-stone-900/12 bg-white px-2.5 py-1.5 text-[12px] font-medium text-stone-800 hover:bg-stone-50 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-amber-200 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Tiếp tục</span>
                    </button>
                  )}

                  {isReadingThisNote && (
                    <button
                      type="button"
                      onClick={tts.stop}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[12px] font-medium text-rose-700 hover:bg-rose-500/20 dark:text-rose-300 cursor-pointer"
                    >
                      <Square className="h-3 w-3 fill-current" />
                      <span>Dừng</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={tts.toggleMute}
                    aria-label={tts.prefs.muted ? 'Bật âm thanh đọc' : 'Tắt tiếng'}
                    className="flex h-8 w-8 items-center justify-center rounded-xl border border-stone-900/10 bg-white/80 text-stone-700 hover:bg-white dark:border-amber-200/15 dark:bg-white/[0.06] dark:text-amber-200 cursor-pointer"
                  >
                    {tts.prefs.muted ? <VolumeX className="h-3.5 w-3.5 text-rose-600" /> : <Volume2 className="h-3.5 w-3.5" />}
                  </button>

                  {onOpenVoiceSettings && (
                    <button
                      type="button"
                      onClick={() => {
                        onSave(buildUpdatedNote());
                        onClose();
                        onOpenVoiceSettings();
                      }}
                      title="Mở Klishko Voice Settings"
                      className="inline-flex items-center gap-1 rounded-xl border border-stone-900/10 bg-white/80 px-2.5 py-1.5 text-[11.5px] font-medium text-stone-700 hover:bg-white dark:border-amber-200/15 dark:bg-white/[0.06] dark:text-amber-200 cursor-pointer"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      <span>Cài đặt giọng</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 text-[11.5px] text-stone-500 dark:text-stone-400">
                <span>
                  {selectedSnippet
                    ? `Đã chọn ${selectedSnippet.length} ký tự — sẵn sàng đọc đoạn chọn.`
                    : 'Mẹo: Bôi đen một đoạn văn bản ở trên để hiện nút "Đọc đoạn đang chọn".'}
                </span>
                <label className="inline-flex items-center gap-2 font-mono tabular-nums">
                  <span>Tốc độ: {tts.prefs.rate.toFixed(2)}x</span>
                  <input
                    type="range"
                    min={0.75}
                    max={1.25}
                    step={0.05}
                    value={Math.min(1.25, Math.max(0.75, tts.prefs.rate))}
                    onChange={(e) => tts.updatePrefs({rate: Number(e.target.value)})}
                    className="w-24 accent-amber-600 dark:accent-amber-400 cursor-pointer"
                  />
                </label>
              </div>

              {tts.ttsNotice && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-[12px] text-amber-950 dark:text-amber-200">
                  <span>{tts.ttsNotice}</span>
                  <button
                    type="button"
                    onClick={tts.clearTtsNotice}
                    className="opacity-70 hover:opacity-100 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Tags Row */}
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-stone-900/10 dark:border-amber-200/10">
            {tags.map((tag) => (
              <span
                key={tag}
                className="inline-flex items-center gap-1 rounded-lg bg-stone-900/[0.05] px-2.5 py-1 text-[12px] font-medium text-stone-700 dark:bg-white/[0.07] dark:text-amber-200"
              >
                #{tag}
                <button
                  type="button"
                  onClick={() => handleRemoveTag(tag)}
                  aria-label={`Xóa thẻ ${tag}`}
                  className="ml-0.5 text-stone-400 hover:text-stone-900 dark:hover:text-white cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
            <div className="flex items-center gap-1">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddTag();
                  }
                }}
                placeholder="+ Thêm thẻ..."
                className="w-28 bg-transparent px-1.5 py-1 text-[12.5px] text-stone-700 placeholder:text-stone-400 focus:outline-none dark:text-[#EAE4D7] dark:placeholder:text-[#7D7667]"
              />
              {tagInput.trim() && (
                <button
                  type="button"
                  onClick={handleAddTag}
                  aria-label="Thêm thẻ"
                  className="flex h-6 w-6 items-center justify-center rounded-md bg-stone-900 text-white dark:bg-amber-400 dark:text-stone-950 cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Gemini AI Note Assistant Bar */}
          <div className="rounded-2xl border border-stone-900/10 bg-white/60 p-4 dark:border-amber-200/15 dark:bg-white/[0.03]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[12.5px] font-semibold text-stone-800 dark:text-amber-200">
                <Wand2 className="h-4 w-4 text-amber-700 dark:text-amber-300" />
                <span>Trợ lý biên tập Gemini</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    {id: 'summarize', label: 'Tóm tắt'},
                    {id: 'refine', label: 'Trau chuốt'},
                    {id: 'takeaways', label: 'Ý chính'},
                    {id: 'tags', label: 'Gợi ý thẻ'},
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    disabled={aiLoading !== null}
                    onClick={() => handleGeminiAssist(item.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-900/10 bg-white/80 px-3 py-1.5 text-[12px] font-medium text-stone-800 transition-colors hover:border-amber-700/35 hover:bg-white disabled:opacity-50 dark:border-amber-200/15 dark:bg-white/[0.06] dark:text-[#EAE4D7] dark:hover:border-amber-300/40 dark:hover:bg-white/[0.12] cursor-pointer"
                  >
                    {aiLoading === item.id && (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    )}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {aiError && (
              <p className="mt-3 text-[12.5px] text-rose-700 dark:text-rose-400">
                {aiError}
              </p>
            )}

            {aiOutput && (
              <div className="mt-3 space-y-2.5 pt-3 border-t border-stone-900/10 dark:border-amber-200/10">
                {aiModelInfo?.modelUsed && (
                  <p className="font-mono text-[11.5px] text-stone-500 dark:text-amber-300/80">
                    Model: {aiModelInfo.modelUsed}
                    {aiModelInfo.fallbackUsed ? ' (Dự phòng)' : ''}
                  </p>
                )}
                <p className="text-[13.5px] leading-relaxed text-stone-800 dark:text-[#E6E0D2] whitespace-pre-line">
                  {aiOutput}
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={applyAiResult}
                    className="rounded-xl bg-stone-900 px-3 py-1.5 text-[12px] font-medium text-[#FAF8F3] hover:bg-stone-800 dark:bg-amber-400 dark:text-stone-950 dark:hover:bg-amber-300 cursor-pointer"
                  >
                    {aiActionUsed === 'refine'
                      ? 'Thay thế nội dung'
                      : aiActionUsed === 'tags'
                        ? 'Áp dụng các thẻ'
                        : 'Chèn vào ghi chú'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAiOutput(null)}
                    className="rounded-xl px-3 py-1.5 text-[12px] font-medium text-stone-500 hover:bg-stone-900/5 dark:text-[#9A9281] dark:hover:bg-white/10 cursor-pointer"
                  >
                    Bỏ qua
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

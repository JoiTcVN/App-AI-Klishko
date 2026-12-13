import {
  Archive,
  ArchiveRestore,
  Loader2,
  Pause,
  Pin,
  Play,
  RotateCcw,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import {SpeechPlaybackStatus} from '../hooks/useSpeechSynthesis';
import {DateFormatOption, Note, NoteFolder, ViewMode} from '../types/note';
import {formatDateWithPreference} from '../utils/dateFormatting';

interface NoteCardProps {
  note: Note;
  viewMode: ViewMode;
  onOpen: (note: Note) => void;
  onTogglePin: (id: string) => void;
  onToggleArchive: (id: string) => void;
  onMoveToTrash: (id: string) => void;
  onRestoreFromTrash: (id: string) => void;
  onDeleteForever: (id: string) => void;
  maskSensitivePreview?: boolean;
  dateFormat?: DateFormatOption;
  speechStatus?: SpeechPlaybackStatus;
  isSpeakingThisNote?: boolean;
  onReadNote?: (note: Note) => void;
  onPauseSpeech?: () => void;
  onResumeSpeech?: () => void;
  onStopSpeech?: () => void;
}

const FOLDER_LABELS: Record<NoteFolder, string> = {
  philosophy: 'Triết học',
  journal: 'Nhật ký',
  reading: 'Đọc sách',
  ideas: 'Ý tưởng',
};

function formatNoteDate(iso: string, dateFormat?: DateFormatOption): string {
  if (dateFormat) {
    return formatDateWithPreference(iso, dateFormat);
  }
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: 'short',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function NoteCard({
  note,
  viewMode,
  onOpen,
  onTogglePin,
  onToggleArchive,
  onMoveToTrash,
  onRestoreFromTrash,
  onDeleteForever,
  maskSensitivePreview = false,
  dateFormat,
  speechStatus = 'idle',
  isSpeakingThisNote = false,
  onReadNote,
  onPauseSpeech,
  onResumeSpeech,
  onStopSpeech,
}: NoteCardProps) {
  const isGrid = viewMode === 'grid';
  const hasReadableContent = Boolean(note.title.trim() || note.content.trim());

  return (
    <article
      onClick={() => onOpen(note)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen(note);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`Mở ghi chú ${note.title || 'Không có tiêu đề'}`}
      className={`group relative flex cursor-pointer flex-col justify-between rounded-2xl border backdrop-blur-md transition-all duration-200 ease-out
        bg-white/65 border-stone-900/10 shadow-[0_6px_26px_rgba(24,20,14,0.05)]
        hover:-translate-y-1 hover:bg-white/84 hover:border-amber-700/25 hover:shadow-[0_14px_34px_rgba(180,138,40,0.12)]
        dark:bg-[#171511]/70 dark:border-amber-200/12 dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)]
        dark:hover:-translate-y-1 dark:hover:bg-[#1E1B15]/86 dark:hover:border-amber-300/30 dark:hover:shadow-[0_14px_34px_rgba(212,175,55,0.10)]
        focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/50 dark:focus-visible:ring-amber-400/50
        ${isGrid ? 'p-5 min-h-[210px]' : 'p-4 sm:px-6 sm:py-4'}`}
    >
      <div>
        {/* Unboxed Top Metadata + Pin Action */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-[12px] font-medium text-stone-500 dark:text-[#9A9281]">
            <span className="truncate text-amber-800/90 dark:text-amber-300/90">
              {FOLDER_LABELS[note.folder]}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[11.5px] tabular-nums whitespace-nowrap">
              {formatNoteDate(note.updatedAt, dateFormat)}
            </span>
          </div>

          {!note.trashed && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onTogglePin(note.id);
              }}
              aria-label={note.pinned ? 'Bỏ ghim ghi chú' : 'Ghim ghi chú'}
              title={note.pinned ? 'Bỏ ghim' : 'Ghim lên đầu'}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-colors cursor-pointer ${
                note.pinned
                  ? 'bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300'
                  : 'text-stone-400 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-stone-900/5 hover:text-stone-800 dark:text-[#7D7667] dark:hover:bg-white/10 dark:hover:text-amber-200'
              }`}
            >
              <Pin
                className={`h-3.5 w-3.5 ${note.pinned ? 'fill-current' : ''}`}
                strokeWidth={1.8}
              />
            </button>
          )}
        </div>

        {/* Title */}
        <h2 className="mt-2.5 font-serif text-[21px] font-semibold leading-snug tracking-tight text-stone-950 dark:text-[#F6F2E9] line-clamp-2">
          {note.title.trim() || 'Ghi chú chưa đặt tên'}
        </h2>

        {/* Body Excerpt */}
        <p
          className={`mt-2 text-[14px] leading-relaxed whitespace-pre-line ${
            maskSensitivePreview
              ? 'italic text-stone-400 dark:text-[#8E8675]'
              : 'text-stone-600 dark:text-[#C5BEB0]'
          } ${isGrid ? 'line-clamp-4' : 'line-clamp-2'}`}
        >
          {maskSensitivePreview
            ? 'Nội dung đang được ẩn theo cài đặt bảo mật — nhấn để mở.'
            : note.content.trim() || 'Nhấn để bắt đầu viết suy nghĩ của bạn...'}
        </p>
      </div>

      {/* Footer: Clean Unboxed Tags & Subtle Card Actions */}
      <div className="mt-4 flex items-center justify-between gap-3 pt-3 border-t border-stone-900/[0.06] dark:border-amber-200/[0.08]">
        <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-stone-500 dark:text-[#8E8675]">
          {note.tags.length > 0 ? (
            note.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="truncate">
                #{tag}
              </span>
            ))
          ) : (
            <span className="italic text-stone-400 dark:text-[#6E6759]">Không có thẻ</span>
          )}
        </div>

        <div
          className={`flex items-center gap-1 shrink-0 transition-opacity duration-150 ${
            isSpeakingThisNote
              ? 'opacity-100'
              : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
          }`}
        >
          {onReadNote && hasReadableContent && !maskSensitivePreview && (
            isSpeakingThisNote && speechStatus !== 'idle' ? (
              <div className="flex items-center gap-1 rounded-xl border border-amber-500/35 bg-amber-500/12 px-1.5 py-0.5">
                {speechStatus === 'loading' ? (
                  <span
                    className="flex h-7 w-7 items-center justify-center text-amber-800 dark:text-amber-300"
                    title="Đang tạo giọng đọc ghi chú..."
                  >
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  </span>
                ) : speechStatus === 'speaking' ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPauseSpeech?.();
                    }}
                    aria-label="Tạm dừng đọc ghi chú"
                    title="Tạm dừng đọc"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-amber-900 hover:bg-amber-500/20 dark:text-amber-200 cursor-pointer"
                  >
                    <Pause className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onResumeSpeech?.();
                    }}
                    aria-label="Tiếp tục đọc ghi chú"
                    title="Tiếp tục đọc"
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-amber-900 hover:bg-amber-500/20 dark:text-amber-200 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onStopSpeech?.();
                  }}
                  aria-label="Dừng đọc ghi chú"
                  title="Dừng đọc"
                  className="flex h-7 w-7 items-center justify-center rounded-lg text-rose-700 hover:bg-rose-500/15 dark:text-rose-300 cursor-pointer"
                >
                  <Square className="h-3 w-3 fill-current" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onReadNote(note);
                }}
                aria-label="Đọc văn bản ghi chú"
                title="Đọc ghi chú thành tiếng"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-amber-800 hover:bg-amber-500/15 hover:text-stone-950 dark:text-amber-300 dark:hover:bg-amber-400/15 cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
            )
          )}

          {note.trashed ? (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRestoreFromTrash(note.id);
                }}
                aria-label="Khôi phục ghi chú"
                title="Khôi phục"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-900/5 hover:text-stone-950 dark:text-[#C5BEB0] dark:hover:bg-white/10 dark:hover:text-amber-200 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteForever(note.id);
                }}
                aria-label="Xóa vĩnh viễn"
                title="Xóa vĩnh viễn"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-rose-600 hover:bg-rose-500/10 dark:text-rose-400 dark:hover:bg-rose-500/15 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleArchive(note.id);
                }}
                aria-label={note.archived ? 'Bỏ lưu trữ' : 'Lưu trữ ghi chú'}
                title={note.archived ? 'Bỏ lưu trữ' : 'Lưu trữ'}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-900/5 hover:text-stone-900 dark:text-[#8E8675] dark:hover:bg-white/10 dark:hover:text-amber-200 cursor-pointer"
              >
                {note.archived ? (
                  <ArchiveRestore className="h-3.5 w-3.5" />
                ) : (
                  <Archive className="h-3.5 w-3.5" />
                )}
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMoveToTrash(note.id);
                }}
                aria-label="Chuyển vào thùng rác"
                title="Chuyển vào thùng rác"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-500 hover:bg-rose-500/10 hover:text-rose-700 dark:text-[#8E8675] dark:hover:bg-rose-500/15 dark:hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}

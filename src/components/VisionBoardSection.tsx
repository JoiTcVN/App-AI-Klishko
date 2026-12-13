import {useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  GripVertical,
  ImagePlus,
  Plus,
  Quote,
  Target,
  Trash2,
  X,
} from 'lucide-react';
import {
  saveImageFileToDb,
  StoredMediaRecord,
} from '../data/plannerMediaDb';
import {COVER_PRESETS} from '../data/workspaceStorage';
import {
  VisionBoard,
  VisionBoardCard,
  VisionCardType,
} from '../types/note';

interface VisionBoardSectionProps {
  boards: VisionBoard[];
  mediaMap: Record<string, StoredMediaRecord>;
  onMediaSaved: (record: StoredMediaRecord) => void;
  onCreateBoard: (title: string, description: string) => string;
  onUpdateBoard: (board: VisionBoard) => void;
  onDeleteBoard: (boardId: string) => void;
}

export function VisionBoardSection({
  boards,
  mediaMap,
  onMediaSaved,
  onCreateBoard,
  onUpdateBoard,
  onDeleteBoard,
}: VisionBoardSectionProps) {
  const [selectedBoardId, setSelectedBoardId] = useState<string | null>(
    () => boards[0]?.id ?? null,
  );
  const [showNewBoardForm, setShowNewBoardForm] = useState(false);
  const [newBoardTitle, setNewBoardTitle] = useState('');
  const [newBoardDesc, setNewBoardDesc] = useState('');
  const [confirmDeleteBoardId, setConfirmDeleteBoardId] = useState<string | null>(null);

  const [showAddCardModal, setShowAddCardModal] = useState(false);
  const [cardType, setCardType] = useState<VisionCardType>('goal');
  const [cardTitle, setCardTitle] = useState('');
  const [cardQuote, setCardQuote] = useState('');
  const [cardAuthor, setCardAuthor] = useState('');
  const [cardMediaId, setCardMediaId] = useState<string | undefined>(undefined);
  const [cardPresetUrl, setCardPresetUrl] = useState<string | undefined>(
    COVER_PRESETS[0].url,
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeBoard =
    boards.find((b) => b.id === selectedBoardId) ?? boards[0] ?? null;

  const handleCreateBoardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBoardTitle.trim()) return;
    const id = onCreateBoard(newBoardTitle.trim(), newBoardDesc.trim());
    setSelectedBoardId(id);
    setNewBoardTitle('');
    setNewBoardDesc('');
    setShowNewBoardForm(false);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const rec = await saveImageFileToDb(file);
      onMediaSaved(rec);
      setCardMediaId(rec.id);
      setCardPresetUrl(undefined);
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Không thể tải ảnh lên.',
      );
    } finally {
      e.target.value = '';
    }
  };

  const handleAddCardSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeBoard) return;
    if (cardType !== 'quote' && !cardTitle.trim()) return;
    if (cardType === 'quote' && !cardQuote.trim()) return;

    const newCard: VisionBoardCard = {
      id: `vcard-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: cardType,
      title: cardTitle.trim() || 'Trích dẫn truyền cảm hứng',
      quoteText: cardType === 'quote' ? cardQuote.trim() : undefined,
      author: cardType === 'quote' ? cardAuthor.trim() : undefined,
      mediaId: cardType === 'image' ? cardMediaId : undefined,
      presetUrl: cardType === 'image' && !cardMediaId ? cardPresetUrl : undefined,
    };

    onUpdateBoard({
      ...activeBoard,
      cards: [...activeBoard.cards, newCard],
      updatedAt: new Date().toISOString(),
    });

    setCardTitle('');
    setCardQuote('');
    setCardAuthor('');
    setCardMediaId(undefined);
    setCardPresetUrl(COVER_PRESETS[0].url);
    setShowAddCardModal(false);
  };

  const handleDeleteCard = (cardId: string) => {
    if (!activeBoard) return;
    onUpdateBoard({
      ...activeBoard,
      cards: activeBoard.cards.filter((c) => c.id !== cardId),
      updatedAt: new Date().toISOString(),
    });
  };

  const reorderCards = (sourceId: string, targetId: string) => {
    if (!activeBoard || sourceId === targetId) return;
    const list = [...activeBoard.cards];
    const fromIdx = list.findIndex((c) => c.id === sourceId);
    const toIdx = list.findIndex((c) => c.id === targetId);
    if (fromIdx < 0 || toIdx < 0) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    onUpdateBoard({
      ...activeBoard,
      cards: list,
      updatedAt: new Date().toISOString(),
    });
  };

  const shiftCard = (index: number, delta: -1 | 1) => {
    if (!activeBoard) return;
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= activeBoard.cards.length) return;
    const list = [...activeBoard.cards];
    const [item] = list.splice(index, 1);
    list.splice(nextIdx, 0, item);
    onUpdateBoard({
      ...activeBoard,
      cards: list,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="space-y-5">
      {/* Vision Board Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {boards.map((board) => {
            const active = board.id === activeBoard?.id;
            return (
              <button
                key={board.id}
                type="button"
                onClick={() => setSelectedBoardId(board.id)}
                className={`rounded-xl px-3.5 py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-stone-950 text-[#FAF8F3] dark:bg-amber-400/15 dark:text-amber-200 dark:border dark:border-amber-300/30'
                    : 'border border-stone-900/12 bg-white/70 text-stone-700 hover:bg-white dark:border-amber-200/15 dark:bg-[#161410]/65 dark:text-[#C5BEB0]'
                }`}
              >
                {board.title}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setShowNewBoardForm(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-stone-900/20 bg-white/50 px-3 py-2 text-[12.5px] font-semibold text-stone-800 hover:bg-white cursor-pointer dark:border-amber-300/25 dark:bg-[#161410]/50 dark:text-amber-300"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Tạo Vision Board mới</span>
          </button>
        </div>

        {activeBoard && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setUploadError(null);
                setShowAddCardModal(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-950 px-3.5 py-2 text-[12.5px] font-semibold text-[#FAF8F3] hover:bg-stone-800 cursor-pointer dark:bg-gradient-to-r dark:from-amber-400 dark:to-yellow-500 dark:text-stone-950"
            >
              <Plus className="h-4 w-4" />
              <span>Thêm mục tiêu / ảnh</span>
            </button>

            {confirmDeleteBoardId === activeBoard.id ? (
              <div className="flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-[12px]">
                <button
                  type="button"
                  onClick={() => {
                    onDeleteBoard(activeBoard.id);
                    setConfirmDeleteBoardId(null);
                    setSelectedBoardId(null);
                  }}
                  className="font-semibold text-rose-700 dark:text-rose-300 cursor-pointer"
                >
                  Xác nhận xóa
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteBoardId(null)}
                  className="text-stone-500 cursor-pointer"
                >
                  Hủy
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDeleteBoardId(activeBoard.id)}
                aria-label="Xóa bảng Vision Board"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-stone-900/12 bg-white/70 text-stone-500 hover:text-rose-600 cursor-pointer dark:border-amber-200/15 dark:bg-[#161410]/65 dark:text-[#9A9281]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>

      {/* Create Board Inline Form */}
      {showNewBoardForm && (
        <form
          onSubmit={handleCreateBoardSubmit}
          className="rounded-2xl border border-stone-900/12 bg-white/85 p-4 backdrop-blur-md space-y-3 dark:border-amber-200/20 dark:bg-[#161410]/85"
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={newBoardTitle}
              onChange={(e) => setNewBoardTitle(e.target.value)}
              placeholder="Tên bảng mục tiêu (vd: Tầm nhìn 2027)"
              className="rounded-xl border border-stone-900/12 bg-white px-3.5 py-2 text-[13.5px] text-stone-900 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            />
            <input
              type="text"
              value={newBoardDesc}
              onChange={(e) => setNewBoardDesc(e.target.value)}
              placeholder="Mô tả ngắn định hướng..."
              className="rounded-xl border border-stone-900/12 bg-white px-3.5 py-2 text-[13.5px] text-stone-900 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewBoardForm(false)}
              className="rounded-xl px-3 py-1.5 text-[12.5px] text-stone-600 dark:text-[#C5BEB0] cursor-pointer"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="rounded-xl bg-stone-950 px-4 py-1.5 text-[12.5px] font-semibold text-[#FAF8F3] dark:bg-amber-400 dark:text-stone-950 cursor-pointer"
            >
              Tạo bảng
            </button>
          </div>
        </form>
      )}

      {/* Active Board Canvas */}
      {!activeBoard ? (
        <div className="rounded-3xl border border-stone-900/12 bg-white/65 px-6 py-14 text-center backdrop-blur-md dark:border-amber-200/15 dark:bg-[#161410]/65">
          <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#F6F2E9]">
            Chưa có Vision Board nào
          </h3>
          <p className="mt-1.5 text-[13.5px] text-stone-600 dark:text-[#9A9281]">
            Tạo bảng mục tiêu cá nhân để lưu giữ hình ảnh truyền cảm hứng, câu trích dẫn và các cột mốc quan trọng.
          </p>
          <button
            type="button"
            onClick={() => setShowNewBoardForm(true)}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-stone-950 px-4 py-2.5 text-[13px] font-semibold text-[#FAF8F3] dark:bg-amber-400 dark:text-stone-950 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Tạo Vision Board đầu tiên</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {activeBoard.description && (
            <p className="text-[13.5px] text-stone-600 dark:text-[#C5BEB0]">
              {activeBoard.description}
            </p>
          )}

          {activeBoard.cards.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-900/15 bg-white/50 px-6 py-12 text-center backdrop-blur-md dark:border-amber-200/20 dark:bg-[#161410]/50">
              <p className="text-[14px] text-stone-600 dark:text-[#C5BEB0]">
                Bảng &ldquo;{activeBoard.title}&rdquo; chưa có thẻ nào. Hãy thêm hình ảnh, trích dẫn hoặc mục tiêu, sau đó kéo thả để sắp xếp.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {activeBoard.cards.map((card, index) => {
                const imgSrc = card.mediaId
                  ? mediaMap[card.mediaId]?.dataUrl
                  : card.presetUrl;

                return (
                  <div
                    key={card.id}
                    draggable
                    onDragStart={() => setDraggedCardId(card.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (draggedCardId) {
                        reorderCards(draggedCardId, card.id);
                      }
                      setDraggedCardId(null);
                    }}
                    onDragEnd={() => setDraggedCardId(null)}
                    className={`group relative flex flex-col justify-between overflow-hidden rounded-2xl border backdrop-blur-md transition-all duration-200 hover:-translate-y-1 shadow-[0_8px_28px_rgba(18,14,8,0.06)]
                      border-stone-900/12 bg-white/75 dark:border-amber-200/15 dark:bg-[#161410]/75 ${
                        draggedCardId === card.id ? 'opacity-50 scale-[0.98]' : ''
                      }`}
                  >
                    {card.type === 'image' && (
                      <div className="relative aspect-[4/3] w-full overflow-hidden bg-gradient-to-br from-stone-900/10 via-amber-500/15 to-amber-300/20">
                        {imgSrc ? (
                          <img
                            src={imgSrc}
                            alt={card.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        ) : (
                          <div className="flex h-full items-center justify-center text-[12px] text-stone-500">
                            Ảnh đang tải hoặc không khả dụng
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <div className="flex items-center justify-between gap-2 text-[11.5px] font-medium text-amber-800 dark:text-amber-300/85">
                          <span className="inline-flex items-center gap-1.5">
                            {card.type === 'image' ? (
                              <ImagePlus className="h-3.5 w-3.5" />
                            ) : card.type === 'quote' ? (
                              <Quote className="h-3.5 w-3.5" />
                            ) : (
                              <Target className="h-3.5 w-3.5" />
                            )}
                            <span>
                              {card.type === 'image'
                                ? 'Hình ảnh'
                                : card.type === 'quote'
                                  ? 'Trích dẫn'
                                  : 'Mục tiêu'}
                            </span>
                          </span>
                          <GripVertical className="h-4 w-4 text-stone-400 cursor-grab" />
                        </div>

                        {card.type === 'quote' ? (
                          <blockquote className="mt-2.5 font-serif text-[19px] italic leading-relaxed text-stone-900 dark:text-[#F6F2E9]">
                            &ldquo;{card.quoteText}&rdquo;
                            {card.author && (
                              <footer className="mt-2 font-sans text-[12px] not-italic font-medium text-stone-500 dark:text-[#9A9281]">
                                — {card.author}
                              </footer>
                            )}
                          </blockquote>
                        ) : (
                          <h4 className="mt-2 font-serif text-[19px] font-semibold text-stone-950 dark:text-[#F6F2E9]">
                            {card.title}
                          </h4>
                        )}
                      </div>

                      <div className="mt-3 flex items-center justify-between pt-2.5 border-t border-stone-900/[0.06] dark:border-amber-200/10">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => shiftCard(index, -1)}
                            aria-label="Di chuyển lên trước"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-900/5 disabled:opacity-30 cursor-pointer dark:text-[#9A9281]"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={index === activeBoard.cards.length - 1}
                            onClick={() => shiftCard(index, 1)}
                            aria-label="Di chuyển ra sau"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-900/5 disabled:opacity-30 cursor-pointer dark:text-[#9A9281]"
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => handleDeleteCard(card.id)}
                          aria-label="Xóa thẻ Vision Board"
                          className="flex h-7 w-7 items-center justify-center rounded-lg text-stone-400 hover:bg-rose-500/10 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Add Card Modal */}
      {showAddCardModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={() => setShowAddCardModal(false)}
        >
          <form
            onSubmit={handleAddCardSubmit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-3xl border border-stone-900/15 bg-white/95 p-6 shadow-2xl backdrop-blur-xl dark:border-amber-200/20 dark:bg-[#161410]/95"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#F6F2E9]">
                Thêm vào Vision Board
              </h3>
              <button
                type="button"
                onClick={() => setShowAddCardModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  {id: 'goal', label: 'Mục tiêu'},
                  {id: 'image', label: 'Hình ảnh'},
                  {id: 'quote', label: 'Trích dẫn'},
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCardType(tab.id)}
                  className={`rounded-xl py-2 text-[12.5px] font-semibold cursor-pointer ${
                    cardType === tab.id
                      ? 'bg-stone-950 text-[#FAF8F3] dark:bg-amber-400 dark:text-stone-950'
                      : 'bg-stone-100 text-stone-700 dark:bg-[#221E17] dark:text-[#C5BEB0]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {cardType === 'quote' ? (
              <>
                <textarea
                  required
                  rows={3}
                  value={cardQuote}
                  onChange={(e) => setCardQuote(e.target.value)}
                  placeholder="Nhập câu trích dẫn truyền cảm hứng..."
                  className="w-full rounded-xl border border-stone-900/15 bg-white px-3.5 py-2.5 text-[13.5px] text-stone-900 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
                />
                <input
                  type="text"
                  value={cardAuthor}
                  onChange={(e) => setCardAuthor(e.target.value)}
                  placeholder="Tác giả (không bắt buộc)"
                  className="w-full rounded-xl border border-stone-900/15 bg-white px-3.5 py-2 text-[13.5px] text-stone-900 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
                />
              </>
            ) : (
              <input
                type="text"
                required
                value={cardTitle}
                onChange={(e) => setCardTitle(e.target.value)}
                placeholder={
                  cardType === 'image'
                    ? 'Chú thích cho hình ảnh...'
                    : 'Mục tiêu muốn đạt được...'
                }
                className="w-full rounded-xl border border-stone-900/15 bg-white px-3.5 py-2.5 text-[13.5px] text-stone-900 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
              />
            )}

            {cardType === 'image' && (
              <div className="space-y-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleImageUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-amber-600/45 bg-amber-500/8 py-3 text-[13px] font-semibold text-amber-800 hover:bg-amber-500/15 cursor-pointer dark:text-amber-300"
                >
                  <ImagePlus className="h-4 w-4" />
                  <span>Tải ảnh từ máy (JPG, PNG, WebP, GIF ≤ 5MB)</span>
                </button>

                {uploadError && (
                  <p className="text-[12px] text-rose-600 dark:text-rose-400">
                    {uploadError}
                  </p>
                )}

                {cardMediaId && mediaMap[cardMediaId] ? (
                  <div className="relative aspect-[16/9] overflow-hidden rounded-xl border border-stone-900/10">
                    <img
                      src={mediaMap[cardMediaId].dataUrl}
                      alt="Ảnh đã tải lên"
                      className="h-full w-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    {COVER_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setCardPresetUrl(preset.url);
                          setCardMediaId(undefined);
                        }}
                        className={`overflow-hidden rounded-xl border-2 cursor-pointer ${
                          cardPresetUrl === preset.url
                            ? 'border-amber-600 dark:border-amber-400'
                            : 'border-transparent opacity-75 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          className="aspect-video w-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddCardModal(false)}
                className="rounded-xl px-4 py-2 text-[13px] text-stone-600 dark:text-[#C5BEB0] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-stone-950 px-5 py-2 text-[13px] font-semibold text-[#FAF8F3] dark:bg-amber-400 dark:text-stone-950 cursor-pointer"
              >
                Thêm thẻ
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

import {useState} from 'react';
import {BOARD_THEMES} from '../assets/witcherPieceManifest';
import {BOARD_FILES, BOARD_RANKS, BoardCellState} from '../logic/chessEngineWrapper';
import {WitcherPieceSvg} from '../pieces/WitcherPieceSvg';
import {BoardThemeId, PieceColor, PieceRenderMode, PieceType} from '../types/chess';

interface ChessBoard2DProps {
  cells: Record<string, BoardCellState>;
  boardTheme: BoardThemeId;
  pieceMode: PieceRenderMode;
  flipped: boolean;
  selectedSquare: string | null;
  legalTargets: string[];
  lastMove?: {from: string; to: string} | null;
  checkSquare?: string | null;
  showCoordinates: boolean;
  showLegalMoves: boolean;
  animationEnabled: boolean;
  disabled?: boolean;
  pendingPromotion?: {from: string; to: string; color: PieceColor} | null;
  onSelectPromotion?: (piece: 'q' | 'r' | 'b' | 'n') => void;
  onCancelPromotion?: () => void;
  onSquareClick: (square: string) => void;
  onDropMove?: (from: string, to: string) => void;
}

export function ChessBoard2D({
  cells,
  boardTheme,
  pieceMode,
  flipped,
  selectedSquare,
  legalTargets,
  lastMove,
  checkSquare,
  showCoordinates,
  showLegalMoves,
  animationEnabled,
  disabled = false,
  pendingPromotion,
  onSelectPromotion,
  onCancelPromotion,
  onSquareClick,
  onDropMove,
}: ChessBoard2DProps) {
  const [dragFrom, setDragFrom] = useState<string | null>(null);
  const theme = BOARD_THEMES[boardTheme];

  const files = flipped ? [...BOARD_FILES].reverse() : [...BOARD_FILES];
  const ranks = flipped ? [...BOARD_RANKS].reverse() : [...BOARD_RANKS];

  const promotionRoles: Array<{type: 'q' | 'r' | 'b' | 'n'; label: string}> =
    pendingPromotion?.color === 'b'
      ? [
          {type: 'q', label: 'The Crones (Hậu)'},
          {type: 'r', label: 'Golem (Xe)'},
          {type: 'b', label: 'Leshen (Tượng)'},
          {type: 'n', label: 'Wild Hunt (Mã)'},
        ]
      : [
          {type: 'q', label: 'Yennefer (Hậu)'},
          {type: 'r', label: 'Kaer Morhen (Xe)'},
          {type: 'b', label: 'Triss (Tượng)'},
          {type: 'n', label: 'Wolf Rider (Mã)'},
        ];

  return (
    <div
      className="relative w-full aspect-square select-none rounded-xl p-2 sm:p-3 border border-[#A58A56]/40 shadow-[0_18px_45px_rgba(0,0,0,0.65)]"
      style={{backgroundColor: theme.rimBg}}
    >
      {/* Subtle engraved corner runes */}
      <div className="grid h-full w-full grid-cols-8 grid-rows-8 overflow-hidden rounded-lg border border-[#A58A56]/45">
        {ranks.map((rank, rIdx) =>
          files.map((file, fIdx) => {
            const square = `${file}${rank}`;
            const fileIndex = BOARD_FILES.indexOf(file);
            const rankIndex = Number(rank) - 1;
            const isLight = (fileIndex + rankIndex) % 2 === 1;
            const cell = cells[square];
            const isSelected = selectedSquare === square;
            const isLegal = showLegalMoves && legalTargets.includes(square);
            const isLastMove = lastMove?.from === square || lastMove?.to === square;
            const isCheck = checkSquare === square;
            const showRankCoord = showCoordinates && fIdx === 0;
            const showFileCoord = showCoordinates && rIdx === 7;

            return (
              <button
                key={square}
                type="button"
                disabled={disabled}
                onClick={() => onSquareClick(square)}
                onDragOver={(e) => {
                  if (!disabled && dragFrom) e.preventDefault();
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  if (!disabled && dragFrom && dragFrom !== square && onDropMove) {
                    onDropMove(dragFrom, square);
                  }
                  setDragFrom(null);
                }}
                title={cell ? `${cell.identity.name} — ${cell.identity.subtitle}` : square}
                aria-label={cell ? `${square}: ${cell.identity.name}` : `Ô ${square}`}
                className={`relative flex items-center justify-center p-0.5 sm:p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A58A56] ${
                  disabled ? 'cursor-default' : 'cursor-pointer'
                }`}
                style={{
                  backgroundColor: isLight ? theme.lightSquare : theme.darkSquare,
                }}
              >
                {/* Last Move Subtle Amber Tint */}
                {isLastMove && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[#A58A56]/28"
                  />
                )}

                {/* Selected Square Ring */}
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 ring-2 ring-inset ring-[#E6E0D2] bg-[#A58A56]/35"
                  />
                )}

                {/* Check Crimson Halo */}
                {isCheck && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle,rgba(143,29,29,0.85)_0%,rgba(143,29,29,0.28)_62%,transparent_80%)]"
                  />
                )}

                {/* Coordinate Labels */}
                {showRankCoord && (
                  <span
                    className="pointer-events-none absolute top-0.5 left-1 font-mono text-[10px] font-semibold leading-none opacity-75"
                    style={{color: isLight ? '#3B3429' : theme.coordText}}
                  >
                    {rank}
                  </span>
                )}
                {showFileCoord && (
                  <span
                    className="pointer-events-none absolute right-1 bottom-0.5 font-mono text-[10px] font-semibold leading-none opacity-75"
                    style={{color: isLight ? '#3B3429' : theme.coordText}}
                  >
                    {file}
                  </span>
                )}

                {/* Piece Art */}
                {cell && (
                  <div
                    draggable={!disabled}
                    onDragStart={() => setDragFrom(square)}
                    onDragEnd={() => setDragFrom(null)}
                    className={`relative z-10 h-full w-full ${
                      animationEnabled ? 'transition-transform duration-150 ease-out' : ''
                    } ${isSelected ? '-translate-y-0.5 scale-105' : 'hover:scale-[1.03]'}`}
                  >
                    <WitcherPieceSvg
                      slotId={cell.slotId}
                      color={cell.color}
                      type={cell.type}
                      mode={pieceMode === 'classic' ? 'classic' : '2d'}
                      className="h-full w-full drop-shadow-[0_3px_5px_rgba(0,0,0,0.55)]"
                    />
                  </div>
                )}

                {/* Legal Move Indicators */}
                {isLegal && !cell && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none relative z-20 h-3 w-3 sm:h-3.5 sm:w-3.5 rounded-full bg-[#A58A56]/75 ring-2 ring-[#101010]/45"
                  />
                )}
                {isLegal && cell && (
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-1 z-20 rounded-md border-2 border-[#8F1D1D]/90"
                  />
                )}
              </button>
            );
          }),
        )}
      </div>

      {/* Promotion Modal Overlay */}
      {pendingPromotion && onSelectPromotion && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Chọn quân phong cấp"
          className="absolute inset-0 z-30 flex items-center justify-center rounded-xl bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-xl border border-[#A58A56]/55 bg-[#181715] p-4 text-[#E6E0D2] shadow-2xl">
            <h4 className="font-['Cinzel',serif] text-base font-bold text-[#E6E0D2]">
              Chọn quân phong cấp
            </h4>
            <p className="mt-1 text-xs text-[#B8B8B8]">
              Tốt đã vượt qua chiến tuyến. Chọn nhân vật kế thừa sức mạnh:
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              {promotionRoles.map((opt) => {
                const slot =
                  pendingPromotion.color === 'w'
                    ? opt.type === 'q'
                      ? 'yennefer'
                      : opt.type === 'r'
                        ? 'kaer_morhen_1'
                        : opt.type === 'b'
                          ? 'triss'
                          : 'wolf_rider_1'
                    : opt.type === 'q'
                      ? 'crones'
                      : opt.type === 'r'
                        ? 'golem'
                        : opt.type === 'b'
                          ? 'leshen'
                          : 'wild_hunt_rider_1';

                return (
                  <button
                    key={opt.type}
                    type="button"
                    onClick={() => onSelectPromotion(opt.type)}
                    className="flex flex-col items-center gap-1.5 rounded-lg border border-[#A58A56]/30 bg-[#23211E] p-2.5 text-center transition-colors hover:border-[#A58A56] hover:bg-[#2C2924] cursor-pointer"
                  >
                    <WitcherPieceSvg
                      slotId={slot}
                      color={pendingPromotion.color}
                      type={opt.type as PieceType}
                      mode={pieceMode === 'classic' ? 'classic' : '2d'}
                      className="h-12 w-12"
                    />
                    <span className="text-xs font-medium text-[#E6E0D2]">{opt.label}</span>
                  </button>
                );
              })}
            </div>
            {onCancelPromotion && (
              <button
                type="button"
                onClick={onCancelPromotion}
                className="mt-3 w-full rounded-lg border border-[#666666]/40 py-2 text-xs text-[#B8B8B8] hover:bg-white/5 cursor-pointer"
              >
                Hủy
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

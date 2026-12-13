import {useEffect, useMemo, useState} from 'react';
import {Chess, Square} from 'chess.js';
import {
  ArrowLeft,
  CheckCircle2,
  HelpCircle,
  Lightbulb,
  Puzzle,
  RotateCcw,
  SkipForward,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {CURATED_WITCHER_PUZZLES} from '../data/puzzles';
import {getBoardCells, uciToMoveParts} from '../logic/chessEngineWrapper';
import {
  ChessPuzzle,
  ChessPuzzleProgress,
  ChessSettingsPrefs,
  PieceType,
  PuzzleCategory,
  PuzzleDifficulty,
} from '../types/chess';
import {chessSound} from '../utils/soundEffects';
import {ChessBoard2D} from './ChessBoard2D';

interface ChessPuzzlesProps {
  settings: ChessSettingsPrefs;
  puzzleProgress: Record<string, ChessPuzzleProgress>;
  onRecordPuzzleAttempt: (puzzleId: string, solved: boolean) => void;
  onBack: () => void;
}

const CATEGORY_LABELS: Record<'all' | PuzzleCategory, string> = {
  all: 'Tất cả chủ đề',
  checkmate_1: 'Chiếu hết 1 nước',
  checkmate_2: 'Chiếu hết 2 nước',
  fork: 'Đòn đôi (Fork)',
  pin: 'Đòn ghim (Pin)',
  skewer: 'Đòn xiên (Skewer)',
  discovered_attack: 'Chiếu mở / Đánh mở',
  endgame: 'Cờ tàn (Endgame)',
};

const DIFFICULTY_LABELS: Record<'all' | PuzzleDifficulty, string> = {
  all: 'Mọi cấp độ',
  beginner: 'Cơ bản',
  intermediate: 'Trung bình',
  advanced: 'Nâng cao',
};

export function ChessPuzzles({
  settings,
  puzzleProgress,
  onRecordPuzzleAttempt,
  onBack,
}: ChessPuzzlesProps) {
  const [categoryFilter, setCategoryFilter] = useState<'all' | PuzzleCategory>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | PuzzleDifficulty>('all');

  const filteredPuzzles = useMemo(
    () =>
      CURATED_WITCHER_PUZZLES.filter((p) => {
        if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
        if (difficultyFilter !== 'all' && p.difficulty !== difficultyFilter) return false;
        return true;
      }),
    [categoryFilter, difficultyFilter],
  );

  const [selectedPuzzleId, setSelectedPuzzleId] = useState<string>(
    CURATED_WITCHER_PUZZLES[0]?.id ?? '',
  );

  const currentPuzzle: ChessPuzzle = useMemo(() => {
    const found = filteredPuzzles.find((p) => p.id === selectedPuzzleId);
    return found ?? filteredPuzzles[0] ?? CURATED_WITCHER_PUZZLES[0];
  }, [filteredPuzzles, selectedPuzzleId]);

  const [fen, setFen] = useState<string>(currentPuzzle.fen);
  const [moves, setMoves] = useState<Array<{from: string; to: string; promotion?: string}>>([]);
  const [stepIndex, setStepIndex] = useState<number>(0);
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    color: 'w' | 'b';
  } | null>(null);
  const [statusState, setStatusState] = useState<'playing' | 'wrong' | 'solved'>('playing');
  const [showHint, setShowHint] = useState(false);
  const [showSolution, setShowSolution] = useState(false);

  const resetPuzzleState = (puzzle: ChessPuzzle) => {
    setFen(puzzle.fen);
    setMoves([]);
    setStepIndex(0);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setStatusState('playing');
    setShowHint(false);
    setShowSolution(false);
  };

  useEffect(() => {
    resetPuzzleState(currentPuzzle);
  }, [currentPuzzle]);

  const chess = useMemo(() => new Chess(fen), [fen]);
  const playerTurnColor = useMemo(() => new Chess(currentPuzzle.fen).turn(), [currentPuzzle.fen]);

  const cells = useMemo(
    () => getBoardCells(fen, moves, currentPuzzle.fen),
    [fen, moves, currentPuzzle.fen],
  );

  const legalTargets = useMemo<string[]>(() => {
    if (!selectedSquare || statusState !== 'playing') return [];
    try {
      return chess
        .moves({square: selectedSquare as Square, verbose: true})
        .map((m) => String(m.to));
    } catch {
      return [];
    }
  }, [chess, selectedSquare, statusState]);

  const checkSquare = useMemo(() => {
    if (!chess.inCheck()) return null;
    const turn = chess.turn();
    const found = Object.values(cells).find((c) => c.type === 'k' && c.color === turn);
    return found?.square ?? null;
  }, [chess, cells]);

  const executePuzzleAttempt = (from: string, to: string, promotion?: PieceType) => {
    if (statusState !== 'playing') return;
    if (chess.turn() !== playerTurnColor) return;

    const testChess = new Chess(fen);
    let executed;
    try {
      executed = testChess.move({
        from: from as Square,
        to: to as Square,
        promotion,
      });
    } catch {
      executed = null;
    }
    if (!executed) return;

    const attemptedUci = `${executed.from}${executed.to}${executed.promotion ?? ''}`;
    const expectedUci = currentPuzzle.solutionUci[stepIndex];

    // Also allow any move that immediately delivers checkmate if the puzzle ends here
    const isAltMate =
      stepIndex === currentPuzzle.solutionUci.length - 1 && testChess.isCheckmate();

    if (attemptedUci !== expectedUci && !isAltMate) {
      setStatusState('wrong');
      setSelectedSquare(null);
      chessSound.playMove(false, false);
      onRecordPuzzleAttempt(currentPuzzle.id, false);
      return;
    }

    const nextMoves = [...moves, {from: executed.from, to: executed.to, promotion: executed.promotion}];
    const nextFen = testChess.fen();
    setMoves(nextMoves);
    setFen(nextFen);
    setSelectedSquare(null);
    chessSound.playMove(Boolean(executed.captured), testChess.inCheck());

    const nextIndex = stepIndex + 1;
    if (nextIndex >= currentPuzzle.solutionUci.length) {
      setStepIndex(nextIndex);
      setStatusState('solved');
      chessSound.playVictory();
      onRecordPuzzleAttempt(currentPuzzle.id, true);
      return;
    }

    // Play opponent forced reply at stepIndex + 1 after short pause
    setStepIndex(nextIndex);
    const replyUci = currentPuzzle.solutionUci[nextIndex];
    window.setTimeout(() => {
      const parts = uciToMoveParts(replyUci);
      const replyBoard = new Chess(nextFen);
      try {
        const replyMv = replyBoard.move({
          from: parts.from,
          to: parts.to,
          promotion: parts.promotion,
        });
        if (replyMv) {
          setMoves((prev) => [
            ...prev,
            {from: replyMv.from, to: replyMv.to, promotion: replyMv.promotion},
          ]);
          setFen(replyBoard.fen());
          setStepIndex(nextIndex + 1);
          chessSound.playMove(Boolean(replyMv.captured), replyBoard.inCheck());
        }
      } catch {
        // Ignore invalid reply safeguard
      }
    }, 360);
  };

  const tryMoveOrSelect = (from: string, to: string) => {
    if (statusState !== 'playing' || chess.turn() !== playerTurnColor) return;
    const candidateMoves = chess
      .moves({square: from as Square, verbose: true})
      .filter((m) => m.to === to);
    if (candidateMoves.length === 0) return;

    if (candidateMoves.some((m) => m.promotion)) {
      setPendingPromotion({from, to, color: playerTurnColor});
      return;
    }
    executePuzzleAttempt(from, to);
  };

  const handleSquareClick = (square: string) => {
    if (statusState !== 'playing' || chess.turn() !== playerTurnColor) return;
    const clickedCell = cells[square];

    if (selectedSquare && legalTargets.includes(square)) {
      tryMoveOrSelect(selectedSquare, square);
      return;
    }

    if (clickedCell && clickedCell.color === playerTurnColor) {
      setSelectedSquare((prev) => (prev === square ? null : square));
    } else {
      setSelectedSquare(null);
    }
  };

  const handleNextPuzzle = () => {
    if (filteredPuzzles.length === 0) return;
    const idx = filteredPuzzles.findIndex((p) => p.id === currentPuzzle.id);
    const next = filteredPuzzles[(idx + 1) % filteredPuzzles.length];
    setSelectedPuzzleId(next.id);
  };

  const solvedCount = useMemo(
    () => Object.values(puzzleProgress).filter((p) => p.solved).length,
    [puzzleProgress],
  );

  const lastMove =
    moves.length > 0 ? {from: moves[moves.length - 1].from, to: moves[moves.length - 1].to} : null;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#A58A56]/30 bg-[#141311] px-5 py-4 text-[#E6E0D2]">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#202020] text-[#E6E0D2] hover:border-[#A58A56] cursor-pointer"
            aria-label="Quay lại"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h2 className="font-['Cinzel',serif] text-xl font-bold text-[#E6E0D2]">
              Giải Đố Chiến Thuật Witcher
            </h2>
            <p className="text-xs text-[#B8B8B8] tabular-nums">
              Đã hoàn thành {solvedCount}/{CURATED_WITCHER_PUZZLES.length} thế cờ thực chiến
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | PuzzleCategory)}
            aria-label="Lọc theo chủ đề"
            className="rounded-lg border border-white/10 bg-[#1C1B18] px-3 py-2 text-xs text-[#E6E0D2]"
          >
            {(Object.keys(CATEGORY_LABELS) as Array<'all' | PuzzleCategory>).map((key) => (
              <option key={key} value={key}>
                {CATEGORY_LABELS[key]}
              </option>
            ))}
          </select>

          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value as 'all' | PuzzleDifficulty)}
            aria-label="Lọc theo độ khó"
            className="rounded-lg border border-white/10 bg-[#1C1B18] px-3 py-2 text-xs text-[#E6E0D2]"
          >
            {(Object.keys(DIFFICULTY_LABELS) as Array<'all' | PuzzleDifficulty>).map((key) => (
              <option key={key} value={key}>
                {DIFFICULTY_LABELS[key]}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Puzzle Stage */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Board Column */}
        <div className="lg:col-span-7 xl:col-span-6">
          <div className="mx-auto max-w-[560px] space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-white/10 bg-[#171614] px-4 py-2.5 text-xs">
              <span className="font-semibold text-[#E6E0D2]">
                {playerTurnColor === 'w'
                  ? 'Lượt Trắng (The Witchers) tìm nước tối ưu'
                  : 'Lượt Đen (The Monsters) tìm nước tối ưu'}
              </span>
              <span className="font-mono text-[#A58A56] tabular-nums">
                Rating {currentPuzzle.rating}
              </span>
            </div>

            <ChessBoard2D
              cells={cells}
              boardTheme={settings.boardTheme}
              pieceMode={settings.pieceMode === '3d' ? '2d' : settings.pieceMode}
              flipped={playerTurnColor === 'b'}
              selectedSquare={selectedSquare}
              legalTargets={legalTargets}
              lastMove={lastMove}
              checkSquare={checkSquare}
              showCoordinates={settings.showCoordinates}
              showLegalMoves={settings.showLegalMoves}
              animationEnabled={settings.animationEnabled}
              disabled={statusState !== 'playing'}
              pendingPromotion={pendingPromotion}
              onSelectPromotion={(promo) => {
                if (!pendingPromotion) return;
                const {from, to} = pendingPromotion;
                setPendingPromotion(null);
                executePuzzleAttempt(from, to, promo);
              }}
              onCancelPromotion={() => setPendingPromotion(null)}
              onSquareClick={handleSquareClick}
              onDropMove={tryMoveOrSelect}
            />
          </div>
        </div>

        {/* Details & Selector Column */}
        <div className="space-y-4 lg:col-span-5 xl:col-span-6">
          <div className="space-y-4 rounded-2xl border border-[#A58A56]/30 bg-[#141311] p-5 text-[#E6E0D2]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[#A58A56]">
                  {CATEGORY_LABELS[currentPuzzle.category]} · {DIFFICULTY_LABELS[currentPuzzle.difficulty]}
                </div>
                <h3 className="mt-1 font-['Cinzel',serif] text-xl font-bold text-[#E6E0D2]">
                  {currentPuzzle.title}
                </h3>
              </div>
              {puzzleProgress[currentPuzzle.id]?.solved && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#A58A56] whitespace-nowrap">
                  <CheckCircle2 className="h-4 w-4" /> Đã giải
                </span>
              )}
            </div>

            <p className="text-xs italic text-[#B8B8B8]">{currentPuzzle.witcherThemeQuote}</p>

            {/* Status Feedback */}
            {statusState === 'solved' && (
              <div className="space-y-2 rounded-xl border border-[#A58A56]/60 bg-[#A58A56]/15 p-4 text-xs text-[#E6E0D2]">
                <div className="flex items-center gap-2 font-bold text-[#A58A56]">
                  <Sparkles className="h-4 w-4" />
                  <span>Chính xác! Thế cờ đã được hóa giải.</span>
                </div>
                <p className="leading-relaxed text-[#E6E0D2]/90">{currentPuzzle.explanation}</p>
              </div>
            )}

            {statusState === 'wrong' && (
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#8F1D1D]/70 bg-[#8F1D1D]/15 p-4 text-xs text-[#F5C2C0]">
                <div className="flex items-center gap-2">
                  <XCircle className="h-4 w-4 shrink-0" />
                  <span>Nước đi chưa tối ưu. Hãy thử lại nước khác!</span>
                </div>
                <button
                  type="button"
                  onClick={() => resetPuzzleState(currentPuzzle)}
                  className="rounded-lg bg-[#8F1D1D] px-3 py-1.5 font-semibold text-white hover:bg-[#A62424] cursor-pointer whitespace-nowrap"
                >
                  Thử lại
                </button>
              </div>
            )}

            {showHint && statusState === 'playing' && (
              <div className="rounded-xl border border-[#A58A56]/40 bg-[#1D1B17] p-3.5 text-xs text-[#E6E0D2]">
                <span className="font-semibold text-[#A58A56]">Gợi ý: </span>
                {currentPuzzle.hint}
              </div>
            )}

            {showSolution && (
              <div className="rounded-xl border border-white/15 bg-[#191815] p-3.5 text-xs space-y-1.5">
                <div className="font-semibold text-[#A58A56]">
                  Lời giải chuẩn (UCI):{' '}
                  <span className="font-mono text-[#E6E0D2]">
                    {currentPuzzle.solutionUci.join(' → ')}
                  </span>
                </div>
                <p className="text-[#B8B8B8] leading-relaxed">{currentPuzzle.explanation}</p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => setShowHint((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#1D1C19] px-3 py-2 text-xs font-medium text-[#E6E0D2] hover:border-[#A58A56] cursor-pointer whitespace-nowrap"
              >
                <Lightbulb className="h-3.5 w-3.5 text-[#A58A56]" />
                <span>{showHint ? 'Ẩn gợi ý' : 'Xem gợi ý'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSolution((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#1D1C19] px-3 py-2 text-xs font-medium text-[#E6E0D2] hover:border-[#A58A56] cursor-pointer whitespace-nowrap"
              >
                <HelpCircle className="h-3.5 w-3.5 text-[#A58A56]" />
                <span>{showSolution ? 'Ẩn lời giải' : 'Xem lời giải'}</span>
              </button>

              <button
                type="button"
                onClick={() => resetPuzzleState(currentPuzzle)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#1D1C19] px-3 py-2 text-xs font-medium text-[#E6E0D2] hover:border-[#A58A56] cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Đặt lại</span>
              </button>

              <button
                type="button"
                onClick={handleNextPuzzle}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#A58A56] px-4 py-2 text-xs font-bold text-[#101010] hover:bg-[#BFA26B] cursor-pointer whitespace-nowrap ml-auto"
              >
                <span>Câu đố tiếp</span>
                <SkipForward className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Puzzle List */}
          <div className="rounded-2xl border border-white/10 bg-[#141311] p-4 text-[#E6E0D2]">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#E6E0D2]">
                <Puzzle className="h-4 w-4 text-[#A58A56]" />
                <span>Danh sách câu đố ({filteredPuzzles.length})</span>
              </div>
            </div>
            <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {filteredPuzzles.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#666666]">
                  Không có câu đố phù hợp với bộ lọc hiện tại.
                </p>
              ) : (
                filteredPuzzles.map((p) => {
                  const active = p.id === currentPuzzle.id;
                  const prog = puzzleProgress[p.id];
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPuzzleId(p.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                        active
                          ? 'border-[#A58A56] bg-[#252119]'
                          : 'border-white/5 bg-[#191815] hover:border-white/20'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-[#E6E0D2]">{p.title}</div>
                        <div className="text-[11px] text-[#B8B8B8]">
                          {CATEGORY_LABELS[p.category]} · {DIFFICULTY_LABELS[p.difficulty]}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono text-[11px] text-[#A58A56] tabular-nums">
                          {p.rating}
                        </span>
                        {prog?.solved && <CheckCircle2 className="h-4 w-4 text-[#A58A56]" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import {useEffect, useMemo, useState} from 'react';
import {Chess} from 'chess.js';
import {
  ArrowLeft,
  BarChart2,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Loader2,
  MessageSquare,
  RotateCw,
  Sparkles,
} from 'lucide-react';
import {auth} from '../../firebase';
import {stockfishService} from '../engine/stockfishService';
import {getBoardCells} from '../logic/chessEngineWrapper';
import {
  AnalyzedPly,
  ChessAnalysisResult,
  ChessGameRecord,
  ChessSettingsPrefs,
  MoveClassification,
} from '../types/chess';
import {ChessBoard2D} from './ChessBoard2D';

interface ChessAnalysisProps {
  game: ChessGameRecord | null;
  games: ChessGameRecord[];
  settings: ChessSettingsPrefs;
  onSelectGame: (game: ChessGameRecord) => void;
  onSaveAccuracy: (gameId: string, whiteAcc: number, blackAcc: number) => void;
  onBack: () => void;
}

const CLASS_LABEL: Record<MoveClassification, {label: string; color: string}> = {
  best: {label: 'Best Move', color: 'text-[#A58A56]'},
  good: {label: 'Good', color: 'text-[#E6E0D2]'},
  inaccuracy: {label: 'Inaccuracy', color: 'text-[#D6A656]'},
  mistake: {label: 'Mistake', color: 'text-[#D97745]'},
  blunder: {label: 'Blunder', color: 'text-[#E05252]'},
};

function formatEvalText(cpWhite: number, mateIn?: number | null): string {
  if (typeof mateIn === 'number' && mateIn !== 0) {
    return mateIn > 0 ? `#${mateIn}` : `-#${Math.abs(mateIn)}`;
  }
  const pawns = cpWhite / 100;
  return `${pawns >= 0 ? '+' : ''}${pawns.toFixed(2)}`;
}

export function ChessAnalysis({
  game,
  games,
  settings,
  onSelectGame,
  onSaveAccuracy,
  onBack,
}: ChessAnalysisProps) {
  const activeGame = game ?? games[0] ?? null;

  const [plyIndex, setPlyIndex] = useState<number>(0);
  const [flipped, setFlipped] = useState<boolean>(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [progress, setProgress] = useState<{done: number; total: number} | null>(null);
  const [analysis, setAnalysis] = useState<ChessAnalysisResult | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  const [ravenLoading, setRavenLoading] = useState(false);
  const [ravenExplanation, setRavenExplanation] = useState<string | null>(null);
  const [ravenError, setRavenError] = useState<string | null>(null);

  useEffect(() => {
    setPlyIndex(activeGame?.moves.length ?? 0);
    setFlipped(activeGame?.playerColor === 'b');
    setAnalysis(null);
    setProgress(null);
    setAnalysisError(null);
    setRavenExplanation(null);
    setRavenError(null);
  }, [activeGame?.id]);

  const fenTimeline = useMemo(() => {
    if (!activeGame) return [];
    const list: Array<{
      ply: number;
      fen: string;
      from?: string;
      to?: string;
      san?: string;
    }> = [{ply: 0, fen: new Chess().fen()}];

    for (let i = 0; i < activeGame.moves.length; i++) {
      const m = activeGame.moves[i];
      list.push({
        ply: i + 1,
        fen: m.fenAfter,
        from: m.from,
        to: m.to,
        san: m.san,
      });
    }
    return list;
  }, [activeGame]);

  const currentFrame = fenTimeline[plyIndex] ?? fenTimeline[0];
  const currentFen = currentFrame?.fen ?? new Chess().fen();

  const cells = useMemo(() => {
    if (!activeGame) return getBoardCells(currentFen, []);
    const sliceMoves = activeGame.moves.slice(0, plyIndex).map((m) => ({
      from: m.from,
      to: m.to,
      promotion: m.uci.length >= 5 ? m.uci[4] : undefined,
    }));
    return getBoardCells(currentFen, sliceMoves);
  }, [activeGame, currentFen, plyIndex]);

  const checkSquare = useMemo(() => {
    const ch = new Chess(currentFen);
    if (!ch.inCheck()) return null;
    const turn = ch.turn();
    return Object.values(cells).find((c) => c.type === 'k' && c.color === turn)?.square ?? null;
  }, [currentFen, cells]);

  const currentAnalyzedPly: AnalyzedPly | null = useMemo(() => {
    if (!analysis || plyIndex === 0) return null;
    return analysis.plies[plyIndex - 1] ?? null;
  }, [analysis, plyIndex]);

  const handleRunAnalysis = async () => {
    if (!activeGame || activeGame.moves.length === 0) return;
    setAnalyzing(true);
    setAnalysisError(null);
    setProgress({done: 0, total: activeGame.moves.length + 1});
    try {
      const result = await stockfishService.analyzeGame(activeGame.moves, (done, total) => {
        setProgress({done, total});
      });
      setAnalysis(result);
      onSaveAccuracy(activeGame.id, result.whiteAccuracy, result.blackAccuracy);
    } catch (err) {
      setAnalysisError(
        err instanceof Error ? err.message : 'Không thể hoàn tất phân tích Stockfish.',
      );
    } finally {
      setAnalyzing(false);
    }
  };

  const handleAskRavenExplain = async () => {
    if (!activeGame || ravenLoading) return;
    setRavenLoading(true);
    setRavenError(null);
    try {
      const token = await auth.currentUser?.getIdToken();
      if (!token) throw new Error('Vui lòng đăng nhập lại để sử dụng Raven AI.');

      const sliceSan = activeGame.moves.slice(0, plyIndex).map((m) => m.san);
      const plyEval = currentAnalyzedPly;
      const promptMsg = plyEval
        ? `Hãy giải thích nước thứ ${plyEval.moveNumber} (${plyEval.san}, phân loại ${plyEval.classification}, mất ${plyEval.winPercentLoss}% winrate). Nước tối ưu Stockfish gợi ý trước đó là ${plyEval.bestMoveSan ?? plyEval.bestMoveUci ?? 'không rõ'}.`
        : currentFrame?.san
          ? `Hãy giải thích ý nghĩa chiến lược của nước đi ${currentFrame.san} ở thế cờ hiện tại.`
          : 'Hãy phân tích thế cờ hiện tại và kế hoạch tốt nhất cho hai bên.';

      const resp = await fetch('/api/chess/raven-chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          mode: 'explain',
          personality: settings.ravenPersonality,
          message: promptMsg,
          gameContext: {
            fen: currentFen,
            pgn: activeGame.pgn,
            historySan: sliceSan,
            turn: new Chess(currentFen).turn(),
            playerColor: activeGame.playerColor,
            mode: activeGame.mode,
            status: 'analysis',
            lastMove: currentFrame?.san ?? null,
            stockfishEvalCpWhite: plyEval ? plyEval.evalAfterCp : null,
            stockfishBestMove: plyEval?.bestMoveSan ?? plyEval?.bestMoveUci ?? null,
          },
        }),
      });

      const data = (await resp.json()) as {reply?: string; error?: string};
      if (!resp.ok || !data.reply) {
        throw new Error(data.error || 'Raven AI chưa thể phân tích thế cờ này.');
      }
      setRavenExplanation(data.reply);
    } catch (err) {
      setRavenError(err instanceof Error ? err.message : 'Lỗi kết nối Raven AI.');
    } finally {
      setRavenLoading(false);
    }
  };

  if (!activeGame) {
    return (
      <div className="space-y-4 rounded-2xl border border-[#A58A56]/30 bg-[#141311] p-8 text-center text-[#E6E0D2]">
        <BarChart2 className="mx-auto h-10 w-10 text-[#A58A56]" />
        <h2 className="font-['Cinzel',serif] text-xl font-bold">Chưa có ván đấu để phân tích</h2>
        <p className="text-xs text-[#B8B8B8]">
          Hãy hoàn thành một ván cờ bất kỳ (AI, Bạn bè, Trực tuyến hoặc Cùng máy) để phân tích chi tiết bằng Stockfish.
        </p>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-lg bg-[#A58A56] px-4 py-2 text-xs font-bold text-[#101010] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Quay lại Raven Chess</span>
        </button>
      </div>
    );
  }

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
              Phân Tích Ván Đấu (Stockfish 19)
            </h2>
            <p className="text-xs text-[#B8B8B8]">
              {activeGame.whiteName} vs {activeGame.blackName} · {activeGame.openingName}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {games.length > 1 && (
            <select
              value={activeGame.id}
              onChange={(e) => {
                const target = games.find((g) => g.id === e.target.value);
                if (target) onSelectGame(target);
              }}
              aria-label="Chọn ván đấu phân tích"
              className="max-w-[230px] rounded-lg border border-white/10 bg-[#1C1B18] px-3 py-2 text-xs text-[#E6E0D2]"
            >
              {games.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.whiteName} vs {g.blackName} ({g.movesCount} nước)
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            disabled={analyzing || activeGame.moves.length === 0}
            onClick={handleRunAnalysis}
            className="inline-flex items-center gap-2 rounded-lg bg-[#A58A56] px-4 py-2 text-xs font-bold text-[#101010] hover:bg-[#BFA26B] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            {analyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            <span>
              {analyzing && progress
                ? `Đang phân tích ${progress.done}/${progress.total}...`
                : analysis
                  ? 'Phân tích lại Stockfish'
                  : 'Chạy phân tích Stockfish'}
            </span>
          </button>
        </div>
      </div>

      {analysisError && (
        <div className="rounded-xl border border-[#8F1D1D]/70 bg-[#8F1D1D]/15 px-4 py-3 text-xs text-[#F5C2C0]">
          {analysisError}
        </div>
      )}

      {/* Main Layout */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Board & Stepper */}
        <div className="space-y-3 lg:col-span-6">
          <div className="mx-auto max-w-[540px] space-y-3">
            <ChessBoard2D
              cells={cells}
              boardTheme={settings.boardTheme}
              pieceMode={settings.pieceMode === '3d' ? '2d' : settings.pieceMode}
              flipped={flipped}
              selectedSquare={null}
              legalTargets={[]}
              lastMove={
                currentFrame?.from && currentFrame?.to
                  ? {from: currentFrame.from, to: currentFrame.to}
                  : null
              }
              checkSquare={checkSquare}
              showCoordinates={settings.showCoordinates}
              showLegalMoves={false}
              animationEnabled={settings.animationEnabled}
              disabled
              onSquareClick={() => undefined}
            />

            {/* Step Controls */}
            <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#171614] px-3 py-2">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setPlyIndex(0)}
                  disabled={plyIndex === 0}
                  aria-label="Về đầu ván"
                  className="rounded-lg p-2 text-[#E6E0D2] hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronsLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPlyIndex((p) => Math.max(0, p - 1))}
                  disabled={plyIndex === 0}
                  aria-label="Nước trước"
                  className="rounded-lg p-2 text-[#E6E0D2] hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPlyIndex((p) => Math.min(fenTimeline.length - 1, p + 1))}
                  disabled={plyIndex >= fenTimeline.length - 1}
                  aria-label="Nước sau"
                  className="rounded-lg p-2 text-[#E6E0D2] hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setPlyIndex(fenTimeline.length - 1)}
                  disabled={plyIndex >= fenTimeline.length - 1}
                  aria-label="Tới cuối ván"
                  className="rounded-lg p-2 text-[#E6E0D2] hover:bg-white/10 disabled:opacity-35 cursor-pointer"
                >
                  <ChevronsRight className="h-4 w-4" />
                </button>
              </div>

              <div className="font-mono text-xs text-[#B8B8B8] tabular-nums">
                Nước {plyIndex}/{fenTimeline.length - 1}
              </div>

              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-2.5 py-1.5 text-xs text-[#E6E0D2] hover:border-[#A58A56] cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5" />
                <span>Xoay</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Accuracy, Eval Graph, Move List & Raven Explain */}
        <div className="space-y-4 lg:col-span-6">
          {/* Accuracy Summary */}
          <div className="rounded-2xl border border-[#A58A56]/30 bg-[#141311] p-5 text-[#E6E0D2]">
            {!analysis ? (
              <div className="space-y-2 text-xs text-[#B8B8B8]">
                <div className="font-semibold text-[#E6E0D2]">
                  Chưa chạy phân tích Stockfish cho ván đấu này
                </div>
                <p>
                  {typeof activeGame.accuracyWhite === 'number' &&
                  typeof activeGame.accuracyBlack === 'number'
                    ? `Độ chính xác đã lưu từ lần phân tích trước: Trắng ${activeGame.accuracyWhite}% · Đen ${activeGame.accuracyBlack}%. Bấm "Chạy phân tích Stockfish" để xem lại biểu đồ từng nước đi.`
                    : 'Bấm "Chạy phân tích Stockfish" ở phía trên để Stockfish 19 đánh giá từng nước đi, vẽ biểu đồ lợi thế và tính độ chính xác thực tế.'}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-white/10 bg-[#1B1A17] p-3">
                    <div className="text-[11px] text-[#B8B8B8]">Độ chính xác · Trắng</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#E6E0D2] tabular-nums">
                      {analysis.whiteAccuracy}%
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#1B1A17] p-3">
                    <div className="text-[11px] text-[#B8B8B8]">Độ chính xác · Đen</div>
                    <div className="mt-1 font-mono text-2xl font-bold text-[#A58A56] tabular-nums">
                      {analysis.blackAccuracy}%
                    </div>
                  </div>
                </div>

                {/* Evaluation SVG Graph */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px] text-[#B8B8B8]">
                    <span>Biểu đồ lợi thế (Trắng trên / Đen dưới)</span>
                    {currentAnalyzedPly && (
                      <span className="font-mono text-[#A58A56] tabular-nums">
                        Eval: {formatEvalText(currentAnalyzedPly.evalAfterCp, currentAnalyzedPly.mateIn)}
                      </span>
                    )}
                  </div>
                  <svg
                    viewBox="0 0 400 90"
                    className="h-24 w-full rounded-lg border border-white/10 bg-[#101010]"
                  >
                    <line x1="0" y1="45" x2="400" y2="45" stroke="#666666" strokeDasharray="3 3" strokeWidth="1" />
                    {analysis.plies.length > 0 && (() => {
                      const pts = [
                        {x: 0, cp: analysis.plies[0].evalBeforeCp},
                        ...analysis.plies.map((p, i) => ({
                          x: ((i + 1) / analysis.plies.length) * 400,
                          cp: p.evalAfterCp,
                        })),
                      ];
                      const mapY = (cp: number) => {
                        const clamped = Math.max(-1000, Math.min(1000, cp));
                        return 45 - (clamped / 1000) * 38;
                      };
                      const polyline = pts.map((pt) => `${pt.x.toFixed(1)},${mapY(pt.cp).toFixed(1)}`).join(' ');
                      const cursorX = (plyIndex / analysis.plies.length) * 400;
                      return (
                        <>
                          <polyline
                            fill="none"
                            stroke="#A58A56"
                            strokeWidth="2"
                            points={polyline}
                          />
                          <line x1={cursorX} y1="0" x2={cursorX} y2="90" stroke="#E6E0D2" strokeWidth="1.5" />
                        </>
                      );
                    })()}
                  </svg>
                </div>

                {/* Classification Summary */}
                <div className="grid grid-cols-5 gap-1.5 text-center text-[11px]">
                  {(['best', 'good', 'inaccuracy', 'mistake', 'blunder'] as MoveClassification[]).map(
                    (cls) => (
                      <div key={cls} className="rounded-lg border border-white/10 bg-[#181714] p-2">
                        <div className={`font-semibold ${CLASS_LABEL[cls].color}`}>
                          {CLASS_LABEL[cls].label}
                        </div>
                        <div className="mt-0.5 font-mono text-[#E6E0D2] tabular-nums">
                          {analysis.summaryCounts.white[cls]} / {analysis.summaryCounts.black[cls]}
                        </div>
                      </div>
                    ),
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Current Ply Diagnostic + Ask Raven */}
          <div className="space-y-3 rounded-2xl border border-white/10 bg-[#141311] p-4 text-[#E6E0D2]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs">
                {currentAnalyzedPly ? (
                  <div className="space-y-0.5">
                    <span className="font-mono font-bold text-[#E6E0D2]">
                      {currentAnalyzedPly.moveNumber}.
                      {currentAnalyzedPly.color === 'b' ? '..' : ''} {currentAnalyzedPly.san}
                    </span>{' '}
                    <span className={`font-semibold ${CLASS_LABEL[currentAnalyzedPly.classification].color}`}>
                      ({CLASS_LABEL[currentAnalyzedPly.classification].label})
                    </span>
                    {currentAnalyzedPly.bestMoveSan &&
                      currentAnalyzedPly.bestMoveSan !== currentAnalyzedPly.san && (
                        <div className="text-[11px] text-[#B8B8B8]">
                          Gợi ý tốt nhất: <span className="font-mono text-[#A58A56]">{currentAnalyzedPly.bestMoveSan}</span>
                        </div>
                      )}
                  </div>
                ) : (
                  <span className="text-[#B8B8B8]">
                    {currentFrame?.san ? `Nước hiện tại: ${currentFrame.san}` : 'Vị trí khởi đầu bàn cờ'}
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={ravenLoading}
                onClick={handleAskRavenExplain}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#A58A56]/50 bg-[#221E17] px-3 py-1.5 text-xs font-semibold text-[#E6E0D2] hover:border-[#A58A56] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                {ravenLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#A58A56]" />
                ) : (
                  <MessageSquare className="h-3.5 w-3.5 text-[#A58A56]" />
                )}
                <span>Hỏi Raven giải thích nước này</span>
              </button>
            </div>

            {ravenError && (
              <p className="text-xs text-[#F5C2C0]">{ravenError}</p>
            )}

            {ravenExplanation && (
              <div className="rounded-xl border border-[#A58A56]/30 bg-[#1B1915] p-3 text-xs leading-relaxed text-[#E6E0D2] whitespace-pre-wrap">
                {ravenExplanation}
              </div>
            )}
          </div>

          {/* Clickable Moves Grid */}
          <div className="rounded-2xl border border-white/10 bg-[#141311] p-4">
            <div className="mb-2 text-xs font-semibold text-[#B8B8B8]">Danh sách nước đi</div>
            <div className="grid max-h-56 grid-cols-2 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-3">
              {activeGame.moves.map((m, idx) => {
                const plyNum = idx + 1;
                const analyzed = analysis?.plies[idx];
                const isSelected = plyIndex === plyNum;
                return (
                  <button
                    key={`${plyNum}-${m.uci}`}
                    type="button"
                    onClick={() => setPlyIndex(plyNum)}
                    className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 font-mono text-xs cursor-pointer ${
                      isSelected
                        ? 'border-[#A58A56] bg-[#29241B] text-[#E6E0D2]'
                        : 'border-white/5 bg-[#191815] text-[#B8B8B8] hover:border-white/20'
                    }`}
                  >
                    <span>
                      {Math.floor(idx / 2) + 1}
                      {idx % 2 === 0 ? '.' : '...'} {m.san}
                    </span>
                    {analyzed && (
                      <span className={`text-[10px] ${CLASS_LABEL[analyzed.classification].color}`}>
                        {analyzed.classification.slice(0, 3).toUpperCase()}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

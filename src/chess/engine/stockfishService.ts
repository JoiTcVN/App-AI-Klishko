import {Chess, Square} from 'chess.js';
import {AI_DIFFICULTY_TIERS} from '../assets/witcherPieceManifest';
import {detectOpeningName} from '../logic/chessEngineWrapper';
import {
  AiDifficultyId,
  AiDifficultyTier,
  AnalyzedPly,
  ChessAnalysisResult,
  MoveClassification,
  PieceColor,
  PieceType,
} from '../types/chess';

export interface StockfishLineEval {
  multipv: number;
  depth: number;
  cpWhite: number; // White perspective centipawns
  mateWhite: number | null; // White perspective mate-in-N (+ White mates, - Black mates)
  bestMoveUci: string;
  pv: string[];
}

export interface StockfishSearchResult {
  bestMoveUci: string;
  lines: StockfishLineEval[];
  topEvalCpWhite: number;
  topMateWhite: number | null;
}

function cpToWhiteWinPercent(cpWhite: number): number {
  const clamped = Math.max(-2000, Math.min(2000, cpWhite));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * clamped)) - 1);
}

function moveAccuracyFromWinLoss(winLoss: number): number {
  const loss = Math.max(0, winLoss);
  const raw = 103.1668 * Math.exp(-0.04354 * loss) - 3.1669;
  return Math.max(0, Math.min(100, raw));
}

function classifyWinLoss(winLoss: number, isBestMove: boolean): MoveClassification {
  if (isBestMove || winLoss <= 1.2) return 'best';
  if (winLoss <= 4.5) return 'good';
  if (winLoss <= 10.0) return 'inaccuracy';
  if (winLoss <= 20.0) return 'mistake';
  return 'blunder';
}

function uciToSanSafe(fen: string, uci: string): string | undefined {
  if (!uci || uci.length < 4) return undefined;
  try {
    const ch = new Chess(fen);
    const mv = ch.move({
      from: uci.slice(0, 2) as Square,
      to: uci.slice(2, 4) as Square,
      promotion: uci.length >= 5 ? (uci[4] as PieceType) : undefined,
    });
    return mv?.san;
  } catch {
    return undefined;
  }
}

class StockfishEngineClient {
  private worker: Worker | null = null;
  private readyPromise: Promise<void> | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  private messageListeners = new Set<(line: string) => void>();

  private async ensureReady(): Promise<void> {
    if (this.readyPromise) return this.readyPromise;
    if (typeof window === 'undefined' || typeof Worker === 'undefined') {
      throw new Error('Stockfish Web Worker không khả dụng ngoài trình duyệt.');
    }

    this.readyPromise = new Promise<void>((resolve, reject) => {
      const startWorker = (scriptUrl: string, allowFallback: boolean) => {
        try {
          const worker = new Worker(scriptUrl);
          this.worker = worker;
          let initialized = false;
          let uciOk = false;

          const timeout = window.setTimeout(() => {
            if (!initialized) {
              worker.terminate();
              this.worker = null;
              if (allowFallback) {
                startWorker('/stockfish/stockfish-19-asm.js', false);
              } else {
                this.readyPromise = null;
                reject(new Error('Hết thời gian khởi tạo Stockfish engine.'));
              }
            }
          }, 12000);

          worker.onmessage = (ev) => {
            const raw = typeof ev.data === 'string' ? ev.data : String(ev.data ?? '');
            const lines = raw.split(/\r?\n/).filter(Boolean);
            for (const line of lines) {
              if (!initialized) {
                if (line.trim() === 'uciok') {
                  uciOk = true;
                  worker.postMessage('isready');
                } else if (line.trim() === 'readyok' && uciOk) {
                  initialized = true;
                  window.clearTimeout(timeout);
                  resolve();
                }
              }
              this.messageListeners.forEach((fn) => fn(line));
            }
          };

          worker.onerror = () => {
            if (!initialized) {
              window.clearTimeout(timeout);
              worker.terminate();
              this.worker = null;
              if (allowFallback) {
                startWorker('/stockfish/stockfish-19-asm.js', false);
              } else {
                this.readyPromise = null;
                reject(new Error('Không thể tải Stockfish WebAssembly Worker.'));
              }
            }
          };

          worker.postMessage('uci');
        } catch (err) {
          if (allowFallback) {
            startWorker('/stockfish/stockfish-19-asm.js', false);
          } else {
            this.readyPromise = null;
            reject(err);
          }
        }
      };

      startWorker('/stockfish/stockfish-19-lite-single.js', true);
    });

    return this.readyPromise;
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private runSearch(options: {
    fen: string;
    skillLevel: number;
    depth: number;
    movetimeMs: number;
    multiPv: number;
  }): Promise<StockfishSearchResult> {
    return this.enqueue(async () => {
      await this.ensureReady();
      const worker = this.worker;
      if (!worker) throw new Error('Stockfish worker chưa sẵn sàng.');

      const chess = new Chess(options.fen);
      const sideToMove = chess.turn();
      const sign = sideToMove === 'w' ? 1 : -1;

      return new Promise<StockfishSearchResult>((resolve, reject) => {
        const pvMap = new Map<number, StockfishLineEval>();
        let finished = false;

        const timer = window.setTimeout(() => {
          if (!finished) {
            worker.postMessage('stop');
          }
        }, Math.max(2500, options.movetimeMs + 3000));

        const hardAbort = window.setTimeout(() => {
          if (!finished) {
            finished = true;
            this.messageListeners.delete(onLine);
            reject(new Error('Stockfish timeout'));
          }
        }, Math.max(6000, options.movetimeMs + 6000));

        const onLine = (line: string) => {
          if (finished) return;
          if (line.startsWith('info ') && line.includes(' pv ')) {
            const depthMatch = line.match(/\bdepth (\d+)/);
            const multipvMatch = line.match(/\bmultipv (\d+)/);
            const cpMatch = line.match(/\bscore cp (-?\d+)/);
            const mateMatch = line.match(/\bscore mate (-?\d+)/);
            const pvMatch = line.match(/\bpv (.+)$/);

            const depth = depthMatch ? Number(depthMatch[1]) : 1;
            const multipv = multipvMatch ? Number(multipvMatch[1]) : 1;
            const pv = pvMatch ? pvMatch[1].trim().split(/\s+/) : [];
            const bestMoveUci = pv[0] ?? '';

            let cpWhite = 0;
            let mateWhite: number | null = null;
            if (mateMatch) {
              const rawMate = Number(mateMatch[1]);
              mateWhite = rawMate * sign;
              cpWhite = mateWhite > 0 ? 10000 - Math.abs(mateWhite) * 10 : -10000 + Math.abs(mateWhite) * 10;
            } else if (cpMatch) {
              cpWhite = Number(cpMatch[1]) * sign;
            }

            if (bestMoveUci) {
              pvMap.set(multipv, {
                multipv,
                depth,
                cpWhite,
                mateWhite,
                bestMoveUci,
                pv,
              });
            }
          } else if (line.startsWith('bestmove ')) {
            finished = true;
            window.clearTimeout(timer);
            window.clearTimeout(hardAbort);
            this.messageListeners.delete(onLine);

            const parts = line.trim().split(/\s+/);
            const bestMove = parts[1] && parts[1] !== '(none)' ? parts[1] : '';
            const lines = Array.from(pvMap.values()).sort((a, b) => a.multipv - b.multipv);
            const top = lines[0];

            resolve({
              bestMoveUci: bestMove || top?.bestMoveUci || '',
              lines,
              topEvalCpWhite: top?.cpWhite ?? 0,
              topMateWhite: top?.mateWhite ?? null,
            });
          }
        };

        this.messageListeners.add(onLine);
        worker.postMessage(`setoption name Skill Level value ${Math.max(0, Math.min(20, options.skillLevel))}`);
        worker.postMessage(`setoption name MultiPV value ${Math.max(1, Math.min(5, options.multiPv))}`);
        worker.postMessage(`position fen ${options.fen}`);
        worker.postMessage(`go depth ${options.depth} movetime ${options.movetimeMs}`);
      });
    });
  }

  async getBestMoveForDifficulty(
    fen: string,
    difficultyId: AiDifficultyId,
  ): Promise<{moveUci: string; tier: AiDifficultyTier; evalCpWhite: number; mateWhite: number | null}> {
    const tier =
      AI_DIFFICULTY_TIERS.find((t) => t.id === difficultyId) ??
      AI_DIFFICULTY_TIERS.find((t) => t.id === 'intermediate')!;

    const search = await this.runSearch({
      fen,
      skillLevel: tier.skillLevel,
      depth: tier.depth,
      movetimeMs: tier.movetimeMs,
      multiPv: tier.multiPv,
    });

    const chess = new Chess(fen);
    const legalMoves = chess.moves({verbose: true});
    if (legalMoves.length === 0) {
      return {
        moveUci: '',
        tier,
        evalCpWhite: search.topEvalCpWhite,
        mateWhite: search.topMateWhite,
      };
    }

    // Calibrated MultiPV human-like move selection for lower ELO tiers
    let chosenUci = search.bestMoveUci;
    if (tier.multiPv > 1 && search.lines.length > 1) {
      const side = chess.turn();
      // Score each candidate from side-to-move perspective
      const scored = search.lines.map((line, idx) => {
        const sideCp = side === 'w' ? line.cpWhite : -line.cpWhite;
        return {line, sideCp, idx};
      });

      const topCp = scored[0].sideCp;
      // Temperature scales inversely with ELO so 400 ELO spreads heavily while 1400 ELO favors top 1-2
      const temperature = Math.max(40, (1650 - tier.elo) * 0.28);
      const weights = scored.map((entry) => {
        const diff = Math.max(-600, entry.sideCp - topCp);
        return Math.exp(diff / temperature);
      });
      const total = weights.reduce((a, b) => a + b, 0);
      let roll = Math.random() * total;
      for (let i = 0; i < scored.length; i++) {
        roll -= weights[i];
        if (roll <= 0) {
          chosenUci = scored[i].line.bestMoveUci;
          break;
        }
      }
    }

    // Safety check against chess.js legal moves
    const valid = legalMoves.some(
      (m) => `${m.from}${m.to}${m.promotion ?? ''}` === chosenUci,
    );
    if (!valid) {
      chosenUci = search.bestMoveUci;
      const validFallback = legalMoves.some(
        (m) => `${m.from}${m.to}${m.promotion ?? ''}` === chosenUci,
      );
      if (!validFallback) {
        const rnd = legalMoves[0];
        chosenUci = `${rnd.from}${rnd.to}${rnd.promotion ?? ''}`;
      }
    }

    return {
      moveUci: chosenUci,
      tier,
      evalCpWhite: search.topEvalCpWhite,
      mateWhite: search.topMateWhite,
    };
  }

  async evaluatePosition(
    fen: string,
    depth = 10,
    movetimeMs = 450,
  ): Promise<StockfishSearchResult> {
    return this.runSearch({
      fen,
      skillLevel: 20,
      depth,
      movetimeMs,
      multiPv: 1,
    });
  }

  async analyzeGame(
    moves: Array<{san: string; uci: string; from: string; to: string; fenAfter: string}>,
    onProgress?: (done: number, total: number) => void,
    initialFen?: string,
  ): Promise<ChessAnalysisResult> {
    const chess = initialFen ? new Chess(initialFen) : new Chess();
    const fenTimeline: Array<{
      fenBefore: string;
      fenAfter: string;
      san: string;
      uci: string;
      color: PieceColor;
      moveNumber: number;
      ply: number;
    }> = [];

    for (let i = 0; i < moves.length; i++) {
      const fenBefore = chess.fen();
      const color = chess.turn();
      const moveNumber = Math.floor(i / 2) + 1;
      const m = moves[i];
      try {
        chess.move({
          from: m.from as Square,
          to: m.to as Square,
          promotion: m.uci.length >= 5 ? (m.uci[4] as PieceType) : undefined,
        });
      } catch {
        break;
      }
      fenTimeline.push({
        fenBefore,
        fenAfter: chess.fen(),
        san: m.san,
        uci: m.uci,
        color,
        moveNumber,
        ply: i + 1,
      });
    }

    const totalEvals = fenTimeline.length + 1;
    const evals: Array<{cpWhite: number; mateWhite: number | null; bestMoveUci: string}> = [];

    // Evaluate starting position and every resulting FEN
    const allFens = [
      initialFen ?? new Chess().fen(),
      ...fenTimeline.map((item) => item.fenAfter),
    ];

    for (let i = 0; i < allFens.length; i++) {
      const ch = new Chess(allFens[i]);
      if (ch.isCheckmate()) {
        const winnerIsWhite = ch.turn() === 'b';
        evals.push({
          cpWhite: winnerIsWhite ? 10000 : -10000,
          mateWhite: winnerIsWhite ? 0 : -0,
          bestMoveUci: '',
        });
      } else if (ch.isDraw()) {
        evals.push({cpWhite: 0, mateWhite: null, bestMoveUci: ''});
      } else {
        const res = await this.evaluatePosition(allFens[i], 9, 260);
        evals.push({
          cpWhite: res.topEvalCpWhite,
          mateWhite: res.topMateWhite,
          bestMoveUci: res.bestMoveUci,
        });
      }
      onProgress?.(i + 1, totalEvals);
    }

    const plies: AnalyzedPly[] = [];
    const whiteAccList: number[] = [];
    const blackAccList: number[] = [];
    const emptyCounts = (): Record<MoveClassification, number> => ({
      best: 0,
      good: 0,
      inaccuracy: 0,
      mistake: 0,
      blunder: 0,
    });
    const summaryCounts = {
      white: emptyCounts(),
      black: emptyCounts(),
    };

    for (let i = 0; i < fenTimeline.length; i++) {
      const item = fenTimeline[i];
      const before = evals[i];
      const after = evals[i + 1];

      const whiteWinBefore = cpToWhiteWinPercent(before.cpWhite);
      const whiteWinAfter = cpToWhiteWinPercent(after.cpWhite);

      const moverWinBefore = item.color === 'w' ? whiteWinBefore : 100 - whiteWinBefore;
      const moverWinAfter = item.color === 'w' ? whiteWinAfter : 100 - whiteWinAfter;
      const winPercentLoss = Math.max(0, Number((moverWinBefore - moverWinAfter).toFixed(2)));
      const isBest = before.bestMoveUci === item.uci;
      const classification = classifyWinLoss(winPercentLoss, isBest);
      const plyAcc = moveAccuracyFromWinLoss(winPercentLoss);

      if (item.color === 'w') {
        whiteAccList.push(plyAcc);
        summaryCounts.white[classification] += 1;
      } else {
        blackAccList.push(plyAcc);
        summaryCounts.black[classification] += 1;
      }

      plies.push({
        ply: item.ply,
        moveNumber: item.moveNumber,
        color: item.color,
        san: item.san,
        uci: item.uci,
        fenBefore: item.fenBefore,
        fenAfter: item.fenAfter,
        evalBeforeCp: before.cpWhite,
        evalAfterCp: after.cpWhite,
        mateIn: after.mateWhite,
        bestMoveUci: before.bestMoveUci,
        bestMoveSan: uciToSanSafe(item.fenBefore, before.bestMoveUci),
        winPercentLoss,
        classification,
      });
    }

    const avg = (arr: number[]) =>
      arr.length > 0 ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(1)) : 0;

    return {
      plies,
      whiteAccuracy: avg(whiteAccList),
      blackAccuracy: avg(blackAccList),
      summaryCounts,
      openingName: detectOpeningName(fenTimeline.map((f) => f.san)),
      completedAt: new Date().toISOString(),
    };
  }
}

export const stockfishService = new StockfishEngineClient();

import {lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Chess, Square} from 'chess.js';
import {
  ArrowLeft,
  BarChart2,
  Check,
  Copy,
  Download,
  Flag,
  Handshake,
  Loader2,
  MessageSquare,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {auth} from '../../firebase';
import {AI_DIFFICULTY_TIERS} from '../assets/witcherPieceManifest';
import {stockfishService} from '../engine/stockfishService';
import {
  detectOpeningName,
  getBoardCells,
  getCapturedPiecesFromFen,
  getGameOutcomeFromChess,
  uciToMoveParts,
} from '../logic/chessEngineWrapper';
import {chessSocketClient} from '../multiplayer/chessSocketClient';
import {WitcherPieceSvg} from '../pieces/WitcherPieceSvg';
import {
  AiDifficultyId,
  ChessGameMode,
  ChessGameRecord,
  ChessMoveRecord,
  ChessSettingsPrefs,
  GameEndReason,
  GameOutcome,
  MultiplayerRoomState,
  PieceColor,
  PieceRenderMode,
  PieceType,
  RavenChatMessage,
  RavenPersonalityId,
  TimeControlConfig,
} from '../types/chess';
import {chessSound} from '../utils/soundEffects';
import {ChessBoard2D} from './ChessBoard2D';
import {ChessClock} from './ChessClock';
import {RavenChatPanel} from './RavenChatPanel';

const LazyChessBoard3D = lazy(() =>
  import('../pieces/ChessBoard3D').then((m) => ({default: m.ChessBoard3D})),
);

interface ChessGameViewProps {
  mode: ChessGameMode;
  playerUid: string;
  playerDisplayName: string;
  playerElo: number;
  aiDifficultyId?: AiDifficultyId;
  initialPlayerColor?: PieceColor;
  timeControl: TimeControlConfig;
  initialRoom?: MultiplayerRoomState | null;
  settings: ChessSettingsPrefs;
  onUpdateSettings: (partial: Partial<ChessSettingsPrefs>) => void;
  onGameFinished: (game: Omit<ChessGameRecord, 'createdAt' | 'updatedAt'>, eloDelta?: number) => void;
  onOpenAnalysis: (game: ChessGameRecord) => void;
  onExit: () => void;
}

const END_REASON_VI: Record<GameEndReason, string> = {
  checkmate: 'Chiếu hết (Checkmate)',
  resignation: 'Xin thua (Resignation)',
  timeout: 'Hết giờ (Timeout)',
  stalemate: 'Hòa cờ (Stalemate)',
  threefold_repetition: 'Hòa do lặp thế 3 lần',
  insufficient_material: 'Hòa do thiếu lực lượng chiếu hết',
  fifty_move_rule: 'Hòa theo luật 50 nước',
  agreement: 'Thỏa thuận hòa',
  abandoned: 'Rời trận',
};

export function ChessGameView({
  mode,
  playerUid,
  playerDisplayName,
  playerElo,
  aiDifficultyId = 'intermediate',
  initialPlayerColor = 'w',
  timeControl,
  initialRoom = null,
  settings,
  onUpdateSettings,
  onGameFinished,
  onOpenAnalysis,
  onExit,
}: ChessGameViewProps) {
  const isOnline =
    mode === 'friend' ||
    mode === 'matchmaking_quick' ||
    mode === 'matchmaking_ranked' ||
    mode === 'matchmaking_casual' ||
    mode === 'matchmaking_custom';
  const isRanked = mode === 'matchmaking_ranked';

  const [roomState, setRoomState] = useState<MultiplayerRoomState | null>(initialRoom);
  const chessRef = useRef<Chess>(new Chess(initialRoom?.fen));
  const [fen, setFen] = useState<string>(initialRoom?.fen ?? chessRef.current.fen());
  const [moves, setMoves] = useState<ChessMoveRecord[]>(initialRoom?.moves ?? []);
  const [flipped, setFlipped] = useState<boolean>(
    isOnline
      ? initialRoom?.players.b?.uid === playerUid
      : mode === 'ai'
        ? initialPlayerColor === 'b'
        : false,
  );
  const [selectedSquare, setSelectedSquare] = useState<string | null>(null);
  const [pendingPromotion, setPendingPromotion] = useState<{
    from: string;
    to: string;
    color: PieceColor;
  } | null>(null);

  const [paused, setPaused] = useState(false);
  const [aiThinking, setAiThinking] = useState(false);
  const [localOutcome, setLocalOutcome] = useState<{
    winner: GameOutcome;
    reason: GameEndReason;
  } | null>(null);

  // Clocks (ms)
  const [whiteTimeMs, setWhiteTimeMs] = useState<number>(
    initialRoom ? initialRoom.whiteTimeMs : timeControl.initialSeconds * 1000,
  );
  const [blackTimeMs, setBlackTimeMs] = useState<number>(
    initialRoom ? initialRoom.blackTimeMs : timeControl.initialSeconds * 1000,
  );
  const gameStartMsRef = useRef<number>(Date.now());
  const savedFinishedRef = useRef<boolean>(false);
  const [savedGameObj, setSavedGameObj] = useState<ChessGameRecord | null>(null);

  // UI Helpers
  const [copiedKey, setCopiedKey] = useState<'fen' | 'pgn' | 'link' | null>(null);
  const [mobileRavenOpen, setMobileRavenOpen] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  // Raven AI Chat
  const [ravenMessages, setRavenMessages] = useState<RavenChatMessage[]>([]);
  const [ravenLoading, setRavenLoading] = useState(false);
  const [ravenError, setRavenError] = useState<string | null>(null);
  const lastCommentaryMoveCountRef = useRef<number>(0);

  const aiTier = useMemo(
    () => AI_DIFFICULTY_TIERS.find((t) => t.id === aiDifficultyId) ?? AI_DIFFICULTY_TIERS[4],
    [aiDifficultyId],
  );

  // Determine player color for this client
  const myColor: PieceColor | null = useMemo(() => {
    if (isOnline && roomState) {
      if (roomState.players.w?.uid === playerUid) return 'w';
      if (roomState.players.b?.uid === playerUid) return 'b';
      return null;
    }
    if (mode === 'ai') return initialPlayerColor;
    return null; // Local allows moving both sides
  }, [isOnline, roomState, playerUid, mode, initialPlayerColor]);

  const effectiveTimeControl = roomState?.timeControl ?? timeControl;
  const isUnlimited = effectiveTimeControl.initialSeconds === 0;

  const activeOutcome = useMemo(() => {
    if (isOnline && roomState?.status === 'finished' && roomState.winner && roomState.endReason) {
      return {winner: roomState.winner, reason: roomState.endReason};
    }
    return localOutcome;
  }, [isOnline, roomState, localOutcome]);

  const isGameOver = Boolean(activeOutcome);
  const activeTurn: PieceColor = isOnline && roomState ? roomState.turn : chessRef.current.turn();

  // Sync sound engine preferences
  useEffect(() => {
    chessSound.enabled = settings.soundEnabled;
    chessSound.volume = settings.soundVolume;
  }, [settings.soundEnabled, settings.soundVolume]);

  useEffect(() => {
    chessSound.playGameStart();
  }, []);

  // Sync Socket.IO room updates in online mode
  useEffect(() => {
    if (!isOnline || !roomState?.roomId) return;
    const socket = chessSocketClient.getSocket();
    if (!socket) return;

    const handleRoomState = (next: MultiplayerRoomState) => {
      if (next.roomId !== roomState.roomId) return;
      const prevLen = moves.length;
      setRoomState(next);
      chessRef.current = new Chess(next.fen);
      setFen(next.fen);
      setMoves(next.moves);
      setWhiteTimeMs(next.whiteTimeMs);
      setBlackTimeMs(next.blackTimeMs);
      setSelectedSquare(null);

      if (next.players.b?.uid === playerUid) setFlipped(true);
      else if (next.players.w?.uid === playerUid) setFlipped(false);

      if (next.moves.length === 0 && prevLen > 0) {
        // Rematch reset
        savedFinishedRef.current = false;
        setSavedGameObj(null);
        chessSound.playGameStart();
      } else if (next.moves.length > prevLen) {
        const last = next.moves[next.moves.length - 1];
        if (last.isCheckmate || next.status === 'finished') {
          if (next.winner === 'draw') chessSound.playDraw();
          else if ((next.winner === 'white_win' && next.players.w?.uid === playerUid) || (next.winner === 'black_win' && next.players.b?.uid === playerUid)) {
            chessSound.playVictory();
          } else {
            chessSound.playDefeat();
          }
        } else if (last.isCheck) chessSound.playCheck();
        else if (last.captured) chessSound.playCapture();
        else if (last.san.startsWith('O-O')) chessSound.playCastle();
        else chessSound.playMove();
      }
    };

    socket.on('room:state', handleRoomState);
    return () => {
      socket.off('room:state', handleRoomState);
    };
  }, [isOnline, roomState?.roomId, moves.length, playerUid]);

  // Persist finished game once
  useEffect(() => {
    if (!activeOutcome || savedFinishedRef.current) return;
    savedFinishedRef.current = true;

    const pColor: PieceColor = myColor ?? 'w';
    const whiteName = isOnline
      ? roomState?.players.w?.displayName || 'White'
      : mode === 'ai'
        ? initialPlayerColor === 'w'
          ? playerDisplayName
          : `Stockfish ${aiTier.label}`
        : 'Người chơi Trắng';
    const blackName = isOnline
      ? roomState?.players.b?.displayName || 'Black'
      : mode === 'ai'
        ? initialPlayerColor === 'b'
          ? playerDisplayName
          : `Stockfish ${aiTier.label}`
        : 'Người chơi Đen';
    const whiteElo = isOnline
      ? roomState?.players.w?.elo || 1200
      : mode === 'ai'
        ? initialPlayerColor === 'w'
          ? playerElo
          : aiTier.elo
        : playerElo;
    const blackElo = isOnline
      ? roomState?.players.b?.elo || 1200
      : mode === 'ai'
        ? initialPlayerColor === 'b'
          ? playerElo
          : aiTier.elo
        : playerElo;

    const eloDelta =
      isOnline && roomState?.eloDelta && myColor
        ? roomState.eloDelta[myColor]
        : undefined;

    const gameId = `chess-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const record: Omit<ChessGameRecord, 'createdAt' | 'updatedAt'> = {
      id: gameId,
      uid: playerUid,
      mode,
      playerColor: pColor,
      whiteName,
      blackName,
      whiteElo,
      blackElo,
      result: activeOutcome.winner,
      reason: activeOutcome.reason,
      pgn: chessRef.current.pgn() || moves.map((m) => m.san).join(' '),
      finalFen: fen,
      openingName: detectOpeningName(moves.map((m) => m.san)),
      timeControlLabel: effectiveTimeControl.label,
      movesCount: moves.length,
      durationSec: Math.max(1, Math.round((Date.now() - gameStartMsRef.current) / 1000)),
      eloBefore: typeof eloDelta === 'number' ? playerElo : undefined,
      eloAfter: typeof eloDelta === 'number' ? Math.max(100, playerElo + eloDelta) : undefined,
      accuracyWhite: null,
      accuracyBlack: null,
      moves: moves.map((m) => ({
        san: m.san,
        uci: m.uci,
        from: m.from,
        to: m.to,
        fenAfter: m.fenAfter,
      })),
    };

    const fullLocalRecord: ChessGameRecord = {
      ...record,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setSavedGameObj(fullLocalRecord);
    onGameFinished(record, eloDelta);
  }, [
    activeOutcome,
    aiTier,
    effectiveTimeControl.label,
    fen,
    initialPlayerColor,
    isOnline,
    mode,
    moves,
    myColor,
    onGameFinished,
    playerDisplayName,
    playerElo,
    playerUid,
    roomState,
  ]);

  // Countdown clock ticker
  useEffect(() => {
    if (isUnlimited || paused || isGameOver || moves.length === 0) return;
    if (isOnline && roomState?.status !== 'active') return;

    const interval = window.setInterval(() => {
      if (activeTurn === 'w') {
        setWhiteTimeMs((prev) => {
          const next = Math.max(0, prev - 250);
          if (next === 0 && !isOnline) {
            setLocalOutcome({winner: 'black_win', reason: 'timeout'});
            chessSound.playDefeat();
          }
          return next;
        });
      } else {
        setBlackTimeMs((prev) => {
          const next = Math.max(0, prev - 250);
          if (next === 0 && !isOnline) {
            setLocalOutcome({winner: 'white_win', reason: 'timeout'});
            chessSound.playDefeat();
          }
          return next;
        });
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [activeTurn, isGameOver, isOnline, isUnlimited, moves.length, paused, roomState?.status]);

  // Trigger Raven AI chat or auto-commentary
  const askRaven = useCallback(
    async (
      reqMode: 'chat' | 'commentary' | 'explain',
      userText?: string,
      personalityOverride?: RavenPersonalityId,
    ) => {
      const user = auth.currentUser;
      if (!user) return;
      const personality = personalityOverride ?? settings.ravenPersonality;

      if (reqMode !== 'commentary' && userText) {
        setRavenMessages((prev) => [
          ...prev,
          {
            id: `u-${Date.now()}`,
            role: 'user',
            text: userText,
            personality,
            timestamp: new Date().toISOString(),
          },
        ]);
      }

      setRavenLoading(true);
      setRavenError(null);
      try {
        const token = await user.getIdToken();
        const lastSan = moves.length > 0 ? moves[moves.length - 1].san : null;
        const resp = await fetch('/api/chess/raven-chat', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            mode: reqMode,
            personality,
            message: userText,
            gameContext: {
              fen: chessRef.current.fen(),
              pgn: chessRef.current.pgn(),
              historySan: moves.map((m) => m.san),
              turn: chessRef.current.turn(),
              playerColor: myColor ?? undefined,
              aiColor: mode === 'ai' ? (initialPlayerColor === 'w' ? 'b' : 'w') : undefined,
              aiElo: mode === 'ai' ? aiTier.elo : undefined,
              mode,
              status: isGameOver ? 'finished' : 'active',
              lastMove: lastSan,
            },
          }),
        });
        const data = (await resp.json()) as {reply?: string; modelUsed?: string; error?: string};
        if (!resp.ok || !data.reply) {
          throw new Error(data.error || 'Raven không phản hồi.');
        }
        setRavenMessages((prev) => [
          ...prev,
          {
            id: `r-${Date.now()}`,
            role: 'raven',
            text: data.reply!,
            personality,
            timestamp: new Date().toISOString(),
            isCommentary: reqMode === 'commentary',
            modelUsed: data.modelUsed,
          },
        ]);
      } catch (err) {
        if (reqMode !== 'commentary') {
          setRavenError(err instanceof Error ? err.message : 'Lỗi kết nối Raven AI.');
        }
      } finally {
        setRavenLoading(false);
      }
    },
    [aiTier.elo, initialPlayerColor, isGameOver, mode, moves, myColor, settings.ravenPersonality],
  );

  // Auto-commentary after moves if enabled
  useEffect(() => {
    if (!settings.autoCommentary || isGameOver || moves.length === 0) return;
    if (moves.length <= lastCommentaryMoveCountRef.current) return;
    // Comment every 2 plies or on capture/check to stay disciplined & avoid API spam
    const latest = moves[moves.length - 1];
    if (latest.isCheck || latest.captured || moves.length % 2 === 0) {
      lastCommentaryMoveCountRef.current = moves.length;
      void askRaven('commentary');
    }
  }, [isGameOver, moves, settings.autoCommentary, askRaven]);

  const executeLocalMove = useCallback(
    (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n'): boolean => {
      if (paused || isGameOver) return false;
      const chess = chessRef.current;
      const fenBefore = chess.fen();
      let moved;
      try {
        moved = chess.move({
          from: from as Square,
          to: to as Square,
          promotion,
        });
      } catch {
        moved = null;
      }
      if (!moved) return false;

      // Apply clock increment for mover
      if (!isUnlimited && effectiveTimeControl.incrementSeconds > 0) {
        const inc = effectiveTimeControl.incrementSeconds * 1000;
        if (moved.color === 'w') setWhiteTimeMs((v) => v + inc);
        else setBlackTimeMs((v) => v + inc);
      }

      const ply = moves.length + 1;
      const record: ChessMoveRecord = {
        ply,
        moveNumber: Math.ceil(ply / 2),
        color: moved.color,
        from: moved.from,
        to: moved.to,
        san: moved.san,
        uci: `${moved.from}${moved.to}${moved.promotion ?? ''}`,
        piece: moved.piece,
        captured: moved.captured,
        promotion: moved.promotion,
        fenBefore,
        fenAfter: chess.fen(),
        timestampMs: Date.now(),
        isCheck: chess.isCheck(),
        isCheckmate: chess.isCheckmate(),
      };

      setMoves((prev) => [...prev, record]);
      setFen(chess.fen());
      setSelectedSquare(null);
      setPendingPromotion(null);

      const outcomeCheck = getGameOutcomeFromChess(chess);
      if (outcomeCheck.isOver && outcomeCheck.winner && outcomeCheck.reason) {
        setLocalOutcome({winner: outcomeCheck.winner, reason: outcomeCheck.reason});
        if (outcomeCheck.winner === 'draw') {
          chessSound.playDraw();
        } else if (mode === 'ai') {
          const playerWon =
            (outcomeCheck.winner === 'white_win' && initialPlayerColor === 'w') ||
            (outcomeCheck.winner === 'black_win' && initialPlayerColor === 'b');
          if (playerWon) chessSound.playVictory();
          else chessSound.playDefeat();
        } else {
          chessSound.playVictory();
        }
      } else if (chess.isCheck()) {
        chessSound.playCheck();
      } else if (moved.captured) {
        chessSound.playCapture();
      } else if (moved.flags.includes('k') || moved.flags.includes('q')) {
        chessSound.playCastle();
      } else {
        chessSound.playMove();
      }

      if (mode === 'local' && settings.autoFlipLocal && !outcomeCheck.isOver) {
        setFlipped(chess.turn() === 'b');
      }
      return true;
    },
    [
      effectiveTimeControl.incrementSeconds,
      initialPlayerColor,
      isGameOver,
      isUnlimited,
      mode,
      moves.length,
      paused,
      settings.autoFlipLocal,
    ],
  );

  // Stockfish AI Auto-Move Effect
  useEffect(() => {
    if (mode !== 'ai' || isGameOver || paused) return;
    const aiColor: PieceColor = initialPlayerColor === 'w' ? 'b' : 'w';
    if (activeTurn !== aiColor) return;

    let cancelled = false;
    setAiThinking(true);

    const think = async () => {
      try {
        await new Promise((r) => setTimeout(r, 380));
        if (cancelled) return;
        const result = await stockfishService.getBestMoveForDifficulty(
          chessRef.current.fen(),
          aiDifficultyId,
        );
        if (cancelled || !result.moveUci) return;
        const parts = uciToMoveParts(result.moveUci);
        executeLocalMove(
          parts.from,
          parts.to,
          parts.promotion as 'q' | 'r' | 'b' | 'n' | undefined,
        );
      } catch (err) {
        if (!cancelled) {
          setStatusBanner(
            err instanceof Error ? err.message : 'Stockfish gặp sự cố khi tính nước.',
          );
        }
      } finally {
        if (!cancelled) setAiThinking(false);
      }
    };

    void think();
    return () => {
      cancelled = true;
    };
  }, [activeTurn, aiDifficultyId, executeLocalMove, initialPlayerColor, isGameOver, mode, paused]);

  const attemptMove = useCallback(
    async (from: string, to: string, promotion?: 'q' | 'r' | 'b' | 'n') => {
      if (paused || isGameOver) return;
      if (isOnline) {
        if (!roomState || roomState.status !== 'active' || myColor !== roomState.turn) return;
        try {
          await chessSocketClient.makeMove({
            roomId: roomState.roomId,
            from,
            to,
            promotion,
          });
          setSelectedSquare(null);
          setPendingPromotion(null);
        } catch (err) {
          setStatusBanner(err instanceof Error ? err.message : 'Nước đi không hợp lệ.');
        }
        return;
      }

      if (mode === 'ai' && activeTurn !== initialPlayerColor) return;
      executeLocalMove(from, to, promotion);
    },
    [
      activeTurn,
      executeLocalMove,
      initialPlayerColor,
      isGameOver,
      isOnline,
      mode,
      myColor,
      paused,
      roomState,
    ],
  );

  const cells = useMemo(() => getBoardCells(fen, moves), [fen, moves]);
  const legalTargets = useMemo(() => {
    if (!selectedSquare) return [];
    const ch = new Chess(fen);
    return ch
      .moves({square: selectedSquare as Square, verbose: true})
      .map((m) => m.to);
  }, [fen, selectedSquare]);

  const checkSquare = useMemo(() => {
    const ch = new Chess(fen);
    if (!ch.isCheck()) return null;
    const turn = ch.turn();
    for (const row of ch.board()) {
      for (const cell of row) {
        if (cell && cell.type === 'k' && cell.color === turn) {
          return cell.square;
        }
      }
    }
    return null;
  }, [fen]);

  const handleSquareClick = (square: string) => {
    if (paused || isGameOver) return;
    if (isOnline && (!roomState || roomState.status !== 'active' || myColor !== roomState.turn)) {
      return;
    }
    if (mode === 'ai' && (aiThinking || activeTurn !== initialPlayerColor)) {
      return;
    }

    const clickedCell = cells[square];
    if (selectedSquare && legalTargets.includes(square as Square)) {
      const movingPiece = cells[selectedSquare];
      const isPromo =
        movingPiece?.type === 'p' &&
        ((movingPiece.color === 'w' && square[1] === '8') ||
          (movingPiece.color === 'b' && square[1] === '1'));
      if (isPromo) {
        setPendingPromotion({from: selectedSquare, to: square, color: movingPiece.color});
        return;
      }
      void attemptMove(selectedSquare, square);
      return;
    }

    if (clickedCell && clickedCell.color === activeTurn) {
      if (myColor && clickedCell.color !== myColor) return;
      setSelectedSquare(selectedSquare === square ? null : square);
    } else {
      setSelectedSquare(null);
    }
  };

  const handleDropMove = (from: string, to: string) => {
    if (paused || isGameOver) return;
    const ch = new Chess(fen);
    const legal = ch.moves({square: from as Square, verbose: true});
    const match = legal.find((m) => m.to === to);
    if (!match) return;
    if (match.promotion) {
      setPendingPromotion({from, to, color: match.color});
      return;
    }
    void attemptMove(from, to);
  };

  const handleUndo = () => {
    if (isOnline || isRanked || isGameOver || aiThinking || moves.length === 0) return;
    const ch = chessRef.current;
    if (mode === 'ai') {
      // Undo both AI and Player move if possible
      const stepsToPop = ch.turn() === initialPlayerColor && moves.length >= 2 ? 2 : 1;
      for (let i = 0; i < stepsToPop; i++) ch.undo();
      setMoves((prev) => prev.slice(0, prev.length - stepsToPop));
    } else {
      ch.undo();
      setMoves((prev) => prev.slice(0, -1));
      if (settings.autoFlipLocal) setFlipped(ch.turn() === 'b');
    }
    setFen(ch.fen());
    setSelectedSquare(null);
  };

  const handleResign = () => {
    if (isGameOver) return;
    if (isOnline && roomState) {
      chessSocketClient.resign(roomState.roomId);
      return;
    }
    const loser = mode === 'ai' ? initialPlayerColor : activeTurn;
    setLocalOutcome({
      winner: loser === 'w' ? 'black_win' : 'white_win',
      reason: 'resignation',
    });
    chessSound.playDefeat();
  };

  const handleOfferOrAgreeDraw = () => {
    if (isGameOver) return;
    if (isOnline && roomState) {
      chessSocketClient.offerDraw(roomState.roomId);
      setStatusBanner('Đã gửi lời đề nghị hòa tới đối thủ.');
      return;
    }
    setLocalOutcome({winner: 'draw', reason: 'agreement'});
    chessSound.playDraw();
  };

  const handleRestartLocal = () => {
    if (isOnline && roomState) {
      chessSocketClient.requestRematch(roomState.roomId);
      setStatusBanner('Đã gửi yêu cầu tái đấu.');
      return;
    }
    chessRef.current = new Chess();
    setFen(chessRef.current.fen());
    setMoves([]);
    setSelectedSquare(null);
    setPendingPromotion(null);
    setLocalOutcome(null);
    setPaused(false);
    setWhiteTimeMs(timeControl.initialSeconds * 1000);
    setBlackTimeMs(timeControl.initialSeconds * 1000);
    gameStartMsRef.current = Date.now();
    savedFinishedRef.current = false;
    setSavedGameObj(null);
    setRavenMessages([]);
    chessSound.playGameStart();
  };

  const handleCopy = async (kind: 'fen' | 'pgn' | 'link') => {
    try {
      const value =
        kind === 'fen'
          ? fen
          : kind === 'pgn'
            ? chessRef.current.pgn() || moves.map((m) => m.san).join(' ')
            : `${window.location.origin}/chess/room/${roomState?.roomId ?? ''}`;
      await navigator.clipboard.writeText(value);
      setCopiedKey(kind);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleDownloadPgn = () => {
    const pgnText = chessRef.current.pgn() || moves.map((m) => m.san).join(' ');
    const blob = new Blob([pgnText], {type: 'application/x-chess-pgn'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `raven-chess-${Date.now()}.pgn`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const {capturedByWhite, capturedByBlack, materialAdvantageWhite} = useMemo(
    () => getCapturedPiecesFromFen(fen),
    [fen],
  );
  const openingName = useMemo(() => detectOpeningName(moves.map((m) => m.san)), [moves]);
  const lastMovePair =
    moves.length > 0 ? {from: moves[moves.length - 1].from, to: moves[moves.length - 1].to} : null;

  // Determine top & bottom player strips based on board orientation
  const topColor: PieceColor = flipped ? 'w' : 'b';
  const bottomColor: PieceColor = flipped ? 'b' : 'w';

  const getPlayerLabel = (c: PieceColor) => {
    if (isOnline && roomState) {
      const p = roomState.players[c];
      return {
        name: p ? p.displayName : 'Đang chờ đối thủ...',
        elo: p?.elo,
        connected: p?.connected,
        sub: c === 'w' ? 'The Witchers' : 'The Monsters',
      };
    }
    if (mode === 'ai') {
      const isHuman = c === initialPlayerColor;
      return {
        name: isHuman ? playerDisplayName : `Stockfish · ${aiTier.label}`,
        elo: isHuman ? playerElo : aiTier.elo,
        connected: true,
        sub: c === 'w' ? 'The Witchers' : 'The Monsters',
      };
    }
    return {
      name: c === 'w' ? 'Người chơi Trắng' : 'Người chơi Đen',
      elo: undefined,
      connected: true,
      sub: c === 'w' ? 'The Witchers' : 'The Monsters',
    };
  };

  const topInfo = getPlayerLabel(topColor);
  const bottomInfo = getPlayerLabel(bottomColor);

  const moveRows = useMemo(() => {
    const rows: Array<{num: number; white?: ChessMoveRecord; black?: ChessMoveRecord}> = [];
    for (let i = 0; i < moves.length; i += 2) {
      rows.push({
        num: Math.floor(i / 2) + 1,
        white: moves[i],
        black: moves[i + 1],
      });
    }
    return rows;
  }, [moves]);

  return (
    <div className="space-y-4 text-[#E6E0D2]">
      {/* Top Arena Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A58A56]/30 bg-[#141311] px-4 py-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (isOnline && roomState) chessSocketClient.leaveRoom(roomState.roomId);
              onExit();
            }}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-[#202020] text-[#E6E0D2] hover:border-[#A58A56] cursor-pointer"
            aria-label="Thoát bàn cờ"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-[#B8B8B8]">
              <span className="font-['Cinzel',serif] text-sm font-bold text-[#E6E0D2] truncate">
                {mode === 'ai'
                  ? `AI ${aiTier.label} (${aiTier.elo})`
                  : isOnline
                    ? `Phòng ${roomState?.roomId ?? ''}`
                    : 'Đấu 2 người tại chỗ'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">{openingName}</span>
            </div>
          </div>
        </div>

        {/* Render Mode Switch (2D / 3D / Classic) & Sound */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-lg border border-white/10 bg-[#1B1A17] p-0.5 text-xs">
            {(['2d', '3d', 'classic'] as PieceRenderMode[]).map((pm) => (
              <button
                key={pm}
                type="button"
                onClick={() => onUpdateSettings({pieceMode: pm})}
                className={`rounded-md px-2.5 py-1 font-medium cursor-pointer ${
                  settings.pieceMode === pm
                    ? 'bg-[#A58A56] text-[#101010] font-semibold'
                    : 'text-[#B8B8B8] hover:text-[#E6E0D2]'
                }`}
              >
                {pm === '2d' ? '2D Witcher' : pm === '3d' ? '3D WebGL' : 'Classic'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setFlipped((f) => !f)}
            title="Lật bàn cờ"
            className="flex h-8 items-center gap-1 rounded-lg border border-white/10 bg-[#202020] px-2.5 text-xs text-[#E6E0D2] hover:border-[#A58A56] cursor-pointer"
          >
            <RotateCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Lật</span>
          </button>

          <button
            type="button"
            onClick={() => onUpdateSettings({soundEnabled: !settings.soundEnabled})}
            aria-label={settings.soundEnabled ? 'Tắt âm thanh' : 'Bật âm thanh'}
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#202020] text-[#E6E0D2] hover:border-[#A58A56] cursor-pointer"
          >
            {settings.soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 text-[#666666]" />}
          </button>

          <button
            type="button"
            onClick={() => setMobileRavenOpen(true)}
            className="flex h-8 items-center gap-1.5 rounded-lg border border-[#A58A56]/40 bg-[#252017] px-2.5 text-xs font-semibold text-[#E6E0D2] lg:hidden cursor-pointer"
          >
            <MessageSquare className="h-3.5 w-3.5 text-[#A58A56]" />
            <span>Raven AI</span>
          </button>
        </div>
      </div>

      {/* Friend Invite Waiting Banner */}
      {isOnline && roomState?.status === 'waiting' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A58A56]/45 bg-[#1D1A14] px-4 py-3 text-xs">
          <div>
            <span className="font-semibold text-[#E6E0D2]">Đang chờ đối thủ vào phòng: </span>
            <span className="font-mono text-[#A58A56]">{roomState.roomId}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy('link')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#A58A56] px-3 py-1.5 font-semibold text-[#101010] cursor-pointer"
            >
              {copiedKey === 'link' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedKey === 'link' ? 'Đã chép link!' : 'Sao chép Link mời'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Draw Offer Incoming Banner */}
      {isOnline && roomState?.drawOfferBy && roomState.drawOfferBy !== myColor && roomState.status === 'active' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A58A56] bg-[#262118] px-4 py-3 text-xs">
          <span className="font-semibold text-[#E6E0D2]">Đối thủ đề nghị hòa cờ. Ngài có chấp nhận?</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => chessSocketClient.respondDraw(roomState.roomId, true)}
              className="rounded-lg bg-[#A58A56] px-3 py-1.5 font-bold text-[#101010] cursor-pointer"
            >
              Chấp nhận Hòa
            </button>
            <button
              type="button"
              onClick={() => chessSocketClient.respondDraw(roomState.roomId, false)}
              className="rounded-lg border border-white/15 bg-[#1B1A17] px-3 py-1.5 text-[#B8B8B8] cursor-pointer"
            >
              Từ chối
            </button>
          </div>
        </div>
      )}

      {statusBanner && (
        <div className="flex items-center justify-between rounded-xl border border-[#A58A56]/35 bg-[#1E1C18] px-4 py-2 text-xs text-[#E6E0D2]">
          <span>{statusBanner}</span>
          <button type="button" onClick={() => setStatusBanner(null)} className="text-[#B8B8B8] hover:text-white cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* Main 3-Column Arena: Board + Moves/Controls + Raven AI */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-start">
        {/* Left/Center: Player Card Top + Board + Player Card Bottom */}
        <div className="space-y-3 lg:col-span-6 xl:col-span-5">
          {/* Top Player Strip */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#171614] px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <WitcherPieceSvg
                slotId={topColor === 'w' ? 'geralt' : 'eredin'}
                color={topColor}
                type="k"
                className="h-9 w-9 shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold text-[#E6E0D2]">{topInfo.name}</span>
                  {topInfo.elo && (
                    <span className="font-mono text-xs tabular-nums text-[#A58A56]">({topInfo.elo})</span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-[#B8B8B8]">
                  <span>{topInfo.sub}</span>
                  {mode === 'ai' && aiThinking && activeTurn === topColor && (
                    <span className="inline-flex items-center gap-1 text-[#A58A56]">
                      · <Loader2 className="h-3 w-3 animate-spin" /> đang tính...
                    </span>
                  )}
                </div>
              </div>
            </div>
            <ChessClock
              remainingMs={topColor === 'w' ? whiteTimeMs : blackTimeMs}
              active={!isGameOver && !paused && activeTurn === topColor}
              unlimited={isUnlimited}
            />
          </div>

          {/* Captured pieces bar top */}
          <div className="flex min-h-[22px] items-center justify-between px-1 text-xs text-[#B8B8B8]">
            <div className="flex items-center gap-0.5">
              {(topColor === 'w' ? capturedByWhite : capturedByBlack).map((pt, idx) => (
                <WitcherPieceSvg
                  key={`${pt}-${idx}`}
                  slotId={
                    topColor === 'w'
                      ? pt === 'q'
                        ? 'crones'
                        : pt === 'r'
                          ? 'golem'
                          : pt === 'b'
                            ? 'leshen'
                            : pt === 'n'
                              ? 'wild_hunt_rider_1'
                              : 'drowner_1'
                      : pt === 'q'
                        ? 'yennefer'
                        : pt === 'r'
                          ? 'kaer_morhen_1'
                          : pt === 'b'
                            ? 'triss'
                            : pt === 'n'
                              ? 'wolf_rider_1'
                              : 'apprentice_1'
                  }
                  color={topColor === 'w' ? 'b' : 'w'}
                  type={pt as PieceType}
                  className="h-5 w-5"
                />
              ))}
            </div>
            {((topColor === 'w' && materialAdvantageWhite > 0) ||
              (topColor === 'b' && materialAdvantageWhite < 0)) && (
              <span className="font-mono text-[11px] font-bold text-[#A58A56]">
                +{Math.abs(materialAdvantageWhite)}
              </span>
            )}
          </div>

          {/* Interactive 2D or 3D Board */}
          <div className="relative">
            {settings.pieceMode === '3d' ? (
              <Suspense
                fallback={
                  <div className="flex aspect-square w-full items-center justify-center rounded-xl border border-[#A58A56]/30 bg-[#141311] text-xs text-[#B8B8B8]">
                    <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#A58A56]" />
                    Đang tải bàn cờ 3D...
                  </div>
                }
              >
                <LazyChessBoard3D
                  cells={cells}
                  boardTheme={settings.boardTheme}
                  pieceMode={settings.pieceMode}
                  flipped={flipped}
                  selectedSquare={selectedSquare}
                  legalTargets={settings.showLegalMoves ? legalTargets : []}
                  lastMove={lastMovePair}
                  checkSquare={checkSquare}
                  animationEnabled={settings.animationEnabled}
                  onSquareClick={handleSquareClick}
                  onSwitchTo2D={() => onUpdateSettings({pieceMode: '2d'})}
                />
              </Suspense>
            ) : (
              <ChessBoard2D
                cells={cells}
                boardTheme={settings.boardTheme}
                pieceMode={settings.pieceMode}
                flipped={flipped}
                selectedSquare={selectedSquare}
                legalTargets={legalTargets}
                lastMove={lastMovePair}
                checkSquare={checkSquare}
                showCoordinates={settings.showCoordinates}
                showLegalMoves={settings.showLegalMoves}
                animationEnabled={settings.animationEnabled}
                disabled={paused || isGameOver}
                pendingPromotion={pendingPromotion}
                onSelectPromotion={(piece) => {
                  if (!pendingPromotion) return;
                  void attemptMove(pendingPromotion.from, pendingPromotion.to, piece);
                }}
                onCancelPromotion={() => setPendingPromotion(null)}
                onSquareClick={handleSquareClick}
                onDropMove={handleDropMove}
              />
            )}

            {/* Pause Curtain */}
            {paused && !isGameOver && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center rounded-xl bg-black/80 backdrop-blur-xs">
                <p className="font-['Cinzel',serif] text-xl font-bold text-[#E6E0D2]">
                  Trận đấu đang tạm dừng
                </p>
                <button
                  type="button"
                  onClick={() => setPaused(false)}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[#A58A56] px-5 py-2 text-sm font-bold text-[#101010] cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>Tiếp tục</span>
                </button>
              </div>
            )}

            {/* Game Over Banner Overlay */}
            {activeOutcome && (
              <div className="mt-3 rounded-xl border border-[#A58A56]/60 bg-[#1B1914] p-4 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-['Cinzel',serif] text-lg font-bold text-[#E6E0D2]">
                      {activeOutcome.winner === 'white_win'
                        ? 'Chiến Thắng Cho The Witchers (Trắng)'
                        : activeOutcome.winner === 'black_win'
                          ? 'Chiến Thắng Cho The Monsters (Đen)'
                          : 'Trận Đấu Hòa'}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#B8B8B8]">
                      {END_REASON_VI[activeOutcome.reason]}
                      {isRanked && typeof roomState?.eloDelta?.[myColor ?? 'w'] === 'number' && (
                        <span className="ml-2 font-mono font-bold text-[#A58A56]">
                          · ELO {roomState.eloDelta[myColor ?? 'w']! >= 0 ? '+' : ''}
                          {roomState.eloDelta[myColor ?? 'w']}
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {savedGameObj && moves.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenAnalysis(savedGameObj)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#A58A56] bg-[#28231A] px-3.5 py-2 text-xs font-semibold text-[#E6E0D2] hover:bg-[#342D21] cursor-pointer"
                      >
                        <BarChart2 className="h-3.5 w-3.5 text-[#A58A56]" />
                        <span>Phân tích Stockfish</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleRestartLocal}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#A58A56] px-3.5 py-2 text-xs font-bold text-[#101010] hover:bg-[#BFA26B] cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>{isOnline ? 'Tái đấu' : 'Chơi lại'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Captured pieces bar bottom */}
          <div className="flex min-h-[22px] items-center justify-between px-1 text-xs text-[#B8B8B8]">
            <div className="flex items-center gap-0.5">
              {(bottomColor === 'w' ? capturedByWhite : capturedByBlack).map((pt, idx) => (
                <WitcherPieceSvg
                  key={`${pt}-${idx}`}
                  slotId={
                    bottomColor === 'w'
                      ? pt === 'q'
                        ? 'crones'
                        : pt === 'r'
                          ? 'golem'
                          : pt === 'b'
                            ? 'leshen'
                            : pt === 'n'
                              ? 'wild_hunt_rider_1'
                              : 'drowner_1'
                      : pt === 'q'
                        ? 'yennefer'
                        : pt === 'r'
                          ? 'kaer_morhen_1'
                          : pt === 'b'
                            ? 'triss'
                            : pt === 'n'
                              ? 'wolf_rider_1'
                              : 'apprentice_1'
                  }
                  color={bottomColor === 'w' ? 'b' : 'w'}
                  type={pt as PieceType}
                  className="h-5 w-5"
                />
              ))}
            </div>
            {((bottomColor === 'w' && materialAdvantageWhite > 0) ||
              (bottomColor === 'b' && materialAdvantageWhite < 0)) && (
              <span className="font-mono text-[11px] font-bold text-[#A58A56]">
                +{Math.abs(materialAdvantageWhite)}
              </span>
            )}
          </div>

          {/* Bottom Player Strip */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#171614] px-3.5 py-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <WitcherPieceSvg
                slotId={bottomColor === 'w' ? 'geralt' : 'eredin'}
                color={bottomColor}
                type="k"
                className="h-9 w-9 shrink-0"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-semibold text-[#E6E0D2]">{bottomInfo.name}</span>
                  {bottomInfo.elo && (
                    <span className="font-mono text-xs tabular-nums text-[#A58A56]">({bottomInfo.elo})</span>
                  )}
                </div>
                <div className="text-[11px] text-[#B8B8B8]">{bottomInfo.sub}</div>
              </div>
            </div>
            <ChessClock
              remainingMs={bottomColor === 'w' ? whiteTimeMs : blackTimeMs}
              active={!isGameOver && !paused && activeTurn === bottomColor}
              unlimited={isUnlimited}
            />
          </div>
        </div>

        {/* Middle Column: Move History & Match Controls */}
        <div className="space-y-4 lg:col-span-6 xl:col-span-3">
          <div className="rounded-xl border border-white/10 bg-[#171614] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-['Cinzel',serif] text-sm font-bold text-[#E6E0D2]">
                Biên bản nước đi
              </h3>
              <span className="font-mono text-xs tabular-nums text-[#B8B8B8]">
                {moves.length} nước
              </span>
            </div>

            <div className="h-[260px] overflow-y-auto rounded-lg border border-white/5 bg-[#11110F] p-2 font-mono text-xs tabular-nums">
              {moveRows.length === 0 ? (
                <div className="flex h-full items-center justify-center text-center text-[#666666]">
                  Chưa có nước đi nào
                </div>
              ) : (
                <div className="space-y-1">
                  {moveRows.map((row) => (
                    <div
                      key={row.num}
                      className="grid grid-cols-[36px_1fr_1fr] items-center rounded px-2 py-1 odd:bg-white/[0.02]"
                    >
                      <span className="text-[#666666]">{row.num}.</span>
                      <span className="text-[#E6E0D2]">{row.white?.san}</span>
                      <span className="text-[#B8B8B8]">{row.black?.san ?? ''}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-2">
              {!isOnline && (
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  disabled={isGameOver}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#202020] py-2 text-xs font-medium text-[#E6E0D2] hover:border-[#A58A56] disabled:opacity-40 cursor-pointer"
                >
                  {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  <span>{paused ? 'Tiếp tục' : 'Tạm dừng'}</span>
                </button>
              )}

              {!isOnline && !isRanked && (
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={isGameOver || aiThinking || moves.length === 0}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#202020] py-2 text-xs font-medium text-[#E6E0D2] hover:border-[#A58A56] disabled:opacity-40 cursor-pointer"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                  <span>Đi lại (Undo)</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleOfferOrAgreeDraw}
                disabled={isGameOver}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-[#202020] py-2 text-xs font-medium text-[#E6E0D2] hover:border-[#A58A56] disabled:opacity-40 cursor-pointer"
              >
                <Handshake className="h-3.5 w-3.5" />
                <span>{isOnline ? 'Cầu hòa' : 'Xử hòa'}</span>
              </button>

              <button
                type="button"
                onClick={handleResign}
                disabled={isGameOver}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#8F1D1D]/50 bg-[#8F1D1D]/15 py-2 text-xs font-medium text-[#F5C2C0] hover:bg-[#8F1D1D]/30 disabled:opacity-40 cursor-pointer"
              >
                <Flag className="h-3.5 w-3.5" />
                <span>Đầu hàng</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
              <button
                type="button"
                onClick={() => void handleCopy('fen')}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#1B1A17] px-2.5 py-1.5 text-[11px] text-[#B8B8B8] hover:text-[#E6E0D2] cursor-pointer"
              >
                {copiedKey === 'fen' ? <Check className="h-3 w-3 text-[#A58A56]" /> : <Copy className="h-3 w-3" />}
                <span>{copiedKey === 'fen' ? 'Copied FEN' : 'Copy FEN'}</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopy('pgn')}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#1B1A17] px-2.5 py-1.5 text-[11px] text-[#B8B8B8] hover:text-[#E6E0D2] cursor-pointer"
              >
                {copiedKey === 'pgn' ? <Check className="h-3 w-3 text-[#A58A56]" /> : <Copy className="h-3 w-3" />}
                <span>{copiedKey === 'pgn' ? 'Copied PGN' : 'Copy PGN'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadPgn}
                className="inline-flex items-center justify-center gap-1 rounded-lg border border-white/10 bg-[#1B1A17] px-2.5 py-1.5 text-[11px] text-[#B8B8B8] hover:text-[#E6E0D2] cursor-pointer"
                title="Tải xuống PGN"
              >
                <Download className="h-3 w-3" />
                <span>PGN</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right Column: Collapsible Raven Gemini Companion */}
        <div className="lg:col-span-12 xl:col-span-4">
          <RavenChatPanel
            messages={ravenMessages}
            personality={settings.ravenPersonality}
            autoCommentary={settings.autoCommentary}
            loading={ravenLoading}
            error={ravenError}
            onToggleAutoCommentary={() =>
              onUpdateSettings({autoCommentary: !settings.autoCommentary})
            }
            onChangePersonality={(p) => onUpdateSettings({ravenPersonality: p})}
            onSendMessage={(msg, m) => void askRaven(m ?? 'chat', msg)}
            mobileOpen={mobileRavenOpen}
            onCloseMobile={() => setMobileRavenOpen(false)}
          />
        </div>
      </div>
    </div>
  );
}

import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  ChessGameRecord,
  ChessProfileStats,
  ChessPuzzleProgress,
  ChessSettingsPrefs,
} from '../chess/types/chess';
import {db, handleFirestoreError, OperationType} from '../firebase';
import {sanitizeDocId} from './firestoreWorkspace';

export const DEFAULT_CHESS_PROFILE = (uid: string): ChessProfileStats => ({
  uid,
  currentElo: 1200,
  highestElo: 1200,
  gamesPlayed: 0,
  wins: 0,
  losses: 0,
  draws: 0,
  totalPlayTimeSec: 0,
  openingCounts: {},
  eloHistory: [],
  puzzlesSolved: 0,
  puzzlesAttempted: 0,
  updatedAt: new Date().toISOString(),
});

export const DEFAULT_CHESS_SETTINGS = (uid: string): ChessSettingsPrefs => ({
  uid,
  boardTheme: 'obsidian-stone',
  pieceMode: '2d',
  animationEnabled: true,
  soundEnabled: true,
  soundVolume: 0.55,
  ravenPersonality: 'strategist',
  autoCommentary: false,
  showCoordinates: true,
  showLegalMoves: true,
  autoFlipLocal: false,
  defaultTimeControlId: 'rapid-10-0',
  updatedAt: new Date().toISOString(),
});

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val.trim()) return val;
  return new Date().toISOString();
}

export function subscribeChessProfile(
  uid: string,
  onData: (profile: ChessProfileStats) => void,
  onError?: (err: Error) => void,
): () => void {
  const ref = doc(db, 'users', uid, 'chessProfile', 'stats');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_CHESS_PROFILE(uid));
        return;
      }
      const d = snap.data();
      onData({
        uid,
        currentElo: Number(d.currentElo) || 1200,
        highestElo: Number(d.highestElo) || 1200,
        gamesPlayed: Number(d.gamesPlayed) || 0,
        wins: Number(d.wins) || 0,
        losses: Number(d.losses) || 0,
        draws: Number(d.draws) || 0,
        totalPlayTimeSec: Number(d.totalPlayTimeSec) || 0,
        openingCounts:
          typeof d.openingCounts === 'object' && d.openingCounts !== null
            ? (d.openingCounts as Record<string, number>)
            : {},
        eloHistory: Array.isArray(d.eloHistory) ? d.eloHistory : [],
        puzzlesSolved: Number(d.puzzlesSolved) || 0,
        puzzlesAttempted: Number(d.puzzlesAttempted) || 0,
        updatedAt: toIso(d.updatedAt),
      });
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `users/${uid}/chessProfile/stats`);
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    },
  );
}

export async function saveChessProfile(uid: string, profile: ChessProfileStats): Promise<void> {
  const path = `users/${uid}/chessProfile/stats`;
  try {
    await setDoc(doc(db, 'users', uid, 'chessProfile', 'stats'), {
      uid,
      currentElo: Math.max(100, Math.min(4000, Math.round(profile.currentElo))),
      highestElo: Math.max(100, Math.min(4000, Math.round(profile.highestElo))),
      gamesPlayed: Math.max(0, Math.round(profile.gamesPlayed)),
      wins: Math.max(0, Math.round(profile.wins)),
      losses: Math.max(0, Math.round(profile.losses)),
      draws: Math.max(0, Math.round(profile.draws)),
      totalPlayTimeSec: Math.max(0, Math.round(profile.totalPlayTimeSec)),
      openingCounts: Object.fromEntries(
        Object.entries(profile.openingCounts || {}).slice(0, 95),
      ),
      eloHistory: (profile.eloHistory || []).slice(-100),
      puzzlesSolved: Math.max(0, Math.round(profile.puzzlesSolved)),
      puzzlesAttempted: Math.max(0, Math.round(profile.puzzlesAttempted)),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeChessSettings(
  uid: string,
  onData: (settings: ChessSettingsPrefs) => void,
  onError?: (err: Error) => void,
): () => void {
  const ref = doc(db, 'users', uid, 'chessSettings', 'preferences');
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onData(DEFAULT_CHESS_SETTINGS(uid));
        return;
      }
      const d = snap.data();
      const base = DEFAULT_CHESS_SETTINGS(uid);
      onData({
        ...base,
        boardTheme: d.boardTheme ?? base.boardTheme,
        pieceMode: d.pieceMode ?? base.pieceMode,
        animationEnabled: typeof d.animationEnabled === 'boolean' ? d.animationEnabled : base.animationEnabled,
        soundEnabled: typeof d.soundEnabled === 'boolean' ? d.soundEnabled : base.soundEnabled,
        soundVolume: typeof d.soundVolume === 'number' ? d.soundVolume : base.soundVolume,
        ravenPersonality: d.ravenPersonality ?? base.ravenPersonality,
        autoCommentary: typeof d.autoCommentary === 'boolean' ? d.autoCommentary : base.autoCommentary,
        showCoordinates: typeof d.showCoordinates === 'boolean' ? d.showCoordinates : base.showCoordinates,
        showLegalMoves: typeof d.showLegalMoves === 'boolean' ? d.showLegalMoves : base.showLegalMoves,
        autoFlipLocal: typeof d.autoFlipLocal === 'boolean' ? d.autoFlipLocal : base.autoFlipLocal,
        defaultTimeControlId:
          typeof d.defaultTimeControlId === 'string' && d.defaultTimeControlId
            ? d.defaultTimeControlId
            : base.defaultTimeControlId,
        updatedAt: toIso(d.updatedAt),
      });
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.GET, `users/${uid}/chessSettings/preferences`);
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    },
  );
}

export async function saveChessSettings(uid: string, prefs: ChessSettingsPrefs): Promise<void> {
  const path = `users/${uid}/chessSettings/preferences`;
  try {
    await setDoc(doc(db, 'users', uid, 'chessSettings', 'preferences'), {
      uid,
      boardTheme: prefs.boardTheme,
      pieceMode: prefs.pieceMode,
      animationEnabled: Boolean(prefs.animationEnabled),
      soundEnabled: Boolean(prefs.soundEnabled),
      soundVolume: Math.max(0, Math.min(1, Number(prefs.soundVolume) || 0.55)),
      ravenPersonality: prefs.ravenPersonality,
      autoCommentary: Boolean(prefs.autoCommentary),
      showCoordinates: Boolean(prefs.showCoordinates),
      showLegalMoves: Boolean(prefs.showLegalMoves),
      autoFlipLocal: Boolean(prefs.autoFlipLocal),
      defaultTimeControlId: (prefs.defaultTimeControlId || 'rapid-10-0').slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export function subscribeChessGames(
  uid: string,
  onData: (games: ChessGameRecord[]) => void,
  onError?: (err: Error) => void,
): () => void {
  const col = collection(db, 'users', uid, 'chessGames');
  const q = query(col, orderBy('createdAt', 'desc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const list: ChessGameRecord[] = snap.docs.map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          uid,
          mode: d.mode,
          playerColor: d.playerColor,
          whiteName: String(d.whiteName || 'White'),
          blackName: String(d.blackName || 'Black'),
          whiteElo: Number(d.whiteElo) || 1200,
          blackElo: Number(d.blackElo) || 1200,
          result: d.result,
          reason: d.reason,
          pgn: String(d.pgn || ''),
          finalFen: String(d.finalFen || ''),
          openingName: String(d.openingName || 'Khai cuộc tự do'),
          timeControlLabel: String(d.timeControlLabel || 'Rapid 10+0'),
          movesCount: Number(d.movesCount) || 0,
          durationSec: Number(d.durationSec) || 0,
          eloBefore: typeof d.eloBefore === 'number' ? d.eloBefore : undefined,
          eloAfter: typeof d.eloAfter === 'number' ? d.eloAfter : undefined,
          accuracyWhite: typeof d.accuracyWhite === 'number' ? d.accuracyWhite : null,
          accuracyBlack: typeof d.accuracyBlack === 'number' ? d.accuracyBlack : null,
          moves: Array.isArray(d.moves) ? d.moves : [],
          createdAt: toIso(d.createdAt),
          updatedAt: toIso(d.updatedAt),
        };
      });
      onData(list);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, `users/${uid}/chessGames`);
      } catch (wrapped) {
        onError?.(wrapped as Error);
      }
    },
  );
}

export async function createChessGameRecord(
  uid: string,
  game: Omit<ChessGameRecord, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const gameId = sanitizeDocId(game.id, 'game');
  const path = `users/${uid}/chessGames/${gameId}`;
  try {
    const payload: Record<string, unknown> = {
      id: gameId,
      uid,
      mode: String(game.mode).slice(0, 40),
      playerColor: game.playerColor,
      whiteName: String(game.whiteName).slice(0, 120),
      blackName: String(game.blackName).slice(0, 120),
      whiteElo: Math.max(100, Math.min(4000, Math.round(game.whiteElo))),
      blackElo: Math.max(100, Math.min(4000, Math.round(game.blackElo))),
      result: game.result,
      reason: String(game.reason).slice(0, 40),
      pgn: String(game.pgn).slice(0, 30000),
      finalFen: String(game.finalFen).slice(0, 160),
      openingName: String(game.openingName).slice(0, 160),
      timeControlLabel: String(game.timeControlLabel).slice(0, 64),
      movesCount: Math.max(0, Math.round(game.movesCount)),
      durationSec: Math.max(0, Math.round(game.durationSec)),
      moves: (game.moves || []).slice(0, 500),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (typeof game.eloBefore === 'number') {
      payload.eloBefore = Math.max(100, Math.min(4000, Math.round(game.eloBefore)));
    }
    if (typeof game.eloAfter === 'number') {
      payload.eloAfter = Math.max(100, Math.min(4000, Math.round(game.eloAfter)));
    }
    if (typeof game.accuracyWhite === 'number') {
      payload.accuracyWhite = game.accuracyWhite;
    }
    if (typeof game.accuracyBlack === 'number') {
      payload.accuracyBlack = game.accuracyBlack;
    }

    await setDoc(doc(db, 'users', uid, 'chessGames', gameId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function updateChessGameAccuracy(
  uid: string,
  gameId: string,
  accuracyWhite: number,
  accuracyBlack: number,
): Promise<void> {
  const safeId = sanitizeDocId(gameId, 'game');
  const path = `users/${uid}/chessGames/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'chessGames', safeId), {
      accuracyWhite,
      accuracyBlack,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteChessGameRecord(uid: string, gameId: string): Promise<void> {
  const safeId = sanitizeDocId(gameId, 'game');
  const path = `users/${uid}/chessGames/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'chessGames', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function loadChessPuzzleProgress(
  uid: string,
): Promise<Record<string, ChessPuzzleProgress>> {
  const path = `users/${uid}/chessPuzzles`;
  try {
    const snap = await getDocs(collection(db, 'users', uid, 'chessPuzzles'));
    const out: Record<string, ChessPuzzleProgress> = {};
    snap.forEach((d) => {
      const data = d.data();
      out[d.id] = {
        id: d.id,
        uid,
        solved: Boolean(data.solved),
        attempts: Number(data.attempts) || 0,
        lastAttemptAt: String(data.lastAttemptAt || ''),
        updatedAt: toIso(data.updatedAt),
      };
    });
    return out;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, path);
  }
}

export async function saveChessPuzzleProgress(
  uid: string,
  puzzleId: string,
  solved: boolean,
  attempts: number,
): Promise<void> {
  const safeId = sanitizeDocId(puzzleId, 'puzzle');
  const path = `users/${uid}/chessPuzzles/${safeId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'chessPuzzles', safeId), {
      id: safeId,
      uid,
      solved,
      attempts: Math.max(0, Math.round(attempts)),
      lastAttemptAt: new Date().toISOString(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

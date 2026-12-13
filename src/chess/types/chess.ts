export type PieceColor = 'w' | 'b';
export type PieceType = 'k' | 'q' | 'r' | 'b' | 'n' | 'p';

export type WitcherCharacterId =
  // White Army — The Witchers
  | 'geralt'
  | 'yennefer'
  | 'triss'
  | 'vesemir'
  | 'wolf_rider_1'
  | 'wolf_rider_2'
  | 'kaer_morhen_1'
  | 'kaer_morhen_2'
  | 'apprentice_1'
  | 'apprentice_2'
  | 'apprentice_3'
  | 'apprentice_4'
  | 'apprentice_5'
  | 'apprentice_6'
  | 'apprentice_7'
  | 'apprentice_8'
  // Black Army — The Monsters
  | 'eredin'
  | 'crones'
  | 'leshen'
  | 'katakan'
  | 'wild_hunt_rider_1'
  | 'wild_hunt_rider_2'
  | 'golem'
  | 'cyclops'
  | 'drowner_1'
  | 'drowner_2'
  | 'drowner_3'
  | 'drowner_4'
  | 'ghoul_1'
  | 'ghoul_2'
  | 'ghoul_3'
  | 'ghoul_4';

export interface PieceIdentity {
  slotId: WitcherCharacterId;
  color: PieceColor;
  role: PieceType;
  name: string;
  factionTitle: string;
  subtitle: string;
  loreNote: string;
  variantIndex: number;
  promotedFromPawn?: boolean;
}

export type PieceRenderMode = '2d' | '3d' | 'classic';
export type BoardThemeId = 'obsidian-stone' | 'kaer-morhen' | 'crookback-bog';

export type ChessScreen =
  | 'home'
  | 'ai-lobby'
  | 'friend-lobby'
  | 'matchmaking-lobby'
  | 'game'
  | 'puzzles'
  | 'history'
  | 'analysis'
  | 'profile'
  | 'settings';

export type ChessGameMode =
  | 'ai'
  | 'friend'
  | 'matchmaking_quick'
  | 'matchmaking_ranked'
  | 'matchmaking_casual'
  | 'matchmaking_custom'
  | 'local';

export type AiDifficultyId =
  | 'beginner'
  | 'easy'
  | 'casual'
  | 'novice'
  | 'intermediate'
  | 'club'
  | 'advanced'
  | 'expert'
  | 'candidate'
  | 'master'
  | 'grandmaster';

export interface AiDifficultyTier {
  id: AiDifficultyId;
  label: string;
  elo: number;
  skillLevel: number;
  depth: number;
  movetimeMs: number;
  multiPv: number;
  rank: string;
  description: string;
}

export type TimeControlCategory = 'bullet' | 'blitz' | 'rapid' | 'classical' | 'unlimited' | 'custom';

export interface TimeControlConfig {
  id: string;
  label: string;
  category: TimeControlCategory;
  initialSeconds: number; // 0 for unlimited
  incrementSeconds: number;
}

export type RavenPersonalityId = 'strategist' | 'rival' | 'mentor' | 'raven';

export interface RavenPersonalityInfo {
  id: RavenPersonalityId;
  label: string;
  title: string;
  description: string;
}

export interface ChessMoveRecord {
  ply: number;
  moveNumber: number;
  color: PieceColor;
  from: string;
  to: string;
  san: string;
  uci: string;
  piece: PieceType;
  captured?: PieceType;
  promotion?: PieceType;
  fenBefore: string;
  fenAfter: string;
  timestampMs: number;
  isCheck?: boolean;
  isCheckmate?: boolean;
}

export type GameEndReason =
  | 'checkmate'
  | 'resignation'
  | 'timeout'
  | 'stalemate'
  | 'threefold_repetition'
  | 'insufficient_material'
  | 'fifty_move_rule'
  | 'agreement'
  | 'abandoned';

export type GameOutcome = 'white_win' | 'black_win' | 'draw';

export interface ChessGameRecord {
  id: string;
  uid: string;
  mode: ChessGameMode;
  playerColor: PieceColor;
  whiteName: string;
  blackName: string;
  whiteElo: number;
  blackElo: number;
  result: GameOutcome;
  reason: GameEndReason;
  pgn: string;
  finalFen: string;
  openingName: string;
  timeControlLabel: string;
  movesCount: number;
  durationSec: number;
  eloBefore?: number;
  eloAfter?: number;
  accuracyWhite?: number | null;
  accuracyBlack?: number | null;
  moves: Array<{
    san: string;
    uci: string;
    from: string;
    to: string;
    fenAfter: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface EloHistoryPoint {
  date: string;
  elo: number;
  delta: number;
  mode: string;
}

export interface ChessProfileStats {
  uid: string;
  currentElo: number;
  highestElo: number;
  gamesPlayed: number;
  wins: number;
  losses: number;
  draws: number;
  totalPlayTimeSec: number;
  openingCounts: Record<string, number>;
  eloHistory: EloHistoryPoint[];
  puzzlesSolved: number;
  puzzlesAttempted: number;
  updatedAt: string;
}

export interface ChessSettingsPrefs {
  uid: string;
  boardTheme: BoardThemeId;
  pieceMode: PieceRenderMode;
  animationEnabled: boolean;
  soundEnabled: boolean;
  soundVolume: number;
  ravenPersonality: RavenPersonalityId;
  autoCommentary: boolean;
  showCoordinates: boolean;
  showLegalMoves: boolean;
  autoFlipLocal: boolean;
  defaultTimeControlId: string;
  updatedAt: string;
}

export type MoveClassification = 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder';

export interface AnalyzedPly {
  ply: number;
  moveNumber: number;
  color: PieceColor;
  san: string;
  uci: string;
  fenBefore: string;
  fenAfter: string;
  evalBeforeCp: number; // White perspective centipawns (clamped mate to +-10000)
  evalAfterCp: number;
  mateIn?: number | null;
  bestMoveUci?: string;
  bestMoveSan?: string;
  winPercentLoss: number;
  classification: MoveClassification;
}

export interface ChessAnalysisResult {
  plies: AnalyzedPly[];
  whiteAccuracy: number;
  blackAccuracy: number;
  summaryCounts: {
    white: Record<MoveClassification, number>;
    black: Record<MoveClassification, number>;
  };
  openingName: string;
  completedAt: string;
}

export type PuzzleCategory =
  | 'checkmate_1'
  | 'checkmate_2'
  | 'fork'
  | 'pin'
  | 'skewer'
  | 'discovered_attack'
  | 'endgame';

export type PuzzleDifficulty = 'beginner' | 'intermediate' | 'advanced';

export interface ChessPuzzle {
  id: string;
  title: string;
  category: PuzzleCategory;
  difficulty: PuzzleDifficulty;
  rating: number;
  fen: string;
  solutionUci: string[]; // Opponent responses are odd indices (1, 3, ...) if multi-move
  hint: string;
  explanation: string;
  witcherThemeQuote: string;
}

export interface ChessPuzzleProgress {
  id: string;
  uid: string;
  solved: boolean;
  attempts: number;
  lastAttemptAt: string;
  updatedAt: string;
}

export interface RavenChatMessage {
  id: string;
  role: 'user' | 'raven';
  text: string;
  personality: RavenPersonalityId;
  timestamp: string;
  isCommentary?: boolean;
  modelUsed?: string;
}

export interface RoomPlayerInfo {
  uid: string;
  displayName: string;
  photoURL?: string;
  elo: number;
  color: PieceColor;
  connected: boolean;
  joinedAt: number;
}

export interface MultiplayerRoomState {
  roomId: string;
  kind: 'friend' | 'matchmaking';
  matchMode: 'casual' | 'custom' | 'quick' | 'ranked';
  hostUid: string;
  status: 'waiting' | 'active' | 'finished';
  fen: string;
  pgn: string;
  turn: PieceColor;
  moves: ChessMoveRecord[];
  players: Partial<Record<PieceColor, RoomPlayerInfo>>;
  timeControl: TimeControlConfig;
  whiteTimeMs: number;
  blackTimeMs: number;
  lastTickAt: number | null;
  drawOfferBy: PieceColor | null;
  rematchRequestedBy: PieceColor[];
  winner: GameOutcome | null;
  endReason: GameEndReason | null;
  eloDelta?: Partial<Record<PieceColor, number>>;
  createdAt: number;
  expiresAt: number;
}

import {Chess, Move, Square} from 'chess.js';
import {
  getFallbackSlotForPiece,
  INITIAL_SQUARE_TO_SLOT,
  WITCHER_PIECE_IDENTITIES,
} from '../assets/witcherPieceManifest';
import {
  ChessMoveRecord,
  GameEndReason,
  GameOutcome,
  PieceColor,
  PieceIdentity,
  PieceType,
  WitcherCharacterId,
} from '../types/chess';

export const BOARD_FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'] as const;
export const BOARD_RANKS = ['8', '7', '6', '5', '4', '3', '2', '1'] as const;

export interface BoardCellState {
  square: Square;
  color: PieceColor;
  type: PieceType;
  slotId: WitcherCharacterId;
  identity: PieceIdentity;
  promoted?: boolean;
}

/**
 * Tracks exact Witcher/Monster character identities across moves, castling,
 * en passant, promotions, and replay.
 */
export function buildPieceSlotMapFromMoves(
  moves: Array<{from: string; to: string; promotion?: string}>,
  initialFen?: string,
): Record<string, {slotId: WitcherCharacterId; promoted: boolean}> {
  const map: Record<string, {slotId: WitcherCharacterId; promoted: boolean}> = {};
  if (!initialFen || initialFen === new Chess().fen()) {
    for (const [sq, slotId] of Object.entries(INITIAL_SQUARE_TO_SLOT)) {
      map[sq] = {slotId, promoted: false};
    }
  } else {
    const temp = new Chess(initialFen);
    let pawnCountW = 0;
    let pawnCountB = 0;
    let knightW = 0;
    let knightB = 0;
    let rookW = 0;
    let rookB = 0;
    let bishopW = 0;
    let bishopB = 0;
    for (const row of temp.board()) {
      for (const cell of row) {
        if (!cell) continue;
        let slotId = getFallbackSlotForPiece(cell.color, cell.type);
        if (cell.type === 'b') {
          slotId = cell.color === 'w' ? (bishopW++ === 0 ? 'triss' : 'vesemir') : (bishopB++ === 0 ? 'leshen' : 'katakan');
        } else if (cell.type === 'n') {
          slotId = cell.color === 'w' ? (knightW++ === 0 ? 'wolf_rider_1' : 'wolf_rider_2') : (knightB++ === 0 ? 'wild_hunt_rider_1' : 'wild_hunt_rider_2');
        } else if (cell.type === 'r') {
          slotId = cell.color === 'w' ? (rookW++ === 0 ? 'kaer_morhen_1' : 'kaer_morhen_2') : (rookB++ === 0 ? 'golem' : 'cyclops');
        } else if (cell.type === 'p') {
          if (cell.color === 'w') {
            const idx = (pawnCountW++ % 8) + 1;
            slotId = `apprentice_${idx}` as WitcherCharacterId;
          } else {
            const idx = pawnCountB++;
            slotId = idx % 2 === 0
              ? (`drowner_${((idx / 2) % 4) + 1}` as WitcherCharacterId)
              : (`ghoul_${((Math.floor(idx / 2)) % 4) + 1}` as WitcherCharacterId);
          }
        }
        map[cell.square] = {slotId, promoted: false};
      }
    }
    return applyMovesToSlotMap(map, moves, initialFen);
  }

  return applyMovesToSlotMap(map, moves);
}

function applyMovesToSlotMap(
  initialMap: Record<string, {slotId: WitcherCharacterId; promoted: boolean}>,
  moves: Array<{from: string; to: string; promotion?: string}>,
  initialFen?: string,
): Record<string, {slotId: WitcherCharacterId; promoted: boolean}> {
  const chess = initialFen ? new Chess(initialFen) : new Chess();
  const map = {...initialMap};

  for (const mv of moves) {
    let executed: Move | null = null;
    try {
      executed = chess.move({
        from: mv.from as Square,
        to: mv.to as Square,
        promotion: mv.promotion as PieceType | undefined,
      });
    } catch {
      executed = null;
    }
    if (!executed) continue;

    const moving = map[executed.from];
    delete map[executed.from];

    // En passant removes captured pawn behind target square
    if (executed.flags.includes('e')) {
      const capSq = `${executed.to[0]}${executed.from[1]}`;
      delete map[capSq];
    }

    // Castling also moves the rook
    if (executed.flags.includes('k')) {
      const rank = executed.color === 'w' ? '1' : '8';
      const rookEntry = map[`h${rank}`];
      delete map[`h${rank}`];
      if (rookEntry) map[`f${rank}`] = rookEntry;
    } else if (executed.flags.includes('q')) {
      const rank = executed.color === 'w' ? '1' : '8';
      const rookEntry = map[`a${rank}`];
      delete map[`a${rank}`];
      if (rookEntry) map[`d${rank}`] = rookEntry;
    }

    if (executed.promotion) {
      map[executed.to] = {
        slotId: getFallbackSlotForPiece(executed.color, executed.promotion),
        promoted: true,
      };
    } else if (moving) {
      map[executed.to] = moving;
    } else {
      map[executed.to] = {
        slotId: getFallbackSlotForPiece(executed.color, executed.piece),
        promoted: false,
      };
    }
  }

  return map;
}

export function getBoardCells(
  fen: string,
  moves: Array<{from: string; to: string; promotion?: string}> = [],
  initialFen?: string,
): Record<string, BoardCellState> {
  const chess = new Chess(fen);
  const slotMap = buildPieceSlotMapFromMoves(moves, initialFen);
  const cells: Record<string, BoardCellState> = {};

  for (const row of chess.board()) {
    for (const piece of row) {
      if (!piece) continue;
      const tracked = slotMap[piece.square];
      const slotId = tracked?.slotId ?? getFallbackSlotForPiece(piece.color, piece.type);
      const baseIdentity = WITCHER_PIECE_IDENTITIES[slotId];
      cells[piece.square] = {
        square: piece.square,
        color: piece.color,
        type: piece.type,
        slotId,
        promoted: tracked?.promoted ?? false,
        identity:
          tracked?.promoted
            ? {
                ...baseIdentity,
                promotedFromPawn: true,
                subtitle: `${baseIdentity.subtitle} (Thăng cấp)`,
              }
            : baseIdentity,
      };
    }
  }
  return cells;
}

export function getGameOutcomeFromChess(chess: Chess): {
  isOver: boolean;
  winner: GameOutcome | null;
  reason: GameEndReason | null;
} {
  if (!chess.isGameOver()) {
    return {isOver: false, winner: null, reason: null};
  }
  if (chess.isCheckmate()) {
    // Turn is the checkmated side
    return {
      isOver: true,
      winner: chess.turn() === 'w' ? 'black_win' : 'white_win',
      reason: 'checkmate',
    };
  }
  if (chess.isStalemate()) {
    return {isOver: true, winner: 'draw', reason: 'stalemate'};
  }
  if (chess.isThreefoldRepetition()) {
    return {isOver: true, winner: 'draw', reason: 'threefold_repetition'};
  }
  if (chess.isInsufficientMaterial()) {
    return {isOver: true, winner: 'draw', reason: 'insufficient_material'};
  }
  if (chess.isDraw()) {
    return {isOver: true, winner: 'draw', reason: 'fifty_move_rule'};
  }
  return {isOver: true, winner: 'draw', reason: 'agreement'};
}

export function getCapturedPiecesFromFen(fen: string): {
  capturedByWhite: PieceType[];
  capturedByBlack: PieceType[];
  materialAdvantageWhite: number;
} {
  const startCounts: Record<PieceType, number> = {k: 1, q: 1, r: 2, b: 2, n: 2, p: 8};
  const currentW: Record<PieceType, number> = {k: 0, q: 0, r: 0, b: 0, n: 0, p: 0};
  const currentB: Record<PieceType, number> = {k: 0, q: 0, r: 0, b: 0, n: 0, p: 0};
  const values: Record<PieceType, number> = {k: 0, q: 9, r: 5, b: 3, n: 3, p: 1};

  const chess = new Chess(fen);
  let whiteMat = 0;
  let blackMat = 0;
  for (const row of chess.board()) {
    for (const cell of row) {
      if (!cell) continue;
      if (cell.color === 'w') {
        currentW[cell.type] += 1;
        whiteMat += values[cell.type];
      } else {
        currentB[cell.type] += 1;
        blackMat += values[cell.type];
      }
    }
  }

  const order: PieceType[] = ['q', 'r', 'b', 'n', 'p'];
  const capturedByWhite: PieceType[] = [];
  const capturedByBlack: PieceType[] = [];
  for (const type of order) {
    const missingB = Math.max(0, startCounts[type] - currentB[type]);
    for (let i = 0; i < missingB; i++) capturedByWhite.push(type);
    const missingW = Math.max(0, startCounts[type] - currentW[type]);
    for (let i = 0; i < missingW; i++) capturedByBlack.push(type);
  }

  return {
    capturedByWhite,
    capturedByBlack,
    materialAdvantageWhite: whiteMat - blackMat,
  };
}

interface OpeningEntry {
  moves: string[];
  name: string;
}

const OPENING_BOOK: OpeningEntry[] = [
  {moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6'], name: 'Ruy Lopez · Morphy Defense'},
  {moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5'], name: 'Ruy Lopez (Spanish Opening)'},
  {moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Bc5'], name: 'Italian Game · Giuoco Piano'},
  {moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4', 'Nf6'], name: 'Italian Game · Two Knights Defense'},
  {moves: ['e4', 'e5', 'Nf3', 'Nc6', 'Bc4'], name: 'Italian Game'},
  {moves: ['e4', 'e5', 'Nf3', 'Nc6', 'd4'], name: 'Scotch Game'},
  {moves: ['e4', 'e5', 'Nf3', 'Nf6'], name: "Petrov's Defense"},
  {moves: ['e4', 'e5', 'Nc3'], name: 'Vienna Game'},
  {moves: ['e4', 'e5', 'f4'], name: "King's Gambit"},
  {moves: ['e4', 'c5', 'Nf3', 'd6', 'd4', 'cxd4', 'Nxd4', 'Nf6', 'Nc3', 'a6'], name: 'Sicilian Defense · Najdorf'},
  {moves: ['e4', 'c5', 'Nf3', 'Nc6', 'd4'], name: 'Sicilian Defense · Open'},
  {moves: ['e4', 'c5', 'c3'], name: 'Sicilian Defense · Alapin'},
  {moves: ['e4', 'c5'], name: 'Sicilian Defense'},
  {moves: ['e4', 'e6', 'd4', 'd5', 'Nc3'], name: 'French Defense · Classical/Winawer'},
  {moves: ['e4', 'e6', 'd4', 'd5'], name: 'French Defense'},
  {moves: ['e4', 'c6', 'd4', 'd5'], name: 'Caro-Kann Defense'},
  {moves: ['e4', 'd5'], name: 'Scandinavian Defense'},
  {moves: ['e4', 'd6', 'd4', 'Nf6', 'Nc3'], name: 'Pirc Defense'},
  {moves: ['d4', 'd5', 'c4', 'e6'], name: "Queen's Gambit Declined"},
  {moves: ['d4', 'd5', 'c4', 'c6'], name: 'Slav Defense'},
  {moves: ['d4', 'd5', 'c4', 'dxc4'], name: "Queen's Gambit Accepted"},
  {moves: ['d4', 'd5', 'c4'], name: "Queen's Gambit"},
  {moves: ['d4', 'd5', 'Bf4'], name: 'London System'},
  {moves: ['d4', 'Nf6', 'c4', 'g6', 'Nc3', 'Bg7'], name: "King's Indian Defense"},
  {moves: ['d4', 'Nf6', 'c4', 'e6', 'Nc3', 'Bb4'], name: 'Nimzo-Indian Defense'},
  {moves: ['d4', 'Nf6', 'c4', 'e6', 'g3'], name: 'Catalan Opening'},
  {moves: ['d4', 'Nf6', 'Bf4'], name: 'London System (vs Indian)'},
  {moves: ['c4', 'e5'], name: 'English Opening · Reversed Sicilian'},
  {moves: ['c4'], name: 'English Opening'},
  {moves: ['Nf3', 'd5'], name: 'Réti Opening'},
  {moves: ['e4'], name: "King's Pawn Opening"},
  {moves: ['d4'], name: "Queen's Pawn Opening"},
];

export function detectOpeningName(sanMoves: string[]): string {
  if (sanMoves.length === 0) return 'Vị trí khởi đầu';
  let bestMatch: OpeningEntry | null = null;
  for (const entry of OPENING_BOOK) {
    if (entry.moves.length <= sanMoves.length) {
      let ok = true;
      for (let i = 0; i < entry.moves.length; i++) {
        if (sanMoves[i] !== entry.moves[i]) {
          ok = false;
          break;
        }
      }
      if (ok && (!bestMatch || entry.moves.length > bestMatch.moves.length)) {
        bestMatch = entry;
      }
    }
  }
  return bestMatch?.name ?? 'Khai cuộc tự do';
}

export function uciToMoveParts(uci: string): {from: Square; to: Square; promotion?: PieceType} {
  const clean = uci.trim().toLowerCase();
  return {
    from: clean.slice(0, 2) as Square,
    to: clean.slice(2, 4) as Square,
    promotion: clean.length >= 5 ? (clean[4] as PieceType) : undefined,
  };
}

export function moveRecordToUci(move: Pick<ChessMoveRecord, 'from' | 'to' | 'promotion'>): string {
  return `${move.from}${move.to}${move.promotion ?? ''}`;
}

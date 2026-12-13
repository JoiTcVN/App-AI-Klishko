import crypto from 'node:crypto';
import type http from 'node:http';
import {Chess, type Square} from 'chess.js';
import {Server as SocketIOServer, type Socket} from 'socket.io';
import {verifyFirebaseIdToken} from '../middleware/authUser.ts';

export type PieceColor = 'w' | 'b';
export type PieceType = 'k' | 'q' | 'r' | 'b' | 'n' | 'p';
export type GameOutcome = 'white_win' | 'black_win' | 'draw';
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

export interface ServerTimeControl {
  id: string;
  label: string;
  category: 'bullet' | 'blitz' | 'rapid' | 'classical' | 'unlimited' | 'custom';
  initialSeconds: number;
  incrementSeconds: number;
}

export interface ServerRoomPlayer {
  uid: string;
  displayName: string;
  photoURL?: string;
  elo: number;
  color: PieceColor;
  connected: boolean;
  joinedAt: number;
}

export interface ServerMoveRecord {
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

export interface PublicRoomState {
  roomId: string;
  kind: 'friend' | 'matchmaking';
  matchMode: 'casual' | 'custom' | 'quick' | 'ranked';
  hostUid: string;
  status: 'waiting' | 'active' | 'finished';
  fen: string;
  pgn: string;
  turn: PieceColor;
  moves: ServerMoveRecord[];
  players: Partial<Record<PieceColor, ServerRoomPlayer>>;
  timeControl: ServerTimeControl;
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

interface InternalRoom extends PublicRoomState {
  chess: Chess;
}

interface MatchQueueTicket {
  socketId: string;
  uid: string;
  displayName: string;
  photoURL?: string;
  elo: number;
  mode: 'quick' | 'ranked' | 'casual' | 'custom';
  timeControl: ServerTimeControl;
  joinedAt: number;
}

const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const rooms = new Map<string, InternalRoom>();
const matchmakingQueue: MatchQueueTicket[] = [];
let ioRef: SocketIOServer | null = null;

function generateCryptographicRoomId(): string {
  // 7 bytes -> 10 base64url chars, unpredictable
  return crypto.randomBytes(7).toString('base64url');
}

function sanitizeTimeControl(raw?: Partial<ServerTimeControl>): ServerTimeControl {
  const initialSeconds =
    typeof raw?.initialSeconds === 'number' && Number.isFinite(raw.initialSeconds)
      ? Math.max(0, Math.min(7200, Math.round(raw.initialSeconds)))
      : 600;
  const incrementSeconds =
    typeof raw?.incrementSeconds === 'number' && Number.isFinite(raw.incrementSeconds)
      ? Math.max(0, Math.min(120, Math.round(raw.incrementSeconds)))
      : 0;
  const validCategories = ['bullet', 'blitz', 'rapid', 'classical', 'unlimited', 'custom'] as const;
  const category =
    typeof raw?.category === 'string' &&
    (validCategories as readonly string[]).includes(raw.category)
      ? (raw.category as ServerTimeControl['category'])
      : initialSeconds === 0
        ? 'unlimited'
        : 'rapid';
  const label =
    typeof raw?.label === 'string' && raw.label.trim()
      ? raw.label.trim().slice(0, 48)
      : initialSeconds === 0
        ? 'Không giới hạn'
        : `${Math.round(initialSeconds / 60)}+${incrementSeconds}`;

  return {
    id: typeof raw?.id === 'string' ? raw.id.slice(0, 40) : `${category}-${initialSeconds}-${incrementSeconds}`,
    label,
    category,
    initialSeconds,
    incrementSeconds,
  };
}

function toPublicRoomState(room: InternalRoom): PublicRoomState {
  const {chess: _chess, ...rest} = room;
  return {
    ...rest,
    players: {
      ...(rest.players.w ? {w: {...rest.players.w}} : {}),
      ...(rest.players.b ? {b: {...rest.players.b}} : {}),
    },
    moves: [...rest.moves],
    rematchRequestedBy: [...rest.rematchRequestedBy],
  };
}

export function getPublicRoomSummary(roomId: string): PublicRoomState | null {
  const room = rooms.get(roomId);
  if (!room || Date.now() > room.expiresAt) return null;
  return toPublicRoomState(room);
}

function computeEloDelta(whiteElo: number, blackElo: number, outcome: GameOutcome): {w: number; b: number} {
  const k = 32;
  const expectedW = 1 / (1 + Math.pow(10, (blackElo - whiteElo) / 400));
  const actualW = outcome === 'white_win' ? 1 : outcome === 'black_win' ? 0 : 0.5;
  const deltaW = Math.round(k * (actualW - expectedW));
  return {w: deltaW, b: -deltaW};
}

function finalizeRoomOutcome(room: InternalRoom, winner: GameOutcome, reason: GameEndReason): void {
  if (room.status === 'finished') return;
  room.status = 'finished';
  room.winner = winner;
  room.endReason = reason;
  room.lastTickAt = null;
  room.drawOfferBy = null;
  room.expiresAt = Date.now() + ROOM_TTL_MS;

  if (room.matchMode === 'ranked' && room.players.w && room.players.b) {
    room.eloDelta = computeEloDelta(room.players.w.elo, room.players.b.elo, winner);
  }
}

function updateClockBeforeAction(room: InternalRoom): boolean {
  if (room.status !== 'active' || room.timeControl.initialSeconds === 0) return false;
  if (room.lastTickAt === null || room.moves.length === 0) {
    room.lastTickAt = Date.now();
    return false;
  }

  const now = Date.now();
  const elapsed = Math.max(0, now - room.lastTickAt);
  room.lastTickAt = now;

  if (room.turn === 'w') {
    room.whiteTimeMs = Math.max(0, room.whiteTimeMs - elapsed);
    if (room.whiteTimeMs <= 0) {
      finalizeRoomOutcome(room, 'black_win', 'timeout');
      return true;
    }
  } else {
    room.blackTimeMs = Math.max(0, room.blackTimeMs - elapsed);
    if (room.blackTimeMs <= 0) {
      finalizeRoomOutcome(room, 'white_win', 'timeout');
      return true;
    }
  }
  return false;
}

function broadcastRoomState(room: InternalRoom): void {
  if (!ioRef) return;
  ioRef.to(room.roomId).emit('room:state', toPublicRoomState(room));
}

function getSocketUserColor(room: InternalRoom, uid: string): PieceColor | null {
  if (room.players.w?.uid === uid) return 'w';
  if (room.players.b?.uid === uid) return 'b';
  return null;
}

function removeSocketFromQueue(socketId: string, uid?: string): void {
  for (let i = matchmakingQueue.length - 1; i >= 0; i--) {
    if (matchmakingQueue[i].socketId === socketId || (uid && matchmakingQueue[i].uid === uid)) {
      matchmakingQueue.splice(i, 1);
    }
  }
}

function tryMatchmakingPairs(): void {
  if (!ioRef || matchmakingQueue.length < 2) return;
  const now = Date.now();

  for (let i = 0; i < matchmakingQueue.length; i++) {
    const a = matchmakingQueue[i];
    const waitSecA = (now - a.joinedAt) / 1000;
    const eloRangeA = a.mode === 'ranked' ? Math.min(600, 150 + waitSecA * 25) : 5000;

    for (let j = i + 1; j < matchmakingQueue.length; j++) {
      const b = matchmakingQueue[j];
      if (a.uid === b.uid) continue;
      if (a.mode !== b.mode) continue;
      // Match time controls for ranked/custom; quick accepts compatible rapid/blitz
      if (a.mode !== 'quick' && a.timeControl.initialSeconds !== b.timeControl.initialSeconds) {
        continue;
      }
      if (a.mode === 'ranked' && Math.abs(a.elo - b.elo) > eloRangeA) {
        continue;
      }

      // Matched! Remove both from queue (higher index first)
      matchmakingQueue.splice(j, 1);
      matchmakingQueue.splice(i, 1);

      const whiteIsA = crypto.randomInt(0, 2) === 0;
      const whiteTicket = whiteIsA ? a : b;
      const blackTicket = whiteIsA ? b : a;
      const roomId = generateCryptographicRoomId();
      const tc = a.timeControl;
      const initialMs = tc.initialSeconds * 1000;
      const chess = new Chess();

      const room: InternalRoom = {
        roomId,
        kind: 'matchmaking',
        matchMode: a.mode,
        hostUid: whiteTicket.uid,
        status: 'active',
        fen: chess.fen(),
        pgn: '',
        turn: 'w',
        moves: [],
        players: {
          w: {
            uid: whiteTicket.uid,
            displayName: whiteTicket.displayName,
            photoURL: whiteTicket.photoURL,
            elo: whiteTicket.elo,
            color: 'w',
            connected: true,
            joinedAt: now,
          },
          b: {
            uid: blackTicket.uid,
            displayName: blackTicket.displayName,
            photoURL: blackTicket.photoURL,
            elo: blackTicket.elo,
            color: 'b',
            connected: true,
            joinedAt: now,
          },
        },
        timeControl: tc,
        whiteTimeMs: initialMs,
        blackTimeMs: initialMs,
        lastTickAt: now,
        drawOfferBy: null,
        rematchRequestedBy: [],
        winner: null,
        endReason: null,
        createdAt: now,
        expiresAt: now + ROOM_TTL_MS,
        chess,
      };

      rooms.set(roomId, room);

      const sockA = ioRef.sockets.sockets.get(a.socketId);
      const sockB = ioRef.sockets.sockets.get(b.socketId);
      sockA?.join(roomId);
      sockB?.join(roomId);

      const payload = toPublicRoomState(room);
      sockA?.emit('matchmaking:matched', payload);
      sockB?.emit('matchmaking:matched', payload);
      broadcastRoomState(room);
      return;
    }
  }
}

export function attachChessSocketServer(
  httpServer: http.Server,
  isAllowedOriginFn: (origin?: string) => boolean,
): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    cors: {
      origin: (origin, cb) => {
        if (!origin || isAllowedOriginFn(origin)) {
          cb(null, true);
        } else {
          cb(new Error('Origin not allowed for Socket.IO'));
        }
      },
      credentials: true,
    },
  });

  ioRef = io;

  // Verify Firebase ID token on handshake
  io.use(async (socket, next) => {
    try {
      const token =
        typeof socket.handshake.auth?.token === 'string'
          ? socket.handshake.auth.token.trim()
          : '';
      if (!token) {
        next(new Error('AUTH_REQUIRED'));
        return;
      }
      const user = await verifyFirebaseIdToken(token);
      if (!user.emailVerified) {
        next(new Error('EMAIL_NOT_VERIFIED'));
        return;
      }
      socket.data.uid = user.uid;
      socket.data.email = user.email;
      next();
    } catch {
      next(new Error('INVALID_FIREBASE_TOKEN'));
    }
  });

  io.on('connection', (socket: Socket) => {
    const uid = String(socket.data.uid);

    socket.on(
      'room:create',
      (
        payload: {
          matchMode?: 'casual' | 'custom';
          preferredColor?: 'w' | 'b' | 'random';
          timeControl?: Partial<ServerTimeControl>;
          displayName?: string;
          photoURL?: string;
          elo?: number;
        },
        ack?: (res: {ok: boolean; room?: PublicRoomState; error?: string}) => void,
      ) => {
        const matchMode = payload?.matchMode === 'custom' ? 'custom' : 'casual';
        const tc = sanitizeTimeControl(payload?.timeControl);
        const preferred = payload?.preferredColor ?? 'w';
        const assignedColor: PieceColor =
          preferred === 'random'
            ? crypto.randomInt(0, 2) === 0
              ? 'w'
              : 'b'
            : preferred === 'b'
              ? 'b'
              : 'w';

        const roomId = generateCryptographicRoomId();
        const now = Date.now();
        const chess = new Chess();
        const initialMs = tc.initialSeconds * 1000;

        const player: ServerRoomPlayer = {
          uid,
          displayName: String(payload?.displayName || 'Witcher').slice(0, 60),
          photoURL: typeof payload?.photoURL === 'string' ? payload.photoURL.slice(0, 512) : undefined,
          elo: typeof payload?.elo === 'number' ? Math.max(100, Math.min(3500, Math.round(payload.elo))) : 1200,
          color: assignedColor,
          connected: true,
          joinedAt: now,
        };

        const room: InternalRoom = {
          roomId,
          kind: 'friend',
          matchMode,
          hostUid: uid,
          status: 'waiting',
          fen: chess.fen(),
          pgn: '',
          turn: 'w',
          moves: [],
          players: {[assignedColor]: player},
          timeControl: tc,
          whiteTimeMs: initialMs,
          blackTimeMs: initialMs,
          lastTickAt: null,
          drawOfferBy: null,
          rematchRequestedBy: [],
          winner: null,
          endReason: null,
          createdAt: now,
          expiresAt: now + ROOM_TTL_MS,
          chess,
        };

        rooms.set(roomId, room);
        socket.join(roomId);
        const pub = toPublicRoomState(room);
        ack?.({ok: true, room: pub});
        socket.emit('room:state', pub);
      },
    );

    socket.on(
      'room:join',
      (
        payload: {
          roomId?: string;
          displayName?: string;
          photoURL?: string;
          elo?: number;
        },
        ack?: (res: {ok: boolean; room?: PublicRoomState; error?: string}) => void,
      ) => {
        const roomId = String(payload?.roomId || '').trim();
        const room = rooms.get(roomId);
        if (!room || Date.now() > room.expiresAt) {
          ack?.({ok: false, error: 'Phòng không tồn tại hoặc đã hết hạn.'});
          return;
        }

        const existingColor = getSocketUserColor(room, uid);
        if (existingColor) {
          // Reconnect seamlessly
          const p = room.players[existingColor]!;
          p.connected = true;
          room.expiresAt = Date.now() + ROOM_TTL_MS;
          socket.join(roomId);
          const pub = toPublicRoomState(room);
          ack?.({ok: true, room: pub});
          broadcastRoomState(room);
          return;
        }

        const openColor: PieceColor | null = !room.players.w
          ? 'w'
          : !room.players.b
            ? 'b'
            : null;
        if (!openColor) {
          ack?.({ok: false, error: 'Phòng đã đủ 2 người chơi.'});
          return;
        }

        const now = Date.now();
        room.players[openColor] = {
          uid,
          displayName: String(payload?.displayName || 'Opponent').slice(0, 60),
          photoURL: typeof payload?.photoURL === 'string' ? payload.photoURL.slice(0, 512) : undefined,
          elo: typeof payload?.elo === 'number' ? Math.max(100, Math.min(3500, Math.round(payload.elo))) : 1200,
          color: openColor,
          connected: true,
          joinedAt: now,
        };

        if (room.players.w && room.players.b && room.status === 'waiting') {
          room.status = 'active';
          room.lastTickAt = now;
        }
        room.expiresAt = now + ROOM_TTL_MS;

        socket.join(roomId);
        const pub = toPublicRoomState(room);
        ack?.({ok: true, room: pub});
        broadcastRoomState(room);
      },
    );

    socket.on(
      'move:make',
      (
        payload: {roomId?: string; from?: string; to?: string; promotion?: string},
        ack?: (res: {ok: boolean; error?: string}) => void,
      ) => {
        const roomId = String(payload?.roomId || '').trim();
        const room = rooms.get(roomId);
        if (!room) {
          ack?.({ok: false, error: 'Phòng không tồn tại.'});
          return;
        }
        if (room.status !== 'active') {
          ack?.({ok: false, error: 'Trận đấu chưa bắt đầu hoặc đã kết thúc.'});
          return;
        }

        const userColor = getSocketUserColor(room, uid);
        if (!userColor) {
          ack?.({ok: false, error: 'Bạn không phải người chơi trong phòng này.'});
          return;
        }
        if (room.turn !== userColor) {
          ack?.({ok: false, error: 'Chưa tới lượt của bạn.'});
          return;
        }

        const timedOut = updateClockBeforeAction(room);
        if (timedOut) {
          broadcastRoomState(room);
          ack?.({ok: false, error: 'Đã hết thời gian.'});
          return;
        }

        const fenBefore = room.chess.fen();
        let moved;
        try {
          moved = room.chess.move({
            from: String(payload?.from || '') as Square,
            to: String(payload?.to || '') as Square,
            promotion: payload?.promotion as PieceType | undefined,
          });
        } catch {
          moved = null;
        }

        if (!moved) {
          ack?.({ok: false, error: 'Nước đi không hợp lệ.'});
          return;
        }

        // Apply increment for the player who just moved
        if (room.timeControl.initialSeconds > 0 && room.timeControl.incrementSeconds > 0) {
          const incMs = room.timeControl.incrementSeconds * 1000;
          if (userColor === 'w') room.whiteTimeMs += incMs;
          else room.blackTimeMs += incMs;
        }

        const ply = room.moves.length + 1;
        const record: ServerMoveRecord = {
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
          fenAfter: room.chess.fen(),
          timestampMs: Date.now(),
          isCheck: room.chess.isCheck(),
          isCheckmate: room.chess.isCheckmate(),
        };

        room.moves.push(record);
        room.fen = room.chess.fen();
        room.pgn = room.chess.pgn();
        room.turn = room.chess.turn();
        room.drawOfferBy = null;
        room.expiresAt = Date.now() + ROOM_TTL_MS;

        if (room.chess.isGameOver()) {
          if (room.chess.isCheckmate()) {
            finalizeRoomOutcome(
              room,
              moved.color === 'w' ? 'white_win' : 'black_win',
              'checkmate',
            );
          } else if (room.chess.isStalemate()) {
            finalizeRoomOutcome(room, 'draw', 'stalemate');
          } else if (room.chess.isThreefoldRepetition()) {
            finalizeRoomOutcome(room, 'draw', 'threefold_repetition');
          } else if (room.chess.isInsufficientMaterial()) {
            finalizeRoomOutcome(room, 'draw', 'insufficient_material');
          } else {
            finalizeRoomOutcome(room, 'draw', 'fifty_move_rule');
          }
        }

        ack?.({ok: true});
        broadcastRoomState(room);
      },
    );

    socket.on('game:resign', (payload: {roomId?: string}) => {
      const room = rooms.get(String(payload?.roomId || '').trim());
      if (!room || room.status !== 'active') return;
      const color = getSocketUserColor(room, uid);
      if (!color) return;
      finalizeRoomOutcome(room, color === 'w' ? 'black_win' : 'white_win', 'resignation');
      broadcastRoomState(room);
    });

    socket.on('game:draw_offer', (payload: {roomId?: string}) => {
      const room = rooms.get(String(payload?.roomId || '').trim());
      if (!room || room.status !== 'active') return;
      const color = getSocketUserColor(room, uid);
      if (!color) return;
      room.drawOfferBy = color;
      broadcastRoomState(room);
    });

    socket.on('game:draw_respond', (payload: {roomId?: string; accept?: boolean}) => {
      const room = rooms.get(String(payload?.roomId || '').trim());
      if (!room || room.status !== 'active' || !room.drawOfferBy) return;
      const color = getSocketUserColor(room, uid);
      if (!color || color === room.drawOfferBy) return;
      if (payload.accept) {
        finalizeRoomOutcome(room, 'draw', 'agreement');
      } else {
        room.drawOfferBy = null;
      }
      broadcastRoomState(room);
    });

    socket.on('game:rematch_request', (payload: {roomId?: string}) => {
      const room = rooms.get(String(payload?.roomId || '').trim());
      if (!room || room.status !== 'finished') return;
      const color = getSocketUserColor(room, uid);
      if (!color) return;
      if (!room.rematchRequestedBy.includes(color)) {
        room.rematchRequestedBy.push(color);
      }
      if (room.rematchRequestedBy.includes('w') && room.rematchRequestedBy.includes('b')) {
        // Swap colors and reset board for rematch
        const prevW = room.players.w;
        const prevB = room.players.b;
        if (prevW) prevW.color = 'b';
        if (prevB) prevB.color = 'w';
        room.players = {
          ...(prevB ? {w: prevB} : {}),
          ...(prevW ? {b: prevW} : {}),
        };
        const chess = new Chess();
        const initialMs = room.timeControl.initialSeconds * 1000;
        room.chess = chess;
        room.fen = chess.fen();
        room.pgn = '';
        room.turn = 'w';
        room.moves = [];
        room.status = 'active';
        room.whiteTimeMs = initialMs;
        room.blackTimeMs = initialMs;
        room.lastTickAt = Date.now();
        room.winner = null;
        room.endReason = null;
        room.eloDelta = undefined;
        room.drawOfferBy = null;
        room.rematchRequestedBy = [];
      }
      broadcastRoomState(room);
    });

    socket.on(
      'matchmaking:join',
      (
        payload: {
          mode?: 'quick' | 'ranked' | 'casual' | 'custom';
          timeControl?: Partial<ServerTimeControl>;
          displayName?: string;
          photoURL?: string;
          elo?: number;
        },
        ack?: (res: {ok: boolean; queueSize?: number}) => void,
      ) => {
        removeSocketFromQueue(socket.id, uid);
        const mode =
          payload?.mode === 'ranked' ||
          payload?.mode === 'casual' ||
          payload?.mode === 'custom'
            ? payload.mode
            : 'quick';
        const tc = sanitizeTimeControl(payload?.timeControl);
        matchmakingQueue.push({
          socketId: socket.id,
          uid,
          displayName: String(payload?.displayName || 'Witcher').slice(0, 60),
          photoURL: typeof payload?.photoURL === 'string' ? payload.photoURL.slice(0, 512) : undefined,
          elo: typeof payload?.elo === 'number' ? Math.max(100, Math.min(3500, Math.round(payload.elo))) : 1200,
          mode,
          timeControl: tc,
          joinedAt: Date.now(),
        });
        ack?.({ok: true, queueSize: matchmakingQueue.length});
        tryMatchmakingPairs();
      },
    );

    socket.on('matchmaking:cancel', () => {
      removeSocketFromQueue(socket.id, uid);
    });

    socket.on('room:leave', (payload: {roomId?: string}) => {
      const roomId = String(payload?.roomId || '').trim();
      socket.leave(roomId);
      const room = rooms.get(roomId);
      if (!room) return;
      const color = getSocketUserColor(room, uid);
      if (color && room.players[color]) {
        room.players[color]!.connected = false;
        broadcastRoomState(room);
      }
    });

    socket.on('disconnect', () => {
      removeSocketFromQueue(socket.id, uid);
      for (const room of rooms.values()) {
        const color = getSocketUserColor(room, uid);
        if (color && room.players[color]) {
          room.players[color]!.connected = false;
          broadcastRoomState(room);
        }
      }
    });
  });

  // Periodic authoritative clock timeout check + expired room GC
  setInterval(() => {
    const now = Date.now();
    for (const [roomId, room] of rooms.entries()) {
      if (now > room.expiresAt) {
        rooms.delete(roomId);
        continue;
      }
      if (room.status === 'active' && room.timeControl.initialSeconds > 0 && room.moves.length > 0 && room.lastTickAt !== null) {
        const elapsed = now - room.lastTickAt;
        const remaining = (room.turn === 'w' ? room.whiteTimeMs : room.blackTimeMs) - elapsed;
        if (remaining <= 0) {
          updateClockBeforeAction(room);
          broadcastRoomState(room);
        }
      }
    }
    tryMatchmakingPairs();
  }, 1000);

  return io;
}

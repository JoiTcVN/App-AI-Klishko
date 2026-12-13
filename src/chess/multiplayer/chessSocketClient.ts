import {io, Socket} from 'socket.io-client';
import {auth} from '../../firebase';
import {MultiplayerRoomState, TimeControlConfig} from '../types/chess';

class ChessSocketClient {
  private socket: Socket | null = null;

  async connect(): Promise<Socket> {
    if (this.socket?.connected) return this.socket;
    const user = auth.currentUser;
    if (!user) {
      throw new Error('Bạn cần đăng nhập Google để chơi trực tuyến.');
    }
    const token = await user.getIdToken();

    if (this.socket) {
      this.socket.auth = {token};
      if (!this.socket.connected) {
        this.socket.connect();
      }
      return this.socket;
    }

    const socket = io({
      path: '/socket.io',
      auth: {token},
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 8,
    });

    this.socket = socket;
    return new Promise<Socket>((resolve, reject) => {
      const onConnect = () => {
        socket.off('connect_error', onErr);
        resolve(socket);
      };
      const onErr = (err: Error) => {
        socket.off('connect', onConnect);
        reject(new Error(err.message || 'Không thể kết nối máy chủ phòng chơi.'));
      };
      socket.once('connect', onConnect);
      socket.once('connect_error', onErr);
    });
  }

  getSocket(): Socket | null {
    return this.socket;
  }

  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
    }
  }

  async createFriendRoom(input: {
    matchMode: 'casual' | 'custom';
    preferredColor: 'w' | 'b' | 'random';
    timeControl: TimeControlConfig;
    displayName: string;
    photoURL?: string;
    elo: number;
  }): Promise<MultiplayerRoomState> {
    const s = await this.connect();
    return new Promise((resolve, reject) => {
      s.emit('room:create', input, (res: {ok: boolean; room?: MultiplayerRoomState; error?: string}) => {
        if (res?.ok && res.room) resolve(res.room);
        else reject(new Error(res?.error || 'Không thể tạo phòng.'));
      });
    });
  }

  async joinRoom(input: {
    roomId: string;
    displayName: string;
    photoURL?: string;
    elo: number;
  }): Promise<MultiplayerRoomState> {
    const s = await this.connect();
    return new Promise((resolve, reject) => {
      s.emit('room:join', input, (res: {ok: boolean; room?: MultiplayerRoomState; error?: string}) => {
        if (res?.ok && res.room) resolve(res.room);
        else reject(new Error(res?.error || 'Không thể tham gia phòng.'));
      });
    });
  }

  async makeMove(input: {
    roomId: string;
    from: string;
    to: string;
    promotion?: string;
  }): Promise<void> {
    const s = await this.connect();
    return new Promise((resolve, reject) => {
      s.emit('move:make', input, (res: {ok: boolean; error?: string}) => {
        if (res?.ok) resolve();
        else reject(new Error(res?.error || 'Nước đi bị từ chối bởi máy chủ.'));
      });
    });
  }

  async joinMatchmaking(input: {
    mode: 'quick' | 'ranked' | 'casual' | 'custom';
    timeControl: TimeControlConfig;
    displayName: string;
    photoURL?: string;
    elo: number;
  }): Promise<void> {
    const s = await this.connect();
    return new Promise((resolve) => {
      s.emit('matchmaking:join', input, () => resolve());
    });
  }

  cancelMatchmaking(): void {
    this.socket?.emit('matchmaking:cancel');
  }

  resign(roomId: string): void {
    this.socket?.emit('game:resign', {roomId});
  }

  offerDraw(roomId: string): void {
    this.socket?.emit('game:draw_offer', {roomId});
  }

  respondDraw(roomId: string, accept: boolean): void {
    this.socket?.emit('game:draw_respond', {roomId, accept});
  }

  requestRematch(roomId: string): void {
    this.socket?.emit('game:rematch_request', {roomId});
  }

  leaveRoom(roomId: string): void {
    this.socket?.emit('room:leave', {roomId});
  }
}

export const chessSocketClient = new ChessSocketClient();

import {useState} from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Link2,
  Loader2,
  Plus,
  Swords,
  UserPlus,
} from 'lucide-react';
import {TIME_CONTROL_PRESETS} from '../assets/witcherPieceManifest';
import {chessSocketClient} from '../multiplayer/chessSocketClient';
import {MultiplayerRoomState, TimeControlConfig} from '../types/chess';

interface MultiplayerLobbyProps {
  initialTab: 'friend' | 'matchmaking';
  displayName: string;
  photoURL?: string;
  elo: number;
  initialJoinRoomId?: string | null;
  onBack: () => void;
  onEnterRoom: (room: MultiplayerRoomState) => void;
}

export function MultiplayerLobby({
  initialTab,
  displayName,
  photoURL,
  elo,
  initialJoinRoomId,
  onBack,
  onEnterRoom,
}: MultiplayerLobbyProps) {
  const [tab, setTab] = useState<'friend' | 'matchmaking'>(initialTab);
  const [preferredColor, setPreferredColor] = useState<'w' | 'b' | 'random'>('random');
  const [friendMode, setFriendMode] = useState<'casual' | 'custom'>('casual');
  const [timeControlId, setTimeControlId] = useState<string>('rapid-10-0');
  const [customMin, setCustomMin] = useState(10);
  const [customInc, setCustomInc] = useState(5);
  const [joinRoomIdInput, setJoinRoomIdInput] = useState(initialJoinRoomId || '');
  const [createdRoom, setCreatedRoom] = useState<MultiplayerRoomState | null>(null);
  const [copiedType, setCopiedType] = useState<'id' | 'link' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Matchmaking state
  const [mmMode, setMmMode] = useState<'quick' | 'ranked' | 'casual' | 'custom'>('ranked');
  const [searching, setSearching] = useState(false);

  const selectedTimeControl: TimeControlConfig =
    friendMode === 'custom' || mmMode === 'custom'
      ? {
          id: `custom-${customMin}-${customInc}`,
          label: `Custom ${customMin}+${customInc}`,
          category: 'custom',
          initialSeconds: Math.max(60, Math.min(7200, customMin * 60)),
          incrementSeconds: Math.max(0, Math.min(60, customInc)),
        }
      : TIME_CONTROL_PRESETS.find((t) => t.id === timeControlId) ?? TIME_CONTROL_PRESETS[5];

  const handleCreateRoom = async () => {
    setBusy(true);
    setError(null);
    try {
      const room = await chessSocketClient.createFriendRoom({
        matchMode: friendMode,
        preferredColor,
        timeControl: selectedTimeControl,
        displayName,
        photoURL,
        elo,
      });
      setCreatedRoom(room);
      onEnterRoom(room);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo phòng.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinRoomIdInput.trim().replace(/^.*\/chess\/room\//i, '').trim();
    if (!cleaned) {
      setError('Vui lòng nhập Mã phòng hoặc dán đường link mời.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const room = await chessSocketClient.joinRoom({
        roomId: cleaned,
        displayName,
        photoURL,
        elo,
      });
      onEnterRoom(room);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tham gia phòng.');
    } finally {
      setBusy(false);
    }
  };

  const handleStartMatchmaking = async () => {
    setError(null);
    setSearching(true);
    try {
      const socket = await chessSocketClient.connect();
      const onMatched = (room: MultiplayerRoomState) => {
        socket.off('matchmaking:matched', onMatched);
        setSearching(false);
        onEnterRoom(room);
      };
      socket.once('matchmaking:matched', onMatched);

      await chessSocketClient.joinMatchmaking({
        mode: mmMode,
        timeControl:
          mmMode === 'custom'
            ? {
                id: `custom-${customMin}-${customInc}`,
                label: `Custom ${customMin}+${customInc}`,
                category: 'custom',
                initialSeconds: customMin * 60,
                incrementSeconds: customInc,
              }
            : TIME_CONTROL_PRESETS.find((t) => t.id === timeControlId) ?? TIME_CONTROL_PRESETS[5],
        displayName,
        photoURL,
        elo,
      });
    } catch (err) {
      setSearching(false);
      setError(err instanceof Error ? err.message : 'Không thể vào hàng đợi ghép trận.');
    }
  };

  const handleCancelMatchmaking = () => {
    chessSocketClient.cancelMatchmaking();
    setSearching(false);
  };

  const copyText = async (val: string, kind: 'id' | 'link') => {
    try {
      await navigator.clipboard.writeText(val);
      setCopiedType(kind);
      setTimeout(() => setCopiedType(null), 2000);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  return (
    <div className="space-y-6 rounded-2xl border border-[#A58A56]/30 bg-[#141311] p-6 text-[#E6E0D2]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (searching) handleCancelMatchmaking();
              onBack();
            }}
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-[#202020] text-[#E6E0D2] hover:border-[#A58A56] cursor-pointer"
            aria-label="Quay lại"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h2 className="font-['Cinzel',serif] text-2xl font-bold text-[#E6E0D2]">
              Đấu Trường Trực Tuyến
            </h2>
            <p className="text-xs text-[#B8B8B8]">
              Đồng bộ thời gian thực qua Socket.IO · Xác minh nước đi và đồng hồ trên máy chủ
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#1B1A17] p-1">
          <button
            type="button"
            onClick={() => setTab('friend')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === 'friend' ? 'bg-[#A58A56] text-[#101010]' : 'text-[#B8B8B8] hover:text-[#E6E0D2]'
            }`}
          >
            Đấu với Bạn bè
          </button>
          <button
            type="button"
            onClick={() => setTab('matchmaking')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === 'matchmaking' ? 'bg-[#A58A56] text-[#101010]' : 'text-[#B8B8B8] hover:text-[#E6E0D2]'
            }`}
          >
            Ghép trận Trực tuyến
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-[#8F1D1D]/70 bg-[#8F1D1D]/15 px-4 py-3 text-xs text-[#F5C2C0]">
          {error}
        </div>
      )}

      {tab === 'friend' ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Create Friend Room */}
          <div className="space-y-4 rounded-xl border border-white/10 bg-[#191815] p-5">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-[#A58A56]" />
              <h3 className="font-['Cinzel',serif] text-base font-bold">Tạo phòng mời bạn bè</h3>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setFriendMode('casual')}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  friendMode === 'casual'
                    ? 'border-[#A58A56] bg-[#29231A] text-[#E6E0D2]'
                    : 'border-white/10 bg-[#121210] text-[#B8B8B8]'
                }`}
              >
                Casual (Giao hữu)
              </button>
              <button
                type="button"
                onClick={() => setFriendMode('custom')}
                className={`rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                  friendMode === 'custom'
                    ? 'border-[#A58A56] bg-[#29231A] text-[#E6E0D2]'
                    : 'border-white/10 bg-[#121210] text-[#B8B8B8]'
                }`}
              >
                Custom (Tùy chỉnh giờ)
              </button>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs text-[#B8B8B8]">Màu quân của bạn</span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  {id: 'w' as const, label: 'Trắng'},
                  {id: 'random' as const, label: 'Ngẫu nhiên'},
                  {id: 'b' as const, label: 'Đen'},
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setPreferredColor(c.id)}
                    className={`rounded-lg border py-2 text-xs font-medium cursor-pointer ${
                      preferredColor === c.id
                        ? 'border-[#A58A56] bg-[#29231A] text-[#E6E0D2]'
                        : 'border-white/10 bg-[#121210] text-[#B8B8B8]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {friendMode === 'casual' ? (
              <div className="space-y-1.5">
                <span className="text-xs text-[#B8B8B8]">Đồng hồ trận đấu</span>
                <select
                  value={timeControlId}
                  onChange={(e) => setTimeControlId(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#101010] px-3 py-2 text-xs text-[#E6E0D2]"
                >
                  {TIME_CONTROL_PRESETS.map((tc) => (
                    <option key={tc.id} value={tc.id}>
                      {tc.label}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs text-[#B8B8B8]">
                  <span>Phút</span>
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={customMin}
                    onChange={(e) => setCustomMin(Number(e.target.value) || 10)}
                    className="w-full rounded-lg border border-white/10 bg-[#101010] px-3 py-2 font-mono text-xs text-[#E6E0D2]"
                  />
                </label>
                <label className="space-y-1 text-xs text-[#B8B8B8]">
                  <span>Cộng giây</span>
                  <input
                    type="number"
                    min={0}
                    max={60}
                    value={customInc}
                    onChange={(e) => setCustomInc(Number(e.target.value) || 0)}
                    className="w-full rounded-lg border border-white/10 bg-[#101010] px-3 py-2 font-mono text-xs text-[#E6E0D2]"
                  />
                </label>
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={handleCreateRoom}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#A58A56] py-2.5 text-sm font-bold text-[#101010] hover:bg-[#BFA26B] disabled:opacity-50 cursor-pointer"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
              <span>Tạo phòng &amp; Lấy link mời</span>
            </button>

            {createdRoom && (
              <div className="space-y-2 rounded-lg border border-[#A58A56]/35 bg-[#12110F] p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#B8B8B8]">Mã phòng:</span>
                  <button
                    type="button"
                    onClick={() => void copyText(createdRoom.roomId, 'id')}
                    className="inline-flex items-center gap-1 font-mono font-bold text-[#A58A56] cursor-pointer"
                  >
                    <span>{createdRoom.roomId}</span>
                    {copiedType === 'id' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    void copyText(`${window.location.origin}/chess/room/${createdRoom.roomId}`, 'link')
                  }
                  className="flex w-full items-center justify-center gap-1.5 rounded border border-white/10 py-1.5 text-xs hover:bg-white/5 cursor-pointer"
                >
                  {copiedType === 'link' ? <Check className="h-3.5 w-3.5 text-[#A58A56]" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedType === 'link' ? 'Đã chép link mời' : 'Sao chép Link mời'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Join Friend Room */}
          <form
            onSubmit={handleJoinByCode}
            className="flex flex-col justify-between space-y-4 rounded-xl border border-white/10 bg-[#191815] p-5"
          >
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <UserPlus className="h-4 w-4 text-[#A58A56]" />
                <h3 className="font-['Cinzel',serif] text-base font-bold">Vào phòng bằng mã / link</h3>
              </div>
              <p className="text-xs leading-relaxed text-[#B8B8B8]">
                Dán đường link mời <span className="font-mono text-[#E6E0D2]">/chess/room/ROOM_ID</span> hoặc nhập trực tiếp mã phòng để bước vào bàn cờ cùng bạn bè.
              </p>
              <input
                type="text"
                value={joinRoomIdInput}
                onChange={(e) => setJoinRoomIdInput(e.target.value)}
                placeholder="Nhập Mã phòng hoặc dán link..."
                className="w-full rounded-lg border border-white/10 bg-[#101010] px-3.5 py-2.5 font-mono text-sm text-[#E6E0D2] placeholder-[#666666] focus:border-[#A58A56] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={busy || !joinRoomIdInput.trim()}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#A58A56] bg-[#242018] py-2.5 text-sm font-bold text-[#E6E0D2] hover:bg-[#322C20] disabled:opacity-50 cursor-pointer"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Swords className="h-4 w-4" />}
              <span>Tham gia phòng đấu</span>
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-5 rounded-xl border border-white/10 bg-[#191815] p-5">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              {id: 'quick' as const, label: 'Quick Match', desc: 'Ghép nhanh ngay lập tức'},
              {id: 'ranked' as const, label: 'Ranked Match', desc: 'Tính điểm ELO chính thức · Không Undo'},
              {id: 'casual' as const, label: 'Casual Match', desc: 'Giao hữu thoải mái, không mất ELO'},
              {id: 'custom' as const, label: 'Custom Match', desc: 'Tự chọn thời gian & cộng giây'},
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                disabled={searching}
                onClick={() => setMmMode(m.id)}
                className={`rounded-xl border p-3.5 text-left cursor-pointer ${
                  mmMode === m.id
                    ? 'border-[#A58A56] bg-[#28231B]'
                    : 'border-white/10 bg-[#121210] hover:border-white/25'
                }`}
              >
                <div className="text-xs font-bold text-[#E6E0D2]">{m.label}</div>
                <div className="mt-1 text-[11px] text-[#B8B8B8]">{m.desc}</div>
              </button>
            ))}
          </div>

          {mmMode === 'custom' ? (
            <div className="grid max-w-md grid-cols-2 gap-3">
              <label className="space-y-1 text-xs text-[#B8B8B8]">
                <span>Phút mỗi bên</span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={customMin}
                  onChange={(e) => setCustomMin(Number(e.target.value) || 10)}
                  className="w-full rounded-lg border border-white/10 bg-[#101010] px-3 py-2 font-mono text-xs text-[#E6E0D2]"
                />
              </label>
              <label className="space-y-1 text-xs text-[#B8B8B8]">
                <span>Cộng giây</span>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={customInc}
                  onChange={(e) => setCustomInc(Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-white/10 bg-[#101010] px-3 py-2 font-mono text-xs text-[#E6E0D2]"
                />
              </label>
            </div>
          ) : (
            <div className="max-w-xs space-y-1.5">
              <span className="text-xs text-[#B8B8B8]">Mốc thời gian ưu tiên</span>
              <select
                disabled={searching}
                value={timeControlId}
                onChange={(e) => setTimeControlId(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#101010] px-3 py-2 text-xs text-[#E6E0D2]"
              >
                {TIME_CONTROL_PRESETS.filter((t) => t.category !== 'unlimited').map((tc) => (
                  <option key={tc.id} value={tc.id}>
                    {tc.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-4">
            <div className="text-xs text-[#B8B8B8] tabular-nums">
              ELO hiện tại của Ngài: <span className="font-mono font-bold text-[#A58A56]">{elo}</span>
            </div>

            {searching ? (
              <div className="flex items-center gap-3">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#A58A56]">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Đang tìm đối thủ ({mmMode.toUpperCase()})...</span>
                </div>
                <button
                  type="button"
                  onClick={handleCancelMatchmaking}
                  className="rounded-lg border border-[#8F1D1D] bg-[#8F1D1D]/20 px-4 py-2 text-xs font-semibold text-[#F5C2C0] cursor-pointer"
                >
                  Hủy tìm
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleStartMatchmaking}
                className="inline-flex items-center gap-2 rounded-lg bg-[#A58A56] px-6 py-2.5 text-sm font-bold text-[#101010] hover:bg-[#BFA26B] cursor-pointer"
              >
                <Swords className="h-4 w-4" />
                <span>Tìm đối thủ ngay</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

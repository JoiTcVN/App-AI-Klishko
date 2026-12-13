import {useMemo, useState} from 'react';
import {
  ArrowLeft,
  BarChart2,
  Check,
  Clock,
  Copy,
  History,
  Trash2,
  Trophy,
  User,
} from 'lucide-react';
import {ChessGameRecord, ChessProfileStats} from '../types/chess';

interface ChessHistoryAndProfileProps {
  tab: 'history' | 'profile';
  displayName: string;
  photoURL?: string;
  profile: ChessProfileStats;
  games: ChessGameRecord[];
  onSwitchTab: (tab: 'history' | 'profile') => void;
  onAnalyzeGame: (game: ChessGameRecord) => void;
  onDeleteGame: (gameId: string) => void;
  onBack: () => void;
}

const MODE_LABELS: Record<string, string> = {
  ai: 'Đấu với AI',
  friend: 'Bạn bè',
  matchmaking_quick: 'Quick Match',
  matchmaking_ranked: 'Ranked ELO',
  matchmaking_casual: 'Casual Match',
  matchmaking_custom: 'Custom Match',
  local: 'Cùng máy',
};

function formatDuration(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}g ${m}p`;
  return `${m}p ${sec % 60}s`;
}

function getPlayerPerspectiveOutcome(g: ChessGameRecord): 'Thắng' | 'Thua' | 'Hòa' {
  if (g.result === 'draw') return 'Hòa';
  if (g.mode === 'local') return g.result === 'white_win' ? 'Trắng thắng' as never : 'Đen thắng' as never;
  const won =
    (g.playerColor === 'w' && g.result === 'white_win') ||
    (g.playerColor === 'b' && g.result === 'black_win');
  return won ? 'Thắng' : 'Thua';
}

export function ChessHistoryAndProfile({
  tab,
  displayName,
  photoURL,
  profile,
  games,
  onSwitchTab,
  onAnalyzeGame,
  onDeleteGame,
  onBack,
}: ChessHistoryAndProfileProps) {
  const [copiedGameId, setCopiedGameId] = useState<string | null>(null);

  const winRate =
    profile.gamesPlayed > 0 ? Math.round((profile.wins / profile.gamesPlayed) * 100) : 0;

  const topOpenings = useMemo(() => {
    return Object.entries(profile.openingCounts || {})
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [profile.openingCounts]);

  const eloChartPoints = useMemo(() => {
    const pts = profile.eloHistory.length > 0
      ? profile.eloHistory
      : [{date: profile.updatedAt, elo: profile.currentElo, delta: 0, mode: 'start'}];
    const values = pts.map((p) => p.elo);
    const minElo = Math.min(...values, profile.currentElo) - 40;
    const maxElo = Math.max(...values, profile.highestElo) + 40;
    const span = Math.max(80, maxElo - minElo);
    return pts.map((p, idx) => ({
      ...p,
      x: pts.length === 1 ? 200 : (idx / (pts.length - 1)) * 380 + 10,
      y: 110 - ((p.elo - minElo) / span) * 90,
    }));
  }, [profile.eloHistory, profile.currentElo, profile.highestElo, profile.updatedAt]);

  const handleCopyPgn = async (g: ChessGameRecord) => {
    try {
      await navigator.clipboard.writeText(g.pgn || '');
      setCopiedGameId(g.id);
      window.setTimeout(() => setCopiedGameId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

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
              {tab === 'history' ? 'Lịch Sử Các Ván Đấu' : 'Hồ Sơ Kỳ Thủ & ELO'}
            </h2>
            <p className="text-xs text-[#B8B8B8]">
              Đồng bộ an toàn trên Cloud Firestore theo tài khoản Google của Ngài
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#1B1A17] p-1">
          <button
            type="button"
            onClick={() => onSwitchTab('history')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === 'history' ? 'bg-[#A58A56] text-[#101010]' : 'text-[#B8B8B8] hover:text-[#E6E0D2]'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            <span>Lịch sử ({games.length})</span>
          </button>
          <button
            type="button"
            onClick={() => onSwitchTab('profile')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              tab === 'profile' ? 'bg-[#A58A56] text-[#101010]' : 'text-[#B8B8B8] hover:text-[#E6E0D2]'
            }`}
          >
            <User className="h-3.5 w-3.5" />
            <span>Hồ sơ &amp; ELO</span>
          </button>
        </div>
      </div>

      {tab === 'history' ? (
        <div className="rounded-2xl border border-white/10 bg-[#141311] p-5 text-[#E6E0D2]">
          {games.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <History className="mx-auto h-10 w-10 text-[#666666]" />
              <p className="text-sm font-semibold">Chưa có ván cờ nào được lưu</p>
              <p className="text-xs text-[#B8B8B8]">
                Các ván đấu sau khi kết thúc sẽ tự động được lưu tại đây để Ngài xem lại và phân tích.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {games.map((g) => {
                const outcomeLabel =
                  g.mode === 'local'
                    ? g.result === 'white_win'
                      ? 'Trắng thắng'
                      : g.result === 'black_win'
                        ? 'Đen thắng'
                        : 'Hòa'
                    : getPlayerPerspectiveOutcome(g);
                const outcomeTone =
                  outcomeLabel === 'Thắng'
                    ? 'text-[#A58A56]'
                    : outcomeLabel === 'Thua'
                      ? 'text-[#E06C6C]'
                      : 'text-[#B8B8B8]';

                return (
                  <div
                    key={g.id}
                    className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#191815] p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={`font-bold ${outcomeTone}`}>{outcomeLabel}</span>
                        <span className="text-[#666666]">·</span>
                        <span className="font-semibold text-[#E6E0D2]">
                          {g.whiteName} ({g.whiteElo}) vs {g.blackName} ({g.blackElo})
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#B8B8B8] tabular-nums">
                        <span>{MODE_LABELS[g.mode] ?? g.mode}</span>
                        <span>·</span>
                        <span>{g.openingName}</span>
                        <span>·</span>
                        <span>{g.timeControlLabel}</span>
                        <span>·</span>
                        <span>{g.movesCount} nước</span>
                        {typeof g.accuracyWhite === 'number' && typeof g.accuracyBlack === 'number' && (
                          <>
                            <span>·</span>
                            <span className="text-[#A58A56]">
                              Độ chính xác {g.accuracyWhite}% / {g.accuracyBlack}%
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onAnalyzeGame(g)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#A58A56] px-3 py-1.5 text-xs font-bold text-[#101010] hover:bg-[#BFA26B] cursor-pointer whitespace-nowrap"
                      >
                        <BarChart2 className="h-3.5 w-3.5" />
                        <span>Phân tích</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCopyPgn(g)}
                        title="Sao chép PGN"
                        className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-[#201F1C] px-2.5 py-1.5 text-xs text-[#E6E0D2] hover:border-[#A58A56] cursor-pointer"
                      >
                        {copiedGameId === g.id ? (
                          <Check className="h-3.5 w-3.5 text-[#A58A56]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>PGN</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onDeleteGame(g.id)}
                        aria-label="Xóa ván đấu"
                        className="rounded-lg border border-white/10 bg-[#201F1C] p-1.5 text-[#B8B8B8] hover:border-[#8F1D1D] hover:text-[#E06C6C] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          {/* Player Identity & Key Metrics */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="flex items-center gap-4 rounded-2xl border border-[#A58A56]/30 bg-[#141311] p-5 text-[#E6E0D2]">
              {photoURL ? (
                <img
                  src={photoURL}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-xl border border-[#A58A56]/50 object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-[#A58A56]/50 bg-[#23201B] font-['Cinzel',serif] text-xl font-bold text-[#A58A56]">
                  {displayName.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <h3 className="truncate font-['Cinzel',serif] text-lg font-bold text-[#E6E0D2]">
                  {displayName}
                </h3>
                <div className="mt-1 flex items-center gap-3 text-xs tabular-nums">
                  <span className="font-mono font-bold text-[#A58A56]">
                    ELO {profile.currentElo}
                  </span>
                  <span className="text-[#B8B8B8]">Đỉnh: {profile.highestElo}</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 rounded-2xl border border-white/10 bg-[#141311] p-5 text-[#E6E0D2] lg:col-span-2">
              <div>
                <div className="text-[11px] text-[#B8B8B8]">Tổng số ván</div>
                <div className="mt-1 font-mono text-2xl font-bold tabular-nums">
                  {profile.gamesPlayed}
                </div>
                <div className="text-[11px] text-[#B8B8B8] tabular-nums">
                  {profile.wins}T · {profile.losses}B · {profile.draws}H
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#B8B8B8]">Tỷ lệ thắng</div>
                <div className="mt-1 font-mono text-2xl font-bold text-[#A58A56] tabular-nums">
                  {winRate}%
                </div>
                <div className="text-[11px] text-[#B8B8B8] tabular-nums">
                  {profile.puzzlesSolved} câu đố giải đúng
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#B8B8B8]">Tổng thời gian chơi</div>
                <div className="mt-1 flex items-center gap-1.5 font-mono text-xl font-bold tabular-nums">
                  <Clock className="h-4 w-4 text-[#A58A56]" />
                  <span>{formatDuration(profile.totalPlayTimeSec)}</span>
                </div>
              </div>
            </div>
          </div>

          {/* ELO Chart & Favorite Openings */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="rounded-2xl border border-white/10 bg-[#141311] p-5 text-[#E6E0D2] lg:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Trophy className="h-4 w-4 text-[#A58A56]" />
                  <span>Biến động ELO</span>
                </div>
                <span className="font-mono text-xs text-[#B8B8B8] tabular-nums">
                  {profile.eloHistory.length} mốc cập nhật
                </span>
              </div>
              <svg
                viewBox="0 0 400 130"
                className="h-44 w-full rounded-xl border border-white/10 bg-[#101010]"
              >
                <polyline
                  fill="none"
                  stroke="#A58A56"
                  strokeWidth="2.5"
                  points={eloChartPoints.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')}
                />
                {eloChartPoints.map((pt, i) => (
                  <circle key={i} cx={pt.x} cy={pt.y} r="3.2" fill="#E6E0D2" />
                ))}
              </svg>
            </div>

            <div className="rounded-2xl border border-white/10 bg-[#141311] p-5 text-[#E6E0D2] lg:col-span-5">
              <h3 className="mb-3 text-sm font-semibold">Khai cuộc thường dùng</h3>
              {topOpenings.length === 0 ? (
                <p className="text-xs text-[#B8B8B8]">
                  Chưa có dữ liệu khai cuộc. Hãy hoàn thành ván cờ đầu tiên để thống kê tự động.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {topOpenings.map(([name, count]) => (
                    <div key={name} className="flex items-center justify-between text-xs">
                      <span className="truncate text-[#E6E0D2]">{name}</span>
                      <span className="font-mono font-semibold text-[#A58A56] tabular-nums shrink-0">
                        {count} ván
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

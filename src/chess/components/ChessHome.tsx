import {
  BarChart3,
  Bot,
  History,
  Puzzle,
  Settings,
  Swords,
  Trophy,
  UserCheck,
  Users,
} from 'lucide-react';
import {WitcherPieceSvg} from '../pieces/WitcherPieceSvg';
import {ChessProfileStats, ChessScreen} from '../types/chess';
import {RavenLogo} from './RavenLogo';

interface ChessHomeProps {
  profile: ChessProfileStats;
  displayName: string;
  onNavigate: (screen: ChessScreen) => void;
  recentGamesCount: number;
}

export function ChessHome({
  profile,
  displayName,
  onNavigate,
  recentGamesCount,
}: ChessHomeProps) {
  const winRate =
    profile.gamesPlayed > 0 ? Math.round((profile.wins / profile.gamesPlayed) * 100) : 0;

  const cards: Array<{
    screen: ChessScreen;
    title: string;
    subtitle: string;
    icon: typeof Bot;
    accent?: boolean;
  }> = [
    {
      screen: 'ai-lobby',
      title: 'Đấu với AI (Stockfish)',
      subtitle: '11 cấp độ ELO 400–2500+ kèm Raven Companion AI',
      icon: Bot,
      accent: true,
    },
    {
      screen: 'friend-lobby',
      title: 'Đấu với Bạn bè',
      subtitle: 'Tạo phòng riêng tư, chia sẻ link mời trực tiếp',
      icon: UserCheck,
    },
    {
      screen: 'matchmaking-lobby',
      title: 'Ghép trận Trực tuyến',
      subtitle: 'Quick · Ranked ELO · Casual · Custom Time Control',
      icon: Swords,
    },
    {
      screen: 'game',
      title: 'Chơi 2 người (Cùng máy)',
      subtitle: 'Pass & Play trực tiếp, hỗ trợ tự động lật bàn cờ',
      icon: Users,
    },
    {
      screen: 'puzzles',
      title: 'Giải đố Chiến thuật',
      subtitle: 'Mate in 1/2, Đòn đôi, Ghim, Xiên, Chiếu mở, Cờ tàn',
      icon: Puzzle,
    },
    {
      screen: 'history',
      title: 'Lịch sử & Phân tích',
      subtitle: `${recentGamesCount} ván đấu đã lưu · Chấm điểm Stockfish`,
      icon: History,
    },
    {
      screen: 'profile',
      title: 'Hồ sơ & Biểu đồ ELO',
      subtitle: 'Thống kê thắng/thua, khai cuộc ưa thích, tổng giờ chơi',
      icon: BarChart3,
    },
    {
      screen: 'settings',
      title: 'Cài đặt Raven Chess',
      subtitle: 'Bàn cờ, 2D/3D/Classic, âm thanh & tính cách Raven',
      icon: Settings,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Dark Gothic Witcher Hero Stage */}
      <section className="relative overflow-hidden rounded-2xl border border-[#A58A56]/35 bg-[#121110] p-6 sm:p-8 text-[#E6E0D2] shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(165,138,86,0.16)_0%,transparent_70%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(143,29,29,0.18)_0%,transparent_70%)]"
        />

        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-3">
            <div className="flex items-center gap-3.5">
              <RavenLogo className="h-14 w-14 shrink-0" />
              <div>
                <p className="text-xs font-semibold tracking-[0.2em] text-[#A58A56]">
                  THE WITCHER EDITION
                </p>
                <h1 className="font-['Cinzel',serif] text-3xl sm:text-4xl font-bold tracking-tight text-[#E6E0D2] text-balance">
                  RAVEN CHESS
                </h1>
              </div>
            </div>
            <p className="text-sm leading-relaxed text-[#B8B8B8]">
              Chiến trường cờ vua Dark Fantasy giữa đội quân <span className="text-[#E6E0D2] font-medium">The Witchers</span> (Geralt, Yennefer, Triss, Vesemir, Kaer Morhen) và binh đoàn <span className="text-[#E6E0D2] font-medium">The Monsters</span> (Eredin, The Crones, Leshen, Katakan, Golem, Cyclops). Tích hợp Stockfish 19 WASM, chế độ 3D Three.js, phòng đấu thời gian thực và quân sư Gemini Raven.
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-xs text-[#B8B8B8] tabular-nums">
              <span className="text-[#E6E0D2] font-medium">{displayName}</span>
              <span aria-hidden="true">·</span>
              <span>ELO {profile.currentElo}</span>
              <span aria-hidden="true">·</span>
              <span>{profile.gamesPlayed} trận ({winRate}% thắng)</span>
              <span aria-hidden="true">·</span>
              <span>{profile.puzzlesSolved} câu đố đã giải</span>
            </div>
          </div>

          {/* Showcase Duel Silhouettes */}
          <div className="flex items-center justify-center gap-4 rounded-xl border border-[#A58A56]/25 bg-[#1B1A17] px-5 py-4 shrink-0">
            <div className="flex flex-col items-center">
              <WitcherPieceSvg slotId="geralt" color="w" type="k" className="h-20 w-20" />
              <span className="mt-1 text-[11px] font-medium text-[#E6E0D2]">Geralt</span>
            </div>
            <div className="flex flex-col items-center px-1 text-[#A58A56]">
              <Trophy className="h-5 w-5" />
              <span className="mt-1 font-['Cinzel',serif] text-xs font-bold">VS</span>
            </div>
            <div className="flex flex-col items-center">
              <WitcherPieceSvg slotId="eredin" color="b" type="k" className="h-20 w-20" />
              <span className="mt-1 text-[11px] font-medium text-[#E6E0D2]">Eredin</span>
            </div>
          </div>
        </div>
      </section>

      {/* Mode Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.screen + card.title}
              type="button"
              onClick={() => onNavigate(card.screen)}
              className={`group flex flex-col justify-between rounded-xl border p-5 text-left transition-all duration-200 hover:-translate-y-0.5 cursor-pointer ${
                card.accent
                  ? 'border-[#A58A56]/60 bg-[#1B1915] hover:border-[#A58A56] shadow-[0_10px_28px_rgba(165,138,86,0.12)]'
                  : 'border-white/10 bg-[#171614] hover:border-[#A58A56]/45 hover:bg-[#1D1B18]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-[#A58A56]/30 bg-[#23201B] text-[#A58A56]">
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
                <h2 className="mt-4 font-['Cinzel',serif] text-base font-bold text-[#E6E0D2] group-hover:text-[#F3ECDC]">
                  {card.title}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#B8B8B8]">{card.subtitle}</p>
              </div>
              <div className="mt-4 text-xs font-semibold text-[#A58A56] group-hover:underline">
                Mở chế độ →
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

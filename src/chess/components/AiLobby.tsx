import {useState} from 'react';
import {ArrowLeft, Bot, Play, Shuffle} from 'lucide-react';
import {AI_DIFFICULTY_TIERS, TIME_CONTROL_PRESETS} from '../assets/witcherPieceManifest';
import {WitcherPieceSvg} from '../pieces/WitcherPieceSvg';
import {AiDifficultyId, PieceColor, TimeControlConfig} from '../types/chess';

interface AiLobbyProps {
  defaultTimeControlId: string;
  onBack: () => void;
  onStartAiGame: (config: {
    difficultyId: AiDifficultyId;
    playerColor: PieceColor;
    timeControl: TimeControlConfig;
  }) => void;
}

export function AiLobby({defaultTimeControlId, onBack, onStartAiGame}: AiLobbyProps) {
  const [selectedTier, setSelectedTier] = useState<AiDifficultyId>('intermediate');
  const [colorChoice, setColorChoice] = useState<'w' | 'b' | 'random'>('w');
  const [timePresetId, setTimePresetId] = useState<string>(defaultTimeControlId || 'rapid-10-0');
  const [customMinutes, setCustomMinutes] = useState<number>(12);
  const [customIncrement, setCustomIncrement] = useState<number>(3);
  const [useCustomTime, setUseCustomTime] = useState<boolean>(false);

  const activeTier = AI_DIFFICULTY_TIERS.find((t) => t.id === selectedTier) ?? AI_DIFFICULTY_TIERS[4];

  const handleLaunch = () => {
    const resolvedColor: PieceColor =
      colorChoice === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : colorChoice;
    const tc: TimeControlConfig = useCustomTime
      ? {
          id: `custom-${customMinutes}-${customIncrement}`,
          label: `Custom ${customMinutes}+${customIncrement}`,
          category: 'custom',
          initialSeconds: Math.max(60, Math.min(7200, customMinutes * 60)),
          incrementSeconds: Math.max(0, Math.min(60, customIncrement)),
        }
      : TIME_CONTROL_PRESETS.find((t) => t.id === timePresetId) ?? TIME_CONTROL_PRESETS[5];

    onStartAiGame({
      difficultyId: selectedTier,
      playerColor: resolvedColor,
      timeControl: tc,
    });
  };

  return (
    <div className="space-y-6 rounded-2xl border border-[#A58A56]/30 bg-[#141311] p-6 text-[#E6E0D2]">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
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
            <h2 className="font-['Cinzel',serif] text-2xl font-bold text-[#E6E0D2]">
              Đấu với AI Stockfish
            </h2>
            <p className="text-xs text-[#B8B8B8]">
              11 cấp độ hiệu chỉnh thực tế (ELO 400 – 2500+) qua Stockfish 19 WASM
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLaunch}
          className="inline-flex items-center gap-2 rounded-lg bg-[#A58A56] px-5 py-2.5 text-sm font-bold text-[#101010] hover:bg-[#BFA26B] cursor-pointer whitespace-nowrap"
        >
          <Play className="h-4 w-4 fill-current" />
          <span>Bắt đầu trận đấu</span>
        </button>
      </div>

      {/* 11 Difficulty Tiers */}
      <div className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-semibold text-[#E6E0D2]">Chọn cấp độ AI (11 cấp độ ELO)</h3>
          <span className="font-mono text-xs tabular-nums text-[#A58A56]">
            {activeTier.label} · ELO {activeTier.elo === 2500 ? '2500+' : activeTier.elo}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
          {AI_DIFFICULTY_TIERS.map((tier) => {
            const active = tier.id === selectedTier;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => setSelectedTier(tier.id)}
                className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-[#A58A56] bg-[#26221B]'
                    : 'border-white/10 bg-[#1B1A18] hover:border-[#A58A56]/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#E6E0D2]">{tier.label}</span>
                  <span className="font-mono text-xs tabular-nums text-[#A58A56]">
                    {tier.elo === 2500 ? '2500+' : tier.elo}
                  </span>
                </div>
                <div className="mt-1 text-[11px] font-medium text-[#B8B8B8] truncate">
                  {tier.rank}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-[#A58A56]/25 bg-[#1B1A17] p-3.5 text-xs text-[#B8B8B8]">
          <Bot className="mt-0.5 h-4 w-4 shrink-0 text-[#A58A56]" />
          <div>
            <span className="font-semibold text-[#E6E0D2]">
              {activeTier.label} ({activeTier.rank}) — ELO {activeTier.elo === 2500 ? '2500+' : activeTier.elo}:
            </span>{' '}
            {activeTier.description}{' '}
            <span className="font-mono text-[11px] text-[#A58A56]">
              [Skill {activeTier.skillLevel} · Depth {activeTier.depth} · MultiPV {activeTier.multiPv}]
            </span>
          </div>
        </div>
      </div>

      {/* Color & Time Control */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-white/10 bg-[#191816] p-4">
          <h3 className="text-sm font-semibold text-[#E6E0D2]">Chọn phe tham chiến</h3>
          <div className="grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => setColorChoice('w')}
              className={`flex flex-col items-center gap-2 rounded-xl border p-3 cursor-pointer ${
                colorChoice === 'w'
                  ? 'border-[#A58A56] bg-[#28231B]'
                  : 'border-white/10 bg-[#131210] hover:border-white/25'
              }`}
            >
              <WitcherPieceSvg slotId="geralt" color="w" type="k" className="h-12 w-12" />
              <span className="text-xs font-semibold">Trắng · Witchers</span>
            </button>
            <button
              type="button"
              onClick={() => setColorChoice('random')}
              className={`flex flex-col items-center justify-center gap-2 rounded-xl border p-3 cursor-pointer ${
                colorChoice === 'random'
                  ? 'border-[#A58A56] bg-[#28231B]'
                  : 'border-white/10 bg-[#131210] hover:border-white/25'
              }`}
            >
              <Shuffle className="h-8 w-8 text-[#A58A56]" />
              <span className="text-xs font-semibold">Ngẫu nhiên</span>
            </button>
            <button
              type="button"
              onClick={() => setColorChoice('b')}
              className={`flex flex-col items-center gap-2 rounded-xl border p-3 cursor-pointer ${
                colorChoice === 'b'
                  ? 'border-[#A58A56] bg-[#28231B]'
                  : 'border-white/10 bg-[#131210] hover:border-white/25'
              }`}
            >
              <WitcherPieceSvg slotId="eredin" color="b" type="k" className="h-12 w-12" />
              <span className="text-xs font-semibold">Đen · Monsters</span>
            </button>
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-white/10 bg-[#191816] p-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-[#E6E0D2]">Thời gian (Time Control)</h3>
            <button
              type="button"
              onClick={() => setUseCustomTime((v) => !v)}
              className="text-xs font-medium text-[#A58A56] hover:underline cursor-pointer"
            >
              {useCustomTime ? 'Chọn mốc sẵn' : 'Tùy chỉnh (Custom)'}
            </button>
          </div>

          {!useCustomTime ? (
            <div className="grid grid-cols-3 gap-2">
              {TIME_CONTROL_PRESETS.map((tc) => (
                <button
                  key={tc.id}
                  type="button"
                  onClick={() => setTimePresetId(tc.id)}
                  className={`rounded-lg border px-2.5 py-2 text-xs font-medium cursor-pointer ${
                    timePresetId === tc.id
                      ? 'border-[#A58A56] bg-[#28231B] text-[#E6E0D2]'
                      : 'border-white/10 bg-[#131210] text-[#B8B8B8] hover:border-white/25'
                  }`}
                >
                  {tc.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 pt-1">
              <label className="space-y-1 text-xs text-[#B8B8B8]">
                <span>Phút mỗi bên</span>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(Number(e.target.value) || 10)}
                  className="w-full rounded-lg border border-white/10 bg-[#101010] px-3 py-2 font-mono text-sm text-[#E6E0D2]"
                />
              </label>
              <label className="space-y-1 text-xs text-[#B8B8B8]">
                <span>Cộng giây / nước</span>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={customIncrement}
                  onChange={(e) => setCustomIncrement(Number(e.target.value) || 0)}
                  className="w-full rounded-lg border border-white/10 bg-[#101010] px-3 py-2 font-mono text-sm text-[#E6E0D2]"
                />
              </label>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

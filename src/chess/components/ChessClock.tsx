import {Clock} from 'lucide-react';

interface ChessClockProps {
  remainingMs: number;
  active: boolean;
  unlimited?: boolean;
}

export function formatChessClock(ms: number): string {
  const clamped = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(clamped / 3600);
  const mins = Math.floor((clamped % 3600) / 60);
  const secs = clamped % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function ChessClock({remainingMs, active, unlimited = false}: ChessClockProps) {
  if (unlimited) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#121210] px-3 py-1.5 font-mono text-xs tabular-nums text-[#B8B8B8]">
        <Clock className="h-3.5 w-3.5 text-[#A58A56]" />
        <span>Không giới hạn</span>
      </div>
    );
  }

  const isLow = remainingMs <= 20000;
  return (
    <div
      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 font-mono text-sm font-semibold tabular-nums transition-colors ${
        active
          ? isLow
            ? 'border-[#8F1D1D] bg-[#8F1D1D]/25 text-[#F6D6D6]'
            : 'border-[#A58A56] bg-[#29231B] text-[#E6E0D2]'
          : 'border-white/10 bg-[#141413] text-[#B8B8B8]'
      }`}
    >
      <Clock className={`h-3.5 w-3.5 ${active ? 'text-[#A58A56]' : 'text-[#666666]'}`} />
      <span>{formatChessClock(remainingMs)}</span>
    </div>
  );
}

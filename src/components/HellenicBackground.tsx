import {BackgroundStyleId} from '../types/note';

interface HellenicBackgroundProps {
  backgroundStyle?: BackgroundStyleId;
  animateBackground?: boolean;
}

const BG_GRADIENTS: Record<BackgroundStyleId, string> = {
  'aurora-mesh':
    'bg-[linear-gradient(135deg,#FFFFFF_0%,#FAF8F2_45%,#F5EFE0_100%)] dark:bg-[linear-gradient(135deg,#080807_0%,#11100C_48%,#18140B_100%)]',
  'deep-cosmos':
    'bg-[linear-gradient(135deg,#FDFCF9_0%,#F6F1E2_50%,#EFE7D1_100%)] dark:bg-[linear-gradient(135deg,#050504_0%,#0E0C08_55%,#1B160B_100%)]',
  'minimal-frost':
    'bg-[linear-gradient(135deg,#FFFFFF_0%,#FAF9F6_55%,#F4F1EA_100%)] dark:bg-[linear-gradient(135deg,#0A0A09_0%,#141311_55%,#1C1913_100%)]',
  'hellenic-classic':
    'bg-[linear-gradient(135deg,#FAF8F2_0%,#F4EFE0_52%,#EDE5CF_100%)] dark:bg-[linear-gradient(135deg,#0B0A08_0%,#16130C_55%,#1F1A0F_100%)]',
};

export function HellenicBackground({
  backgroundStyle = 'hellenic-classic',
  animateBackground = true,
}: HellenicBackgroundProps) {
  const animPrimary = animateBackground ? 'animate-ambient-primary' : '';
  const animSecondary = animateBackground ? 'animate-ambient-secondary' : '';

  return (
    <div
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Dynamic Gold-White-Black Workspace Gradient */}
      <div
        className={`absolute inset-0 transition-colors duration-300 ${BG_GRADIENTS[backgroundStyle]}`}
      />

      {/* Top-Left Warm Imperial Gold Ambient Glow */}
      <div
        className={`${animPrimary} absolute -top-36 -left-36 h-[480px] w-[480px] rounded-full blur-[120px]
          bg-[radial-gradient(circle,rgba(212,175,55,0.20)_0%,rgba(245,158,11,0.08)_50%,transparent_76%)]
          dark:bg-[radial-gradient(circle,rgba(212,175,55,0.18)_0%,rgba(180,138,40,0.08)_50%,transparent_76%)]`}
      />

      {/* Top-Right Champagne & Burnished Gold Glow */}
      <div
        className={`${animSecondary} absolute -top-28 -right-28 h-[440px] w-[440px] rounded-full blur-[115px]
          bg-[radial-gradient(circle,rgba(180,138,40,0.16)_0%,rgba(234,179,8,0.07)_52%,transparent_76%)]
          dark:bg-[radial-gradient(circle,rgba(234,179,8,0.15)_0%,rgba(161,98,7,0.07)_52%,transparent_76%)]`}
      />

      {/* Bottom-Right Deep Gold & Warm Ivory Contrast */}
      <div
        className={`${animPrimary} absolute -bottom-40 -right-32 h-[520px] w-[520px] rounded-full blur-[130px]
          bg-[radial-gradient(circle,rgba(217,119,6,0.14)_0%,rgba(180,138,40,0.07)_48%,transparent_76%)]
          dark:bg-[radial-gradient(circle,rgba(212,175,55,0.16)_0%,rgba(120,90,28,0.08)_50%,transparent_76%)]`}
      />

      {/* Bottom-Left Subtle Warm Obsidian / Parchment Mist */}
      <div
        className={`${animSecondary} absolute -bottom-32 -left-32 h-[420px] w-[420px] rounded-full blur-[110px]
          bg-[radial-gradient(circle,rgba(161,130,66,0.12)_0%,rgba(41,37,36,0.05)_52%,transparent_78%)]
          dark:bg-[radial-gradient(circle,rgba(212,175,55,0.11)_0%,rgba(68,64,60,0.08)_55%,transparent_78%)]`}
      />

      {/* Subtle architectural geometric rings */}
      <svg
        className="absolute right-[6%] top-[10%] h-[500px] w-[500px] text-stone-900/[0.045] dark:text-amber-300/[0.06]"
        viewBox="0 0 400 400"
        fill="none"
      >
        <circle cx="200" cy="200" r="175" stroke="currentColor" strokeWidth="0.8" strokeDasharray="3 5" />
        <circle cx="200" cy="200" r="132" stroke="currentColor" strokeWidth="0.7" />
        <path d="M200 16V384M16 200H384" stroke="currentColor" strokeWidth="0.6" />
      </svg>
    </div>
  );
}

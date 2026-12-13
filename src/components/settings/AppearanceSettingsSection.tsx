import {Eye, Monitor, Moon, Sun} from 'lucide-react';
import {
  AccentColorId,
  AppearanceSettings,
  BackgroundStyleId,
  FontFamilyOption,
  FontSizeScale,
  SidebarLayoutMode,
  ThemePreferenceMode,
} from '../../types/note';

interface AppearanceSettingsSectionProps {
  appearance: AppearanceSettings;
  onChange: (next: AppearanceSettings) => void;
}

const ACCENT_OPTIONS: Array<{
  id: AccentColorId;
  label: string;
  swatchClass: string;
  previewGradient: string;
}> = [
  {
    id: 'gold',
    label: 'Hellenic Gold',
    swatchClass: 'bg-gradient-to-r from-amber-500 to-yellow-500',
    previewGradient: 'from-amber-500 to-yellow-500',
  },
  {
    id: 'sapphire',
    label: 'Imperial Gold',
    swatchClass: 'bg-gradient-to-r from-amber-600 to-amber-400',
    previewGradient: 'from-amber-600 to-amber-400',
  },
  {
    id: 'violet',
    label: 'Champagne Gold',
    swatchClass: 'bg-gradient-to-r from-yellow-600 to-amber-300',
    previewGradient: 'from-yellow-600 to-amber-300',
  },
  {
    id: 'cyan',
    label: 'Obsidian Gold',
    swatchClass: 'bg-gradient-to-r from-stone-900 to-amber-500',
    previewGradient: 'from-stone-900 to-amber-500',
  },
  {
    id: 'emerald',
    label: 'Burnished Bronze',
    swatchClass: 'bg-gradient-to-r from-amber-700 to-yellow-500',
    previewGradient: 'from-amber-700 to-yellow-500',
  },
];

const BACKGROUND_OPTIONS: Array<{
  id: BackgroundStyleId;
  label: string;
  desc: string;
  previewBg: string;
}> = [
  {
    id: 'hellenic-classic',
    label: 'Hellenic Marble & Gold',
    desc: 'Nền đá cẩm thạch đen vàng đồng cổ điển (mặc định)',
    previewBg: 'bg-[linear-gradient(135deg,#0D0B07_0%,#1C170F_55%,#2B2212_100%)]',
  },
  {
    id: 'aurora-mesh',
    label: 'Alabaster & Imperial Gold',
    desc: 'Ánh vàng kim dịu nhẹ trên nền tối tương phản cao',
    previewBg: 'bg-[linear-gradient(135deg,#0B0A08_0%,#18140E_50%,#2A2112_100%)]',
  },
  {
    id: 'deep-cosmos',
    label: 'Obsidian Velvet & Gold',
    desc: 'Nền đen nhung sâu kết hợp sắc vàng hổ phách ban đêm',
    previewBg: 'bg-[linear-gradient(135deg,#070605_0%,#15110B_55%,#241B0D_100%)]',
  },
  {
    id: 'minimal-frost',
    label: 'High-Contrast Marble',
    desc: 'Nền đá tối giản độ tương phản cao và viền vàng mảnh',
    previewBg: 'bg-[linear-gradient(135deg,#0E0D0B_0%,#1C1915_60%,#261F12_100%)]',
  },
];

const FONT_OPTIONS: Array<{
  id: FontFamilyOption;
  label: string;
  sampleClass: string;
}> = [
  {id: 'jakarta', label: 'Imperiem Regular (La Mã Cổ điển)', sampleClass: 'font-sans'},
  {id: 'manrope', label: 'Imperiem Clean (Tối giản)', sampleClass: 'font-sans'},
  {id: 'cormorant', label: 'Imperiem Editorial (Tiêu đề La Mã)', sampleClass: 'font-serif'},
  {id: 'system', label: 'System UI (Nhanh gọn)', sampleClass: 'font-sans'},
];

export function AppearanceSettingsSection({
  appearance,
  onChange,
}: AppearanceSettingsSectionProps) {
  const activeAccent =
    ACCENT_OPTIONS.find((a) => a.id === appearance.accentColor) ?? ACCENT_OPTIONS[0];
  const activeBg =
    BACKGROUND_OPTIONS.find((b) => b.id === appearance.backgroundStyle) ??
    BACKGROUND_OPTIONS[0];

  const previewIsDark =
    appearance.themeMode === 'dark' ||
    (appearance.themeMode === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  const previewFontClass =
    appearance.fontFamily === 'cormorant' ? 'font-serif' : 'font-sans';

  const previewTextSize =
    appearance.fontSizeScale === 'sm'
      ? 'text-[12.5px]'
      : appearance.fontSizeScale === 'lg'
        ? 'text-[15.5px]'
        : 'text-[14px]';

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
          Giao diện &amp; Hiển thị
        </h3>
        <p className="mt-1 text-[13.5px] text-stone-600 dark:text-stone-400">
          Điều chỉnh chủ đề sáng/tối, sắc vàng kim nhấn, độ trong suốt Glassmorphism, font chữ, kích cỡ chữ và xem trước trực tiếp trước khi lưu.
        </p>
      </div>

      {/* Live Preview Panel (Reflects Draft Changes Before Applying) */}
      <section className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md dark:border-amber-200/15 dark:bg-[#161410]/70 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[13px] font-semibold text-stone-900 dark:text-amber-300">
            <Eye className="h-4 w-4 text-amber-700 dark:text-amber-300" />
            <span>Xem trước giao diện (Bản nháp hiện tại)</span>
          </div>
          <span className="text-[12px] text-stone-500 dark:text-stone-400">
            {appearance.sidebarLayout === 'compact' ? 'Sidebar thu gọn' : 'Sidebar mở rộng'} ·{' '}
            {appearance.sidebarPosition === 'right' ? 'Phải' : 'Trái'}
          </span>
        </div>

        <div
          className={`relative overflow-hidden rounded-2xl border p-4 transition-all ${
            previewIsDark
              ? `border-amber-300/20 text-[#F6F2E9] ${activeBg.previewBg}`
              : 'border-stone-900/12 text-stone-950 bg-[linear-gradient(135deg,#FAF9F5_0%,#F4EFE4_55%,#FFFFFF_100%)]'
          } ${previewFontClass}`}
        >
          <div
            className={`flex gap-3 ${
              appearance.sidebarPosition === 'right' ? 'flex-row-reverse' : 'flex-row'
            }`}
          >
            {/* Mini Sidebar Preview */}
            <div
              style={{
                backgroundColor: previewIsDark
                  ? `rgba(22, 20, 16, ${appearance.glassOpacity / 100})`
                  : `rgba(255, 255, 255, ${appearance.glassOpacity / 100})`,
              }}
              className={`shrink-0 rounded-xl border p-2.5 backdrop-blur-md transition-all ${
                previewIsDark ? 'border-amber-200/15' : 'border-stone-900/10'
              } ${appearance.sidebarLayout === 'compact' ? 'w-20' : 'w-36'}`}
            >
              <div className="text-[11px] font-bold truncate">Personal Notes</div>
              <div
                className={`mt-2 rounded-lg bg-gradient-to-r px-2 py-1 text-[11px] font-semibold text-stone-950 truncate ${activeAccent.previewGradient}`}
              >
                {appearance.sidebarLayout === 'compact' ? 'Ghi chú' : 'Tất cả ghi chú'}
              </div>
              <div className="mt-1.5 px-2 py-1 text-[11px] opacity-70 truncate">
                Planner
              </div>
            </div>

            {/* Mini Glass Card Preview */}
            <div
              style={{
                backgroundColor: previewIsDark
                  ? `rgba(22, 20, 16, ${appearance.glassOpacity / 100})`
                  : `rgba(255, 255, 255, ${appearance.glassOpacity / 100})`,
              }}
              className={`min-w-0 flex-1 rounded-xl border p-3.5 transition-all ${
                appearance.glassBlur === 'sm'
                  ? 'backdrop-blur-xs'
                  : appearance.glassBlur === 'xl'
                    ? 'backdrop-blur-xl'
                    : 'backdrop-blur-md'
              } ${previewIsDark ? 'border-amber-200/15' : 'border-stone-900/10'}`}
            >
              <div className="text-[11px] opacity-70">
                Triết học · Độ mờ {appearance.glassOpacity}%
              </div>
              <div className="mt-1 font-serif text-[17px] font-bold truncate">
                Ghi chú kiến trúc không gian làm việc
              </div>
              <p className={`mt-1 opacity-85 line-clamp-2 ${previewTextSize}`}>
                Giao diện Glassmorphism giữ độ tương phản chữ rõ ràng với sắc nhấn {activeAccent.label}.
              </p>
              <div className="mt-2.5 flex items-center gap-2">
                <span
                  className={`inline-block rounded-lg bg-gradient-to-r px-2.5 py-1 text-[11px] font-semibold text-stone-950 ${activeAccent.previewGradient}`}
                >
                  Lưu thay đổi
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Theme Mode & Accent */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div>
          <span className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300">
            Chế độ hiển thị (Theme Mode)
          </span>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {(
              [
                {id: 'light', label: 'Light Mode', icon: Sun},
                {id: 'dark', label: 'Dark Mode', icon: Moon},
                {id: 'system', label: 'System Mode', icon: Monitor},
              ] as Array<{id: ThemePreferenceMode; label: string; icon: typeof Sun}>
            ).map((opt) => {
              const Icon = opt.icon;
              const active = appearance.themeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({...appearance, themeMode: opt.id})}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-[13px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'border-stone-950 bg-stone-950 text-[#FAF8F3] dark:border-amber-400 dark:bg-amber-400/20 dark:text-amber-200'
                      : 'border-stone-900/12 bg-white/80 text-stone-700 hover:bg-white dark:border-amber-200/15 dark:bg-[#201C16] dark:text-stone-300'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2 border-t border-stone-900/10 dark:border-amber-200/15">
          <span className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300">
            Sắc vàng chủ đạo (Accent Color)
          </span>
          <div className="mt-2 flex flex-wrap gap-2.5">
            {ACCENT_OPTIONS.map((opt) => {
              const active = appearance.accentColor === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onChange({...appearance, accentColor: opt.id})}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-[12.5px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                    active
                      ? 'border-stone-950 bg-stone-950 text-[#FAF8F3] dark:border-amber-300 dark:bg-amber-400/20 dark:text-amber-100'
                      : 'border-stone-900/12 bg-white/80 text-stone-700 hover:bg-white dark:border-amber-200/15 dark:bg-[#201C16] dark:text-stone-300'
                  }`}
                >
                  <span className={`h-3.5 w-3.5 rounded-full ${opt.swatchClass}`} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="pt-2 border-t border-stone-900/10 dark:border-amber-200/15">
          <span className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300">
            Kiểu nền (Background Gradient)
          </span>
          <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {BACKGROUND_OPTIONS.map((bg) => {
              const active = appearance.backgroundStyle === bg.id;
              return (
                <button
                  key={bg.id}
                  type="button"
                  onClick={() => onChange({...appearance, backgroundStyle: bg.id})}
                  className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                    active
                      ? 'border-amber-600 bg-amber-500/12 dark:border-amber-400 dark:bg-amber-400/15'
                      : 'border-stone-900/12 bg-white/75 hover:bg-white dark:border-amber-200/15 dark:bg-[#201C16]'
                  }`}
                >
                  <span className={`h-10 w-10 shrink-0 rounded-lg border border-amber-200/25 ${bg.previewBg}`} />
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-stone-950 dark:text-[#FAF8F3] truncate">
                      {bg.label}
                    </div>
                    <div className="text-[11.5px] text-stone-500 dark:text-stone-400 line-clamp-1">
                      {bg.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <label className="mt-3 flex items-center justify-between gap-3 pt-2 cursor-pointer">
            <span className="text-[13px] text-stone-700 dark:text-stone-300">
              Chuyển động ánh sáng nền nhẹ ở các góc màn hình
            </span>
            <input
              type="checkbox"
              checked={appearance.animateBackground}
              onChange={(e) =>
                onChange({...appearance, animateBackground: e.target.checked})
              }
              className="h-4 w-4 accent-amber-600 dark:accent-amber-400 cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* Glassmorphism, Typography & Sidebar Layout */}
      <div className="grid grid-cols-1 gap-4 rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md sm:grid-cols-2 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="glass-opacity-slider"
              className="text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
            >
              Độ đục nền Glassmorphism
            </label>
            <span className="font-mono text-[12px] tabular-nums text-amber-800 dark:text-amber-300">
              {appearance.glassOpacity}%
            </span>
          </div>
          <input
            id="glass-opacity-slider"
            type="range"
            min={45}
            max={92}
            step={1}
            value={appearance.glassOpacity}
            onChange={(e) =>
              onChange({...appearance, glassOpacity: Number(e.target.value)})
            }
            className="mt-2 w-full accent-amber-600 dark:accent-amber-400 cursor-pointer"
          />
        </div>

        <div>
          <label
            htmlFor="glass-blur-select"
            className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
          >
            Độ nhòe nền (Backdrop Blur)
          </label>
          <select
            id="glass-blur-select"
            value={appearance.glassBlur}
            onChange={(e) =>
              onChange({
                ...appearance,
                glassBlur: e.target.value as AppearanceSettings['glassBlur'],
              })
            }
            className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2 text-[13.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
          >
            <option value="sm">Nhẹ (Subtle)</option>
            <option value="md">Cân bằng (Medium)</option>
            <option value="xl">Mạnh (Deep Frosted)</option>
          </select>
        </div>

        <div>
          <label
            htmlFor="font-family-select"
            className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
          >
            Font chữ giao diện
          </label>
          <select
            id="font-family-select"
            value={appearance.fontFamily}
            onChange={(e) =>
              onChange({
                ...appearance,
                fontFamily: e.target.value as FontFamilyOption,
              })
            }
            className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2 text-[13.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
          >
            {FONT_OPTIONS.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300">
            Kích thước chữ toàn trang
          </span>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {(
              [
                {id: 'sm', label: 'Nhỏ (14px)'},
                {id: 'md', label: 'Vừa (16px)'},
                {id: 'lg', label: 'Lớn (17px)'},
              ] as Array<{id: FontSizeScale; label: string}>
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onChange({...appearance, fontSizeScale: s.id})}
                className={`rounded-xl border px-2 py-2 text-[12px] font-medium cursor-pointer whitespace-nowrap ${
                  appearance.fontSizeScale === s.id
                    ? 'border-stone-950 bg-stone-950 text-[#FAF8F3] dark:border-amber-400 dark:bg-amber-400/20 dark:text-amber-200'
                    : 'border-stone-900/12 bg-white/80 text-stone-700 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-stone-300'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300">
            Bố cục Sidebar
          </span>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {(
              [
                {id: 'expanded', label: 'Mở rộng'},
                {id: 'compact', label: 'Gọn nhẹ'},
              ] as Array<{id: SidebarLayoutMode; label: string}>
            ).map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => onChange({...appearance, sidebarLayout: l.id})}
                className={`rounded-xl border px-3 py-2 text-[12.5px] font-medium cursor-pointer whitespace-nowrap ${
                  appearance.sidebarLayout === l.id
                    ? 'border-stone-950 bg-stone-950 text-[#FAF8F3] dark:border-amber-400 dark:bg-amber-400/20 dark:text-amber-200'
                    : 'border-stone-900/12 bg-white/80 text-stone-700 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-stone-300'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300">
            Vị trí Sidebar (Desktop)
          </span>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {(
              [
                {id: 'left', label: 'Bên trái'},
                {id: 'right', label: 'Bên phải'},
              ] as const
            ).map((pos) => (
              <button
                key={pos.id}
                type="button"
                onClick={() => onChange({...appearance, sidebarPosition: pos.id})}
                className={`rounded-xl border px-3 py-2 text-[12.5px] font-medium cursor-pointer whitespace-nowrap ${
                  appearance.sidebarPosition === pos.id
                    ? 'border-stone-950 bg-stone-950 text-[#FAF8F3] dark:border-amber-400 dark:bg-amber-400/20 dark:text-amber-200'
                    : 'border-stone-900/12 bg-white/80 text-stone-700 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-stone-300'
                }`}
              >
                {pos.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

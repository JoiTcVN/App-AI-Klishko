import {Headphones, Music2, Repeat, Volume2} from 'lucide-react';
import {MusicSettingsConfig} from '../../types/note';

interface MusicSettingsSectionProps {
  music: MusicSettingsConfig;
  onChange: (next: MusicSettingsConfig) => void;
}

export function MusicSettingsSection({
  music,
  onChange,
}: MusicSettingsSectionProps) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
          Cài đặt Âm nhạc nền
        </h3>
        <p className="mt-1 text-[13.5px] text-stone-600 dark:text-stone-400">
          Quản lý trình phát nhạc nền, âm lượng mặc định và quyền tự động phát.
        </p>
      </div>

      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-5 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div className="flex items-start gap-2.5">
            <Headphones className="mt-0.5 h-4 w-4 text-amber-700 dark:text-amber-300" />
            <div>
              <div className="text-[13.5px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
                Bật trình phát nhạc nền (Music Player)
              </div>
              <div className="text-[12.5px] text-stone-500 dark:text-stone-400">
                Cho phép hiển thị Mini Player ở cạnh dưới màn hình.
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={music.enabled}
            onChange={(e) => onChange({...music, enabled: e.target.checked})}
            className="h-5 w-5 accent-amber-600 dark:accent-amber-400 cursor-pointer"
          />
        </label>

        {/* Active App Soundtrack */}
        <div className="border-t border-stone-900/10 pt-4 dark:border-amber-200/15">
          <span className="block text-[13px] font-semibold text-stone-700 dark:text-stone-200">
            Bản nhạc nền của ứng dụng
          </span>
          <div className="mt-2.5 flex items-center gap-3 rounded-xl border border-stone-900/15 bg-stone-950 px-4 py-3 text-[#FAF8F3] dark:border-amber-400/35 dark:bg-amber-400/12 dark:text-amber-100">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300">
              <Music2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-[13.5px] font-semibold">
                Rest Here, Weary Traveler
              </div>
              <div className="truncate text-[12px] text-amber-200/85 dark:text-amber-300/80">
                For Great Adventures Lie Ahead · Ambient Solo Harp
              </div>
            </div>
          </div>
        </div>

        {/* Default Volume */}
        <div className="border-t border-stone-900/10 pt-4 dark:border-amber-200/15">
          <div className="flex items-center justify-between">
            <label
              htmlFor="music-default-volume"
              className="inline-flex items-center gap-2 text-[13px] font-semibold text-stone-700 dark:text-stone-200"
            >
              <Volume2 className="h-4 w-4 text-amber-700 dark:text-amber-300" />
              <span>Âm lượng mặc định</span>
            </label>
            <span className="font-mono text-[12.5px] tabular-nums text-amber-800 dark:text-amber-300">
              {Math.round(music.defaultVolume * 100)}%
            </span>
          </div>
          <input
            id="music-default-volume"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={music.defaultVolume}
            onChange={(e) =>
              onChange({...music, defaultVolume: Number(e.target.value)})
            }
            className="mt-2 w-full accent-amber-600 dark:accent-amber-400 cursor-pointer"
          />
        </div>

        {/* Playback Modes & Auto-play Policy */}
        <div className="space-y-3.5 border-t border-stone-900/10 pt-4 dark:border-amber-200/15">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <span className="inline-flex items-center gap-2 text-[13px] font-medium text-stone-950 dark:text-[#FAF8F3]">
              <Repeat className="h-4 w-4 text-amber-700 dark:text-amber-300" />
              <span>Bật chế độ lặp lại (Repeat)</span>
            </span>
            <input
              type="checkbox"
              checked={music.repeat}
              onChange={(e) => onChange({...music, repeat: e.target.checked})}
              className="h-4 w-4 accent-amber-600 dark:accent-amber-400 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="text-[13px] font-medium text-stone-950 dark:text-[#FAF8F3]">
                Ghi nhớ trạng thái Music Player
              </div>
              <div className="text-[12px] text-stone-500 dark:text-stone-400">
                Lưu âm lượng, chế độ lặp lại và thu gọn giữa các lần tải lại trang.
              </div>
            </div>
            <input
              type="checkbox"
              checked={music.rememberState}
              onChange={(e) =>
                onChange({...music, rememberState: e.target.checked})
              }
              className="h-4 w-4 accent-amber-600 dark:accent-amber-400 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="text-[13px] font-medium text-stone-950 dark:text-[#FAF8F3]">
                Cho phép tự động phát khi mở trình phát
              </div>
              <div className="text-[12px] text-stone-500 dark:text-stone-400">
                Mặc định tắt: ứng dụng không tự phát âm thanh khi mở trang trừ khi Ngài bật tùy chọn này.
              </div>
            </div>
            <input
              type="checkbox"
              checked={music.allowAutoPlay}
              onChange={(e) =>
                onChange({...music, allowAutoPlay: e.target.checked})
              }
              className="h-4 w-4 accent-amber-600 dark:accent-amber-400 cursor-pointer"
            />
          </label>
        </div>
      </div>
    </div>
  );
}

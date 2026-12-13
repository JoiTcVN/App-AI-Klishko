import {ArrowLeft, Box, Layers, Volume2} from 'lucide-react';
import {
  BOARD_THEMES,
  RAVEN_PERSONALITIES,
  TIME_CONTROL_PRESETS,
} from '../assets/witcherPieceManifest';
import {
  BoardThemeId,
  ChessSettingsPrefs,
  PieceRenderMode,
  RavenPersonalityId,
} from '../types/chess';

interface ChessSettingsPanelProps {
  settings: ChessSettingsPrefs;
  onUpdateSettings: (partial: Partial<ChessSettingsPrefs>) => void;
  onBack: () => void;
}

export function ChessSettingsPanel({
  settings,
  onUpdateSettings,
  onBack,
}: ChessSettingsPanelProps) {
  return (
    <div className="space-y-6 rounded-2xl border border-[#A58A56]/30 bg-[#141311] p-6 text-[#E6E0D2]">
      <div className="flex items-center gap-3 border-b border-white/10 pb-4">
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
            Cài Đặt Raven Chess
          </h2>
          <p className="text-xs text-[#B8B8B8]">
            Lưu đồng bộ vào Firestore theo tài khoản cá nhân của Ngài
          </p>
        </div>
      </div>

      {/* Render Mode & Board Theme */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-white/10 bg-[#191815] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Box className="h-4 w-4 text-[#A58A56]" />
            <span>Chế độ hiển thị quân cờ</span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                {id: '2d', label: 'Character 2D', desc: 'Tạo hình Witcher 2D'},
                {id: '3d', label: 'Character 3D', desc: 'Three.js WebGL 3D'},
                {id: 'classic', label: 'Classic Chess', desc: 'Quân cờ cổ điển'},
              ] as Array<{id: PieceRenderMode; label: string; desc: string}>
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onUpdateSettings({pieceMode: m.id})}
                className={`rounded-xl border p-3 text-left cursor-pointer ${
                  settings.pieceMode === m.id
                    ? 'border-[#A58A56] bg-[#28231B]'
                    : 'border-white/10 bg-[#121210] hover:border-white/25'
                }`}
              >
                <div className="text-xs font-bold text-[#E6E0D2]">{m.label}</div>
                <div className="mt-0.5 text-[11px] text-[#B8B8B8]">{m.desc}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 rounded-xl border border-white/10 bg-[#191815] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Layers className="h-4 w-4 text-[#A58A56]" />
            <span>Chủ đề bàn cờ (Board Theme)</span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {(Object.keys(BOARD_THEMES) as BoardThemeId[]).map((themeId) => {
              const t = BOARD_THEMES[themeId];
              const active = settings.boardTheme === themeId;
              return (
                <button
                  key={themeId}
                  type="button"
                  onClick={() => onUpdateSettings({boardTheme: themeId})}
                  className={`rounded-xl border p-3 text-left cursor-pointer ${
                    active
                      ? 'border-[#A58A56] bg-[#28231B]'
                      : 'border-white/10 bg-[#121210] hover:border-white/25'
                  }`}
                >
                  <div className="mb-2 flex h-5 w-full overflow-hidden rounded border border-white/15">
                    <span className="w-1/2" style={{backgroundColor: t.lightSquare}} />
                    <span className="w-1/2" style={{backgroundColor: t.darkSquare}} />
                  </div>
                  <div className="text-xs font-bold text-[#E6E0D2]">{t.label}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sound, Board Helpers & Raven AI */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-xl border border-white/10 bg-[#191815] p-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Volume2 className="h-4 w-4 text-[#A58A56]" />
            <span>Hỗ trợ bàn cờ &amp; Âm thanh</span>
          </div>

          <label className="flex items-center justify-between text-xs text-[#E6E0D2] cursor-pointer">
            <span>Âm thanh nước đi &amp; chiếu tướng</span>
            <input
              type="checkbox"
              checked={settings.soundEnabled}
              onChange={(e) => onUpdateSettings({soundEnabled: e.target.checked})}
              className="h-4 w-4 accent-[#A58A56]"
            />
          </label>

          <label className="block space-y-1 text-xs text-[#B8B8B8]">
            <div className="flex justify-between">
              <span>Âm lượng hiệu ứng</span>
              <span className="font-mono text-[#A58A56] tabular-nums">
                {Math.round(settings.soundVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.soundVolume}
              onChange={(e) => onUpdateSettings({soundVolume: Number(e.target.value)})}
              className="w-full accent-[#A58A56]"
            />
          </label>

          <label className="flex items-center justify-between text-xs text-[#E6E0D2] cursor-pointer">
            <span>Hiệu ứng chuyển động quân cờ</span>
            <input
              type="checkbox"
              checked={settings.animationEnabled}
              onChange={(e) => onUpdateSettings({animationEnabled: e.target.checked})}
              className="h-4 w-4 accent-[#A58A56]"
            />
          </label>

          <label className="flex items-center justify-between text-xs text-[#E6E0D2] cursor-pointer">
            <span>Hiển thị tọa độ (A–H, 1–8)</span>
            <input
              type="checkbox"
              checked={settings.showCoordinates}
              onChange={(e) => onUpdateSettings({showCoordinates: e.target.checked})}
              className="h-4 w-4 accent-[#A58A56]"
            />
          </label>

          <label className="flex items-center justify-between text-xs text-[#E6E0D2] cursor-pointer">
            <span>Gợi ý ô đi hợp lệ</span>
            <input
              type="checkbox"
              checked={settings.showLegalMoves}
              onChange={(e) => onUpdateSettings({showLegalMoves: e.target.checked})}
              className="h-4 w-4 accent-[#A58A56]"
            />
          </label>

          <label className="flex items-center justify-between text-xs text-[#E6E0D2] cursor-pointer">
            <span>Tự lật bàn cờ khi chơi 2 người (Cùng máy)</span>
            <input
              type="checkbox"
              checked={settings.autoFlipLocal}
              onChange={(e) => onUpdateSettings({autoFlipLocal: e.target.checked})}
              className="h-4 w-4 accent-[#A58A56]"
            />
          </label>
        </div>

        <div className="space-y-4 rounded-xl border border-white/10 bg-[#191815] p-4">
          <div className="text-sm font-semibold">Raven AI Companion &amp; Thời gian mặc định</div>

          <div className="grid grid-cols-2 gap-2">
            {RAVEN_PERSONALITIES.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onUpdateSettings({ravenPersonality: p.id as RavenPersonalityId})}
                className={`rounded-lg border p-2.5 text-left text-xs cursor-pointer ${
                  settings.ravenPersonality === p.id
                    ? 'border-[#A58A56] bg-[#28231B]'
                    : 'border-white/10 bg-[#121210] hover:border-white/25'
                }`}
              >
                <div className="font-bold text-[#E6E0D2]">{p.label}</div>
                <div className="text-[11px] text-[#B8B8B8] truncate">{p.title}</div>
              </button>
            ))}
          </div>

          <label className="flex items-center justify-between text-xs text-[#E6E0D2] cursor-pointer">
            <span>Tự động bình luận ván cờ (Gemini AI)</span>
            <input
              type="checkbox"
              checked={settings.autoCommentary}
              onChange={(e) => onUpdateSettings({autoCommentary: e.target.checked})}
              className="h-4 w-4 accent-[#A58A56]"
            />
          </label>

          <label className="block space-y-1 text-xs text-[#B8B8B8]">
            <span>Mốc thời gian mặc định</span>
            <select
              value={settings.defaultTimeControlId}
              onChange={(e) => onUpdateSettings({defaultTimeControlId: e.target.value})}
              className="w-full rounded-lg border border-white/10 bg-[#101010] px-3 py-2 text-xs text-[#E6E0D2]"
            >
              {TIME_CONTROL_PRESETS.map((tc) => (
                <option key={tc.id} value={tc.id}>
                  {tc.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Modular Asset Swap Guide */}
      <div className="rounded-xl border border-white/10 bg-[#171614] p-4 text-xs text-[#B8B8B8]">
        <div className="font-semibold text-[#E6E0D2]">
          Thay thế quân cờ 2D (PNG/WebP) hoặc 3D (GLB) tùy chỉnh
        </div>
        <p className="mt-1 leading-relaxed">
          Hệ thống tách riêng manifest 32 quân cờ tại{' '}
          <code className="text-[#A58A56]">src/chess/assets/witcherPieceManifest.ts</code>. Để thay
          thế quân cờ bất kỳ bằng ảnh PNG/WebP hoặc mô hình GLB, chỉ cần đặt file vào{' '}
          <code className="text-[#A58A56]">public/chess-assets/</code> và khai báo đường dẫn trong{' '}
          <code className="text-[#A58A56]">CUSTOM_PIECE_ASSETS</code>.
        </p>
      </div>
    </div>
  );
}

import {useState} from 'react';
import {EyeOff, Lock, ShieldCheck, Unlock} from 'lucide-react';
import {estimateLocalStorageBytes} from '../../data/workspaceStorage';
import {PrivacySecuritySettings} from '../../types/note';
import {generateSalt, hashPasscode} from '../../utils/dateFormatting';

interface PrivacySecuritySettingsSectionProps {
  privacy: PrivacySecuritySettings;
  sessionStartedAt: string;
  accountEmail?: string;
  onChange: (next: PrivacySecuritySettings) => void;
  onLockNow: () => void;
}

export function PrivacySecuritySettingsSection({
  privacy,
  sessionStartedAt,
  accountEmail,
  onChange,
  onLockNow,
}: PrivacySecuritySettingsSectionProps) {
  const [pinInput, setPinInput] = useState('');
  const [pinConfirm, setPinConfirm] = useState('');
  const [pinFeedback, setPinFeedback] = useState<{ok: boolean; text: string} | null>(
    null,
  );
  const [savingPin, setSavingPin] = useState(false);

  const storageKb = Math.round((estimateLocalStorageBytes() / 1024) * 10) / 10;

  const handleSavePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPinFeedback(null);
    const cleaned = pinInput.trim();
    if (cleaned.length < 4 || cleaned.length > 16) {
      setPinFeedback({
        ok: false,
        text: 'Mã khóa ứng dụng phải từ 4 đến 16 ký tự.',
      });
      return;
    }
    if (cleaned !== pinConfirm.trim()) {
      setPinFeedback({
        ok: false,
        text: 'Xác nhận mã khóa không khớp.',
      });
      return;
    }

    setSavingPin(true);
    try {
      const salt = generateSalt();
      const hash = await hashPasscode(cleaned, salt);
      onChange({
        ...privacy,
        appLockEnabled: true,
        appLockHash: hash,
        appLockSalt: salt,
      });
      setPinInput('');
      setPinConfirm('');
      setPinFeedback({
        ok: true,
        text: 'Đã thiết lập mã khóa bảo vệ ứng dụng (lưu dưới dạng hàm băm SHA-256). Nhấn Save Changes để lưu bền vững.',
      });
    } finally {
      setSavingPin(false);
    }
  };

  const handleDisableLock = () => {
    onChange({
      ...privacy,
      appLockEnabled: false,
      appLockHash: null,
      appLockSalt: null,
    });
    setPinFeedback({
      ok: true,
      text: 'Đã tắt khóa ứng dụng trong bản nháp Settings.',
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
          Quyền riêng tư &amp; Bảo mật
        </h3>
        <p className="mt-1 text-[13.5px] text-stone-600 dark:text-stone-400">
          Kiểm soát dữ liệu chia sẻ với Klishko, che nội dung nhạy cảm, thiết lập khóa màn hình cục bộ và xem thông tin phiên.
        </p>
      </div>

      {/* AI & Visual Privacy */}
      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-4 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
          <ShieldCheck className="h-4 w-4 text-amber-700 dark:text-amber-300" />
          <span>Kiểm soát truy cập dữ liệu &amp; AI</span>
        </div>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-[13.5px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
              Cho phép chia sẻ ghi chú khả dụng với Klishko khi sử dụng Assistant / Planner
            </div>
            <div className="text-[12.5px] text-stone-500 dark:text-stone-400">
              Khi tắt, không có nội dung ghi chú nào được gửi vào ngữ cảnh AI.
            </div>
          </div>
          <input
            type="checkbox"
            checked={privacy.shareNotesWithAi}
            onChange={(e) =>
              onChange({...privacy, shareNotesWithAi: e.target.checked})
            }
            className="h-5 w-5 accent-amber-600 dark:accent-amber-400 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-3 border-t border-stone-900/10 pt-3.5 cursor-pointer dark:border-amber-200/15">
          <div className="flex items-start gap-2.5">
            <EyeOff className="mt-0.5 h-4 w-4 text-amber-700 dark:text-amber-300" />
            <div>
              <div className="text-[13.5px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
                Che trích đoạn nội dung trên thẻ ghi chú
              </div>
              <div className="text-[12.5px] text-stone-500 dark:text-stone-400">
                Ẩn đoạn xem trước nội dung trên lưới ghi chú; chỉ hiển thị khi Ngài nhấn mở ghi chú.
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={privacy.maskSensitivePreview}
            onChange={(e) =>
              onChange({...privacy, maskSensitivePreview: e.target.checked})
            }
            className="h-5 w-5 accent-amber-600 dark:accent-amber-400 cursor-pointer"
          />
        </label>

        <div className="rounded-xl border border-stone-900/10 bg-white/80 p-3.5 text-[12.5px] text-stone-700 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-stone-300">
          <strong>Nguyên tắc bảo mật khóa API:</strong> Khóa <code className="font-mono">GEMINI_API_KEY</code> luôn nằm ở Server-side Secrets, tuyệt đối không lưu trong <code className="font-mono">localStorage</code> hoặc mã nguồn trình duyệt.
        </div>
      </div>

      {/* App Lock Passcode */}
      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-4 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
            <Lock className="h-4 w-4 text-amber-700 dark:text-amber-300" />
            <span>Khóa màn hình ứng dụng (Local App Lock)</span>
          </div>

          {privacy.appLockEnabled && privacy.appLockHash && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onLockNow}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-950 px-3 py-1.5 text-[12px] font-semibold text-[#FAF8F3] hover:bg-stone-800 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Khóa ngay</span>
              </button>
              <button
                type="button"
                onClick={handleDisableLock}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-[12px] font-medium text-rose-700 hover:bg-rose-500/20 cursor-pointer dark:text-rose-300"
              >
                <Unlock className="h-3.5 w-3.5" />
                <span>Tắt khóa</span>
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleSavePasscode} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <input
            type="password"
            value={pinInput}
            onChange={(e) => setPinInput(e.target.value)}
            placeholder={
              privacy.appLockEnabled
                ? 'Nhập mã khóa mới (4–16 ký tự)'
                : 'Đặt mã khóa (4–16 ký tự)'
            }
            className="rounded-xl border border-stone-900/12 bg-white/90 px-3.5 py-2 text-[13px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
          />
          <input
            type="password"
            value={pinConfirm}
            onChange={(e) => setPinConfirm(e.target.value)}
            placeholder="Xác nhận mã khóa"
            className="rounded-xl border border-stone-900/12 bg-white/90 px-3.5 py-2 text-[13px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
          />
          <button
            type="submit"
            disabled={savingPin}
            className="rounded-xl bg-stone-950 px-4 py-2 text-[13px] font-semibold text-[#FAF8F3] hover:bg-stone-800 disabled:opacity-50 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
          >
            {savingPin
              ? 'Đang mã hóa...'
              : privacy.appLockEnabled
                ? 'Đổi mã khóa'
                : 'Bật khóa ứng dụng'}
          </button>
        </form>

        {pinFeedback && (
          <p
            className={`text-[12.5px] font-medium ${
              pinFeedback.ok
                ? 'text-amber-700 dark:text-amber-300'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {pinFeedback.text}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-900/10 pt-3.5 dark:border-amber-200/15">
          <label
            htmlFor="auto-lock-minutes"
            className="text-[13px] font-medium text-stone-800 dark:text-stone-200"
          >
            Tự động khóa khi không tương tác
          </label>
          <select
            id="auto-lock-minutes"
            value={privacy.autoLockMinutes}
            disabled={!privacy.appLockEnabled}
            onChange={(e) =>
              onChange({
                ...privacy,
                autoLockMinutes: Number(e.target.value) as 0 | 5 | 15 | 30,
              })
            }
            className="rounded-xl border border-stone-900/12 bg-white/90 px-3 py-1.5 text-[13px] text-stone-950 disabled:opacity-50 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
          >
            <option value={0}>Không tự động</option>
            <option value={5}>Sau 5 phút</option>
            <option value={15}>Sau 15 phút</option>
            <option value={30}>Sau 30 phút</option>
          </select>
        </div>
      </div>

      {/* Session & Storage Overview */}
      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-2 text-[13px] dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="font-semibold text-stone-950 dark:text-[#FAF8F3]">
          Phiên làm việc hiện tại &amp; Đồng bộ Cloud
        </div>
        <p className="text-stone-600 dark:text-stone-300">
          Chế độ lưu trữ: Cloud Firestore cô lập theo UID (kết hợp bộ nhớ đệm tệp ảnh IndexedDB) · Bộ nhớ cấu hình cục bộ:{' '}
          <span className="font-mono font-semibold tabular-nums">{storageKb} KB</span>
        </p>
        <p className="text-stone-500 dark:text-stone-400">
          Bắt đầu phiên: <span className="font-mono tabular-nums">{new Date(sessionStartedAt).toLocaleString('vi-VN')}</span> ·{' '}
          {accountEmail
            ? `Đã xác thực Google (${accountEmail})`
            : 'Firebase Authentication'}
        </p>
      </div>
    </div>
  );
}

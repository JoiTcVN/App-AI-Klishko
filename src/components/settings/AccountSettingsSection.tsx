import {useState} from 'react';
import {
  AlertTriangle,
  Calendar,
  Cloud,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {UserAccountProfile} from '../../services/firestoreWorkspace';

interface AccountSettingsSectionProps {
  accountProfile: UserAccountProfile;
  workspaceCounts: {
    notes: number;
    tasks: number;
    plans: number;
    visionBoards: number;
    conversations: number;
  };
  onSignOut: () => Promise<void>;
  onDeleteAccountData: () => Promise<void>;
}

function formatDateTimeVi(value?: string): string {
  if (!value) return 'Chưa ghi nhận';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString('vi-VN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

export function AccountSettingsSection({
  accountProfile,
  workspaceCounts,
  onSignOut,
  onDeleteAccountData,
}: AccountSettingsSectionProps) {
  const [signingOut, setSigningOut] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const initials = (accountProfile.displayName || accountProfile.email || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleSignOutClick = async () => {
    setSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setSigningOut(false);
    }
  };

  const handleConfirmDeleteAccountData = async () => {
    if (confirmText.trim().toUpperCase() !== 'XOA TAI KHOAN') {
      setDeleteError('Vui lòng nhập đúng cụm từ XOA TAI KHOAN để xác nhận.');
      return;
    }
    setDeleteError(null);
    setDeleting(true);
    try {
      await onDeleteAccountData();
    } catch (err) {
      setDeleteError(
        err instanceof Error
          ? err.message
          : 'Không thể xóa dữ liệu tài khoản trên Cloud Firestore.',
      );
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
          Tài khoản Google &amp; Đồng bộ Cloud
        </h3>
        <p className="mt-1 text-[13.5px] text-stone-600 dark:text-stone-400">
          Quản lý phiên đăng nhập Firebase Authentication và không gian dữ liệu Cloud Firestore riêng theo UID của Ngài.
        </p>
      </div>

      {/* Google Account Card */}
      <div className="rounded-2xl border border-stone-900/12 bg-white/75 p-5 backdrop-blur-md space-y-5 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-amber-500/35 bg-gradient-to-br from-stone-900 to-amber-700 flex items-center justify-center text-lg font-bold text-[#FAF8F3] shadow-md dark:from-amber-400 dark:to-yellow-500 dark:text-stone-950">
              {accountProfile.photoURL ? (
                <img
                  src={accountProfile.photoURL}
                  alt={accountProfile.displayName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              ) : (
                <span>{initials}</span>
              )}
            </div>

            <div className="min-w-0 space-y-1">
              <div className="truncate font-serif text-xl font-bold text-stone-950 dark:text-[#FAF8F3]">
                {accountProfile.displayName}
              </div>
              <div className="flex items-center gap-1.5 truncate text-[13px] text-stone-600 dark:text-stone-300">
                <Mail className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-300" />
                <span className="truncate">{accountProfile.email}</span>
              </div>
              <div className="flex items-center gap-1.5 text-[11.5px] font-mono text-stone-500 dark:text-stone-400">
                <KeyRound className="h-3 w-3 shrink-0 text-amber-700 dark:text-amber-300" />
                <span className="truncate">UID: {accountProfile.uid}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOutClick}
            disabled={signingOut}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-900/12 bg-white px-4 py-2.5 text-[13px] font-semibold text-stone-950 shadow-xs transition-colors hover:bg-stone-50 disabled:opacity-60 cursor-pointer whitespace-nowrap dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#FAF8F3] dark:hover:bg-[#2a241b]"
          >
            <LogOut className="h-4 w-4" />
            <span>{signingOut ? 'Đang đăng xuất...' : 'Sign Out'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-stone-900/10 pt-4 sm:grid-cols-2 dark:border-amber-200/15">
          <div className="rounded-xl border border-stone-900/10 bg-white/80 p-3.5 dark:border-amber-200/15 dark:bg-[#201C16]">
            <div className="flex items-center gap-2 text-[12px] font-medium text-stone-500 dark:text-stone-400">
              <Calendar className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" />
              <span>Ngày đăng ký tài khoản</span>
            </div>
            <div className="mt-1 text-[13.5px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
              {formatDateTimeVi(accountProfile.registeredAt)}
            </div>
          </div>

          <div className="rounded-xl border border-stone-900/10 bg-white/80 p-3.5 dark:border-amber-200/15 dark:bg-[#201C16]">
            <div className="flex items-center gap-2 text-[12px] font-medium text-stone-500 dark:text-stone-400">
              <ShieldCheck className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" />
              <span>Phiên đăng nhập gần nhất</span>
            </div>
            <div className="mt-1 text-[13.5px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
              {formatDateTimeVi(accountProfile.lastLoginAt)}
            </div>
          </div>
        </div>
      </div>

      {/* Per-UID Firestore Workspace Stats */}
      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-3 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
          <Cloud className="h-4 w-4 text-amber-700 dark:text-amber-300" />
          <span>Dữ liệu riêng đang đồng bộ trên Cloud Firestore</span>
        </div>
        <p className="text-[12.5px] text-stone-600 dark:text-stone-400">
          Toàn bộ dữ liệu dưới đây được lưu trong phân vùng riêng <code className="font-mono">users/{accountProfile.uid}</code> và được bảo vệ bởi Firebase Security Rules.
        </p>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {[
            {label: 'Ghi chú', count: workspaceCounts.notes},
            {label: 'Công việc', count: workspaceCounts.tasks},
            {label: 'Kế hoạch', count: workspaceCounts.plans},
            {label: 'Vision Board', count: workspaceCounts.visionBoards},
            {label: 'Hội thoại AI', count: workspaceCounts.conversations},
          ].map((stat) => (
            <div
              key={stat.label}
              className="rounded-xl border border-stone-900/10 bg-white/80 px-3 py-2.5 text-center dark:border-amber-200/15 dark:bg-[#201C16]"
            >
              <div className="font-mono text-lg font-bold tabular-nums text-stone-950 dark:text-amber-300">
                {stat.count}
              </div>
              <div className="text-[11.5px] text-stone-500 dark:text-stone-400">
                {stat.label}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Danger Zone: Confirmed Account Data Deletion */}
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/[0.06] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[14px] font-semibold text-rose-800 dark:text-rose-200">
              <AlertTriangle className="h-4 w-4" />
              <span>Xóa toàn bộ dữ liệu tài khoản trên Cloud</span>
            </div>
            <p className="mt-1 text-[12.5px] text-rose-700/90 dark:text-rose-200/80">
              Xóa vĩnh viễn toàn bộ Ghi chú, Task Manager, Visual Planner, Vision Board, hội thoại Klishko và cài đặt thuộc UID hiện tại khỏi Cloud Firestore rồi đăng xuất.
            </p>
          </div>

          {!confirmDeleteOpen && (
            <button
              type="button"
              onClick={() => {
                setConfirmDeleteOpen(true);
                setConfirmText('');
                setDeleteError(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-600 px-3.5 py-2 text-[12.5px] font-semibold text-white hover:bg-rose-700 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa dữ liệu tài khoản</span>
            </button>
          )}
        </div>

        {confirmDeleteOpen && (
          <div
            role="alertdialog"
            aria-modal="true"
            className="rounded-xl border border-rose-500/35 bg-white/90 p-4 space-y-3 dark:bg-[#161410]/95"
          >
            <p className="text-[13px] font-medium text-stone-950 dark:text-[#FAF8F3]">
              Hành động này không thể hoàn tác. Nhập{' '}
              <code className="rounded bg-rose-500/15 px-1.5 py-0.5 font-mono text-rose-700 dark:text-rose-300">
                XOA TAI KHOAN
              </code>{' '}
              để xác nhận xóa toàn bộ dữ liệu của tài khoản{' '}
              <span className="font-semibold">{accountProfile.email}</span>:
            </p>
            <input
              type="text"
              value={confirmText}
              onChange={(e) => {
                setConfirmText(e.target.value);
                setDeleteError(null);
              }}
              placeholder="Nhập XOA TAI KHOAN..."
              className="w-full rounded-xl border border-rose-500/35 bg-white px-3.5 py-2 text-[13px] text-stone-950 focus:outline-none focus:ring-2 focus:ring-rose-500/35 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            />
            {deleteError && (
              <p className="text-[12.5px] text-rose-600 dark:text-rose-400">
                {deleteError}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDeleteAccountData}
                className="rounded-xl bg-rose-600 px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-rose-700 disabled:opacity-60 cursor-pointer"
              >
                {deleting ? 'Đang xóa dữ liệu...' : 'Xác nhận xóa vĩnh viễn & Đăng xuất'}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteOpen(false)}
                className="rounded-xl border border-stone-900/15 px-4 py-2 text-[12.5px] font-medium text-stone-700 hover:bg-stone-100 cursor-pointer dark:border-amber-200/20 dark:text-stone-300 dark:hover:bg-[#201C16]"
              >
                Hủy bỏ
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

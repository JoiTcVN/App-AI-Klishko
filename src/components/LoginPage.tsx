import {
  AlertCircle,
  Bot,
  CalendarRange,
  FileText,
  ListTodo,
  Lock,
  Moon,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import {ThemeMode} from '../types/note';
import {DoricColumnEmblem} from './GreekOrnament';
import {HellenicBackground} from './HellenicBackground';

interface LoginPageProps {
  signingIn: boolean;
  authError: string | null;
  onSignInWithGoogle: () => void;
  onDismissError: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const WORKSPACE_HIGHLIGHTS = [
  {
    icon: FileText,
    title: 'Personal Notes',
    desc: 'Lưu giữ suy ngẫm, thư mục chủ đề và thẻ ghi chú tinh gọn.',
  },
  {
    icon: Bot,
    title: 'Klishko Assistant',
    desc: 'Trợ lý tận tụy giúp Ngài tóm tắt ghi chú, lập kế hoạch và tạo việc bằng Gemini.',
  },
  {
    icon: CalendarRange,
    title: 'Visual Planner',
    desc: 'Theo dõi dự án theo ngày, tuần, tháng cùng Kanban & Vision Board.',
  },
  {
    icon: ListTodo,
    title: 'Task Manager',
    desc: 'Sắp xếp ưu tiên, hạn hoàn thành và đồng bộ theo thời gian thực.',
  },
];

export function LoginPage({
  signingIn,
  authError,
  onSignInWithGoogle,
  onDismissError,
  theme,
  onToggleTheme,
}: LoginPageProps) {
  return (
    <div className="relative flex min-h-screen w-full flex-col justify-between overflow-x-hidden px-4 py-6 text-stone-900 sm:px-8 lg:px-12 dark:text-[#F6F2E9]">
      <HellenicBackground backgroundStyle="hellenic-classic" animateBackground />

      {/* Top Navigation Strip */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-700/25 bg-white/80 text-amber-800 shadow-sm backdrop-blur-md dark:border-amber-300/25 dark:bg-[#12110E]/80 dark:text-amber-300">
            <DoricColumnEmblem className="h-5 w-5" />
          </div>
          <div>
            <div className="font-serif text-xl font-bold leading-none tracking-tight text-stone-950 dark:text-[#F6F2E9]">
              Personal Notes
            </div>
            <div className="mt-1 text-[11px] font-medium tracking-wide text-stone-500 dark:text-[#9A9281]">
              Hellenic Archive &amp; Klishko Workspace
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Chuyển chế độ Sáng/Tối"
          className="inline-flex items-center gap-2 rounded-xl border border-stone-900/12 bg-white/75 px-3.5 py-2 text-[13px] font-medium text-stone-800 backdrop-blur-md transition-colors hover:bg-white cursor-pointer dark:border-amber-200/20 dark:bg-[#12110E]/80 dark:text-[#EAE4D7] dark:hover:bg-stone-900"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-4 w-4 text-amber-300" />
              <span className="hidden sm:inline">Light Mode</span>
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-amber-800" />
              <span className="hidden sm:inline">Dark Mode</span>
            </>
          )}
        </button>
      </header>

      {/* Main Centered Editorial + Glassmorphism Grid */}
      <main className="mx-auto my-auto grid w-full max-w-6xl grid-cols-1 items-center gap-10 py-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14">
        {/* Left Editorial / Product Overview */}
        <section className="space-y-7">
          <div className="space-y-4">
            <h1 className="font-serif text-4xl font-bold leading-[1.1] tracking-tight text-stone-950 sm:text-5xl dark:text-[#F6F2E9] text-balance">
              Không gian ghi chú &amp; hoạch định cá nhân{' '}
              <span className="bg-gradient-to-r from-amber-700 via-yellow-600 to-amber-500 bg-clip-text text-transparent dark:from-amber-200 dark:via-amber-300 dark:to-yellow-500">
                riêng tư tuyệt đối.
              </span>
            </h1>
            <p className="max-w-xl text-[15.5px] leading-relaxed text-stone-600 dark:text-[#C9C2B2]">
              Đăng nhập bằng Google để đồng bộ toàn bộ Ghi chú, Task Manager, Visual Planner,
              Vision Board, Klishko Assistant và cài đặt cá nhân hóa trên không gian Cloud Firestore
              tách biệt theo tài khoản của riêng Ngài.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {WORKSPACE_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-stone-900/10 bg-white/65 p-4 backdrop-blur-xl transition-transform duration-200 hover:-translate-y-0.5 dark:border-amber-200/15 dark:bg-[#12110E]/70"
                >
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-700/20 bg-stone-950 text-amber-300 dark:border-amber-300/25 dark:bg-amber-400/15 dark:text-amber-300">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h2 className="text-[14px] font-semibold text-stone-950 dark:text-[#F6F2E9]">
                      {item.title}
                    </h2>
                  </div>
                  <p className="mt-2 text-[12.5px] leading-relaxed text-stone-600 dark:text-[#A9A190]">
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right Glassmorphism Login Card */}
        <section className="mx-auto w-full max-w-md">
          <div className="rounded-3xl border border-stone-900/12 bg-white/80 p-7 shadow-[0_24px_64px_rgba(20,16,8,0.12)] backdrop-blur-2xl sm:p-8 dark:border-amber-300/20 dark:bg-[#12110E]/85 dark:shadow-[0_24px_64px_rgba(212,175,55,0.12)]">
            <div className="space-y-2 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/35 bg-stone-950 text-amber-300 shadow-lg shadow-stone-950/20 dark:bg-gradient-to-br dark:from-amber-400 dark:to-yellow-500 dark:text-stone-950">
                <Lock className="h-6 w-6" />
              </div>
              <h2 className="pt-2 font-serif text-2xl font-bold text-stone-950 dark:text-[#F6F2E9]">
                Kính chào Ngài trở lại
              </h2>
              <p className="text-[13.5px] text-stone-600 dark:text-[#B9B1A0]">
                Đăng nhập an toàn để mở kho lưu trữ cá nhân của Ngài.
              </p>
            </div>

            {authError && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-[13px] text-rose-800 dark:text-rose-200"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                <span className="flex-1 leading-relaxed">{authError}</span>
                <button
                  type="button"
                  onClick={onDismissError}
                  aria-label="Đóng thông báo lỗi"
                  className="opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            <div className="mt-7 space-y-4">
              <button
                type="button"
                onClick={onSignInWithGoogle}
                disabled={signingIn}
                className="group flex w-full items-center justify-center gap-3 rounded-2xl border border-stone-900/15 bg-white px-5 py-3.5 text-[14.5px] font-semibold text-stone-950 shadow-[0_8px_24px_rgba(20,16,8,0.08)] transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-600/50 hover:shadow-[0_12px_28px_rgba(180,138,40,0.18)] disabled:pointer-events-none disabled:opacity-65 cursor-pointer dark:border-amber-300/25 dark:bg-stone-900 dark:text-[#F6F2E9] dark:hover:border-amber-300/60"
              >
                {signingIn ? (
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-amber-600 border-t-transparent dark:border-amber-400 dark:border-t-transparent" />
                ) : (
                  <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                <span>
                  {signingIn ? 'Đang xác thực với Google...' : 'Continue with Google'}
                </span>
              </button>

              <div className="rounded-2xl border border-stone-900/10 bg-stone-900/[0.035] p-4 text-[12.5px] leading-relaxed text-stone-600 dark:border-amber-200/15 dark:bg-white/[0.03] dark:text-[#B9B1A0]">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                  <div>
                    <p className="font-semibold text-stone-900 dark:text-[#F6F2E9]">
                      Dữ liệu cô lập theo từng tài khoản (UID)
                    </p>
                    <p className="mt-1 opacity-90">
                      Phiên đăng nhập được quản lý trực tiếp bởi Firebase Auth SDK. Quy tắc bảo mật
                      Firestore từ chối mọi truy cập trái phép từ tài khoản khác.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Subtle Footer */}
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 text-[12px] text-stone-500 dark:text-[#8E8675]">
        <span>Personal Notes Workspace · Firebase Authentication &amp; Cloud Firestore</span>
        <span>Protected per-UID data isolation</span>
      </footer>
    </div>
  );
}

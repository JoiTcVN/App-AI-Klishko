import {
  Archive,
  BookMarked,
  BookOpen,
  Bot,
  CalendarRange,
  Compass,
  Crown,
  Feather,
  FileText,
  Lightbulb,
  ListTodo,
  LogOut,
  Moon,
  Pin,
  Plus,
  Settings,
  SlidersHorizontal,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {StoredMediaRecord} from '../data/plannerMediaDb';
import {UserAccountProfile} from '../services/firestoreWorkspace';
import {
  AppSection,
  NavFilter,
  PersonalProfileSettings,
  SidebarLayoutMode,
  ThemeMode,
} from '../types/note';
import {DoricColumnEmblem, GreekMeanderDivider} from './GreekOrnament';

interface SidebarProps {
  activeSection: AppSection;
  onSelectSection: (section: AppSection) => void;
  activeFilter: NavFilter;
  onSelectFilter: (filter: NavFilter) => void;
  counts: Record<NavFilter, number>;
  onCreateNote: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  apiConnected?: boolean;
  openTaskCount?: number;
  planCount?: number;
  notebookCount?: number;
  sidebarLayout?: SidebarLayoutMode;
  sidebarPosition?: 'left' | 'right';
  profile?: PersonalProfileSettings;
  accountProfile?: UserAccountProfile | null;
  onOpenAccountSettings?: () => void;
  onSignOut?: () => Promise<void>;
  mediaMap?: Record<string, StoredMediaRecord>;
}

const PRIMARY_ITEMS: Array<{
  id: NavFilter;
  label: string;
  icon: typeof FileText;
}> = [
  {id: 'all', label: 'Tất cả ghi chú', icon: FileText},
  {id: 'pinned', label: 'Đã ghim', icon: Pin},
];

const FOLDER_ITEMS: Array<{
  id: NavFilter;
  label: string;
  icon: typeof Compass;
}> = [
  {id: 'philosophy', label: 'Triết học & Suy ngẫm', icon: Compass},
  {id: 'journal', label: 'Nhật ký cá nhân', icon: Feather},
  {id: 'reading', label: 'Đọc sách & Trích dẫn', icon: BookOpen},
  {id: 'ideas', label: 'Ý tưởng sáng tạo', icon: Lightbulb},
];

const UTILITY_ITEMS: Array<{
  id: NavFilter;
  label: string;
  icon: typeof Archive;
}> = [
  {id: 'archive', label: 'Lưu trữ', icon: Archive},
  {id: 'trash', label: 'Thùng rác', icon: Trash2},
];

export function Sidebar({
  activeSection,
  onSelectSection,
  activeFilter,
  onSelectFilter,
  counts,
  onCreateNote,
  theme,
  onToggleTheme,
  mobileOpen,
  onCloseMobile,
  apiConnected,
  openTaskCount = 0,
  planCount = 0,
  notebookCount = 0,
  sidebarLayout = 'expanded',
  sidebarPosition = 'left',
  profile,
  accountProfile,
  onOpenAccountSettings,
  onSignOut,
  mediaMap = {},
}: SidebarProps) {
  const handleSelect = (filter: NavFilter) => {
    onSelectSection('notes');
    onSelectFilter(filter);
    onCloseMobile();
  };

  const renderNavItem = (item: {
    id: NavFilter;
    label: string;
    icon: typeof FileText;
  }) => {
    const Icon = item.icon;
    const isActive = activeSection === 'notes' && activeFilter === item.id;

    return (
      <button
        key={item.id}
        type="button"
        onClick={() => handleSelect(item.id)}
        aria-current={isActive ? 'page' : undefined}
        className={`group flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-medium transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/50 dark:focus-visible:ring-amber-400/50 ${
          isActive
            ? 'bg-stone-900 text-[#FAF8F3] shadow-[0_6px_18px_rgba(24,20,14,0.18)] dark:bg-amber-400/15 dark:text-amber-200 dark:border dark:border-amber-300/30 dark:shadow-[0_6px_20px_rgba(212,175,55,0.12)]'
            : 'text-stone-700 hover:bg-stone-900/[0.055] hover:text-stone-950 dark:text-[#C9C2B2] dark:hover:bg-white/[0.055] dark:hover:text-[#F6F2E9] border border-transparent'
        }`}
      >
        <span className="flex min-w-0 items-center gap-3">
          <Icon
            strokeWidth={isActive ? 2 : 1.7}
            className={`h-4 w-4 shrink-0 transition-colors ${
              isActive
                ? 'text-amber-300 dark:text-amber-300'
                : 'text-stone-500 group-hover:text-amber-800 dark:text-[#8E8675] dark:group-hover:text-amber-300'
            }`}
          />
          <span className="truncate">{item.label}</span>
        </span>
        <span
          className={`font-mono text-[11.5px] tabular-nums shrink-0 ${
            isActive
              ? 'text-amber-200/90 dark:text-amber-200'
              : 'text-stone-400 dark:text-[#7D7667]'
          }`}
        >
          {counts[item.id] ?? 0}
        </span>
      </button>
    );
  };

  const isApiManagerActive = activeSection === 'ai-manager';

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between px-4 py-5">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between gap-2 px-1.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-amber-700/25 bg-white/75 text-amber-800 shadow-sm dark:border-amber-300/25 dark:bg-amber-400/10 dark:text-amber-300">
              <DoricColumnEmblem className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-serif text-[21px] font-bold leading-none tracking-tight text-stone-950 dark:text-[#F6F2E9] whitespace-nowrap">
                Personal Notes
              </h1>
              <p className="mt-1 text-[11px] font-medium tracking-wide text-stone-500 dark:text-[#9A9281] whitespace-nowrap">
                Hellenic Archive
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Đóng thanh bên"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-600 hover:bg-stone-900/5 lg:hidden dark:text-stone-300 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <GreekMeanderDivider className="my-4" />

        {/* Primary Action */}
        <button
          type="button"
          onClick={() => {
            onSelectSection('notes');
            onCreateNote();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13.5px] font-semibold transition-all duration-200 cursor-pointer whitespace-nowrap
            bg-stone-900 text-[#FAF8F3] shadow-[0_6px_18px_rgba(20,17,12,0.16)] hover:bg-stone-800 hover:-translate-y-0.5
            dark:bg-gradient-to-r dark:from-amber-400 dark:to-yellow-500 dark:text-stone-950 dark:shadow-[0_6px_22px_rgba(212,175,55,0.22)] dark:hover:from-amber-300 dark:hover:to-yellow-400
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/60"
        >
          <Plus className="h-4 w-4 shrink-0" strokeWidth={2.2} />
          <span>Tạo ghi chú mới</span>
        </button>

        {/* Primary Filters */}
        <nav className="mt-6 space-y-1" aria-label="Điều hướng ghi chú">
          {PRIMARY_ITEMS.map(renderNavItem)}

          <div className="pt-5 pb-1.5 px-3">
            <span className="text-[11px] font-semibold tracking-wider text-stone-400 dark:text-[#7D7667]">
              Thư mục lưu trữ
            </span>
          </div>
          {FOLDER_ITEMS.map(renderNavItem)}

          <div className="pt-5 pb-1.5 px-3">
            <span className="text-[11px] font-semibold tracking-wider text-stone-400 dark:text-[#7D7667]">
              Quản lý
            </span>
          </div>
          {UTILITY_ITEMS.map(renderNavItem)}

          <div className="pt-5 pb-1.5 px-3">
            <span className="text-[11px] font-semibold tracking-wider text-stone-400 dark:text-[#7D7667]">
              Không gian AI &amp; Công việc
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              onSelectSection('assistant');
              onCloseMobile();
            }}
            aria-current={activeSection === 'assistant' ? 'page' : undefined}
            className={`group flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-medium transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/50 dark:focus-visible:ring-amber-400/50 ${
              activeSection === 'assistant'
                ? 'bg-stone-900 text-[#FAF8F3] shadow-[0_6px_18px_rgba(24,20,14,0.18)] dark:bg-amber-400/15 dark:text-amber-200 dark:border dark:border-amber-300/30 dark:shadow-[0_6px_20px_rgba(212,175,55,0.12)]'
                : 'text-stone-700 hover:bg-stone-900/[0.055] hover:text-stone-950 dark:text-[#C9C2B2] dark:hover:bg-white/[0.055] dark:hover:text-[#F6F2E9] border border-transparent'
            }`}
          >
            <span className="flex min-w-0 items-center gap-3">
              <Bot
                strokeWidth={activeSection === 'assistant' ? 2 : 1.7}
                className={`h-4 w-4 shrink-0 transition-colors ${
                  activeSection === 'assistant'
                    ? 'text-amber-300'
                    : 'text-stone-500 group-hover:text-amber-800 dark:text-[#8E8675] dark:group-hover:text-amber-300'
                }`}
              />
              <span className="truncate">Klishko Assistant</span>
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection('tasks');
              onCloseMobile();
            }}
            aria-current={activeSection === 'tasks' ? 'page' : undefined}
            className={`group flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-medium transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/50 dark:focus-visible:ring-amber-400/50 ${
              activeSection === 'tasks'
                ? 'bg-stone-900 text-[#FAF8F3] shadow-[0_6px_18px_rgba(24,20,14,0.18)] dark:bg-amber-400/15 dark:text-amber-200 dark:border dark:border-amber-300/30 dark:shadow-[0_6px_20px_rgba(212,175,55,0.12)]'
                : 'text-stone-700 hover:bg-stone-900/[0.055] hover:text-stone-950 dark:text-[#C9C2B2] dark:hover:bg-white/[0.055] dark:hover:text-[#F6F2E9] border border-transparent'
            }`}
          >
            <span className="flex min-w-0 items-center gap-3">
              <ListTodo
                strokeWidth={activeSection === 'tasks' ? 2 : 1.7}
                className={`h-4 w-4 shrink-0 transition-colors ${
                  activeSection === 'tasks'
                    ? 'text-amber-300'
                    : 'text-stone-500 group-hover:text-amber-800 dark:text-[#8E8675] dark:group-hover:text-amber-300'
                }`}
              />
              <span className="truncate">Task Manager</span>
            </span>
            <span
              className={`font-mono text-[11.5px] tabular-nums shrink-0 ${
                activeSection === 'tasks'
                  ? 'text-amber-200'
                  : 'text-stone-400 dark:text-[#7D7667]'
              }`}
            >
              {openTaskCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection('planner');
              onCloseMobile();
            }}
            aria-current={activeSection === 'planner' ? 'page' : undefined}
            className={`group flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-medium transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/50 dark:focus-visible:ring-amber-400/50 ${
              activeSection === 'planner'
                ? 'bg-stone-900 text-[#FAF8F3] shadow-[0_6px_18px_rgba(24,20,14,0.18)] dark:bg-amber-400/15 dark:text-amber-200 dark:border dark:border-amber-300/30 dark:shadow-[0_6px_20px_rgba(212,175,55,0.12)]'
                : 'text-stone-700 hover:bg-stone-900/[0.055] hover:text-stone-950 dark:text-[#C9C2B2] dark:hover:bg-white/[0.055] dark:hover:text-[#F6F2E9] border border-transparent'
            }`}
          >
            <span className="flex min-w-0 items-center gap-3">
              <CalendarRange
                strokeWidth={activeSection === 'planner' ? 2 : 1.7}
                className={`h-4 w-4 shrink-0 transition-colors ${
                  activeSection === 'planner'
                    ? 'text-amber-300'
                    : 'text-stone-500 group-hover:text-amber-800 dark:text-[#8E8675] dark:group-hover:text-amber-300'
                }`}
              />
              <span className="truncate">Visual Planner</span>
            </span>
            <span
              className={`font-mono text-[11.5px] tabular-nums shrink-0 ${
                activeSection === 'planner'
                  ? 'text-amber-200'
                  : 'text-stone-400 dark:text-[#7D7667]'
              }`}
            >
              {planCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection('notebooklm');
              onCloseMobile();
            }}
            aria-current={activeSection === 'notebooklm' ? 'page' : undefined}
            className={`group flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-medium transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/50 dark:focus-visible:ring-amber-400/50 ${
              activeSection === 'notebooklm'
                ? 'bg-stone-900 text-[#FAF8F3] shadow-[0_6px_18px_rgba(24,20,14,0.18)] dark:bg-amber-400/15 dark:text-amber-200 dark:border dark:border-amber-300/30 dark:shadow-[0_6px_20px_rgba(212,175,55,0.12)]'
                : 'text-stone-700 hover:bg-stone-900/[0.055] hover:text-stone-950 dark:text-[#C9C2B2] dark:hover:bg-white/[0.055] dark:hover:text-[#F6F2E9] border border-transparent'
            }`}
          >
            <span className="flex min-w-0 items-center gap-3">
              <BookMarked
                strokeWidth={activeSection === 'notebooklm' ? 2 : 1.7}
                className={`h-4 w-4 shrink-0 transition-colors ${
                  activeSection === 'notebooklm'
                    ? 'text-amber-300'
                    : 'text-stone-500 group-hover:text-amber-800 dark:text-[#8E8675] dark:group-hover:text-amber-300'
                }`}
              />
              <span className="truncate">Google NotebookLM</span>
            </span>
            <span
              className={`font-mono text-[11.5px] tabular-nums shrink-0 ${
                activeSection === 'notebooklm'
                  ? 'text-amber-200'
                  : 'text-stone-400 dark:text-[#7D7667]'
              }`}
            >
              {notebookCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection('chess');
              onCloseMobile();
            }}
            aria-current={activeSection === 'chess' ? 'page' : undefined}
            className={`group flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-medium transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/50 dark:focus-visible:ring-amber-400/50 ${
              activeSection === 'chess'
                ? 'bg-stone-900 text-[#FAF8F3] shadow-[0_6px_18px_rgba(24,20,14,0.18)] dark:bg-amber-400/15 dark:text-amber-200 dark:border dark:border-amber-300/30 dark:shadow-[0_6px_20px_rgba(212,175,55,0.12)]'
                : 'text-stone-700 hover:bg-stone-900/[0.055] hover:text-stone-950 dark:text-[#C9C2B2] dark:hover:bg-white/[0.055] dark:hover:text-[#F6F2E9] border border-transparent'
            }`}
          >
            <span className="flex min-w-0 items-center gap-3">
              <Crown
                strokeWidth={activeSection === 'chess' ? 2 : 1.7}
                className={`h-4 w-4 shrink-0 transition-colors ${
                  activeSection === 'chess'
                    ? 'text-amber-300'
                    : 'text-stone-500 group-hover:text-amber-800 dark:text-[#8E8675] dark:group-hover:text-amber-300'
                }`}
              />
              <span className="truncate">Raven Chess</span>
            </span>
            <span
              className={`font-mono text-[10.5px] shrink-0 ${
                activeSection === 'chess'
                  ? 'text-amber-200'
                  : 'text-stone-400 dark:text-[#7D7667]'
              }`}
            >
              Witcher
            </span>
          </button>

          <div className="pt-5 pb-1.5 px-3">
            <span className="text-[11px] font-semibold tracking-wider text-stone-400 dark:text-[#7D7667]">
              Cài đặt hệ thống
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              onSelectSection('ai-manager');
              onCloseMobile();
            }}
            aria-current={isApiManagerActive ? 'page' : undefined}
            className={`group flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-medium transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/50 dark:focus-visible:ring-amber-400/50 ${
              isApiManagerActive
                ? 'bg-stone-900 text-[#FAF8F3] shadow-[0_6px_18px_rgba(24,20,14,0.18)] dark:bg-amber-400/15 dark:text-amber-200 dark:border dark:border-amber-300/30 dark:shadow-[0_6px_20px_rgba(212,175,55,0.12)]'
                : 'text-stone-700 hover:bg-stone-900/[0.055] hover:text-stone-950 dark:text-[#C9C2B2] dark:hover:bg-white/[0.055] dark:hover:text-[#F6F2E9] border border-transparent'
            }`}
          >
            <span className="flex min-w-0 items-center gap-3">
              <SlidersHorizontal
                strokeWidth={isApiManagerActive ? 2 : 1.7}
                className={`h-4 w-4 shrink-0 transition-colors ${
                  isApiManagerActive
                    ? 'text-amber-300 dark:text-amber-300'
                    : 'text-stone-500 group-hover:text-amber-800 dark:text-[#8E8675] dark:group-hover:text-amber-300'
                }`}
              />
              <span className="truncate">AI API Manager</span>
            </span>
            {apiConnected !== undefined && (
              <span
                className={`font-mono text-[10.5px] shrink-0 ${
                  isApiManagerActive
                    ? 'text-amber-200'
                    : apiConnected
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-stone-400 dark:text-[#7D7667]'
                }`}
              >
                {apiConnected ? 'On' : 'Off'}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onSelectSection('settings');
              onCloseMobile();
            }}
            aria-current={activeSection === 'settings' ? 'page' : undefined}
            className={`group flex w-full items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 text-left text-[13.5px] font-medium transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/50 dark:focus-visible:ring-amber-400/50 ${
              activeSection === 'settings'
                ? 'bg-stone-900 text-[#FAF8F3] shadow-[0_6px_18px_rgba(24,20,14,0.18)] dark:bg-amber-400/15 dark:text-amber-200 dark:border dark:border-amber-300/30 dark:shadow-[0_6px_20px_rgba(212,175,55,0.12)]'
                : 'text-stone-700 hover:bg-stone-900/[0.055] hover:text-stone-950 dark:text-[#C9C2B2] dark:hover:bg-white/[0.055] dark:hover:text-[#F6F2E9] border border-transparent'
            }`}
          >
            <span className="flex min-w-0 items-center gap-3">
              <Settings
                strokeWidth={activeSection === 'settings' ? 2 : 1.7}
                className={`h-4 w-4 shrink-0 transition-colors ${
                  activeSection === 'settings'
                    ? 'text-amber-300'
                    : 'text-stone-500 group-hover:text-amber-800 dark:text-[#8E8675] dark:group-hover:text-amber-300'
                }`}
              />
              <span className="truncate">Cài đặt (Settings)</span>
            </span>
          </button>
        </nav>
      </div>

      {/* Bottom Google Profile Card, Sign Out & Theme Toggle */}
      <div className="pt-4 mt-4 space-y-2.5 border-t border-stone-900/10 dark:border-amber-200/10">
        {(accountProfile || (profile && profile.showGreetingBanner)) && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (onOpenAccountSettings) {
                  onOpenAccountSettings();
                } else {
                  onSelectSection('settings');
                }
                onCloseMobile();
              }}
              title="Xem hồ sơ tài khoản Google & cài đặt"
              className="flex min-w-0 flex-1 items-center gap-2.5 rounded-xl border border-stone-900/10 bg-white/65 px-3 py-2 text-left transition-colors hover:bg-white/90 cursor-pointer dark:border-amber-200/15 dark:bg-white/[0.04] dark:hover:bg-white/[0.08]"
            >
              {profile?.avatarMediaId && mediaMap[profile.avatarMediaId] ? (
                <img
                  src={mediaMap[profile.avatarMediaId].dataUrl}
                  alt={profile.displayName}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 shrink-0 rounded-xl object-cover border border-amber-500/25"
                />
              ) : accountProfile?.photoURL ? (
                <img
                  src={accountProfile.photoURL}
                  alt={accountProfile.displayName}
                  referrerPolicy="no-referrer"
                  className="h-8 w-8 shrink-0 rounded-xl object-cover border border-amber-500/25"
                />
              ) : (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-stone-900 text-[12px] font-bold text-amber-300 dark:bg-amber-400/20 dark:text-amber-200">
                  {(
                    accountProfile?.displayName ||
                    profile?.displayName ||
                    'P'
                  )
                    .trim()
                    .slice(0, 1)
                    .toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="truncate text-[12.5px] font-semibold text-stone-950 dark:text-[#F6F2E9]">
                  {profile?.displayName && profile.displayName !== 'Personal Workspace'
                    ? profile.displayName
                    : accountProfile?.displayName || 'Personal Workspace'}
                </div>
                <div className="truncate text-[11px] text-stone-500 dark:text-[#9A9281]">
                  {accountProfile?.email || profile?.roleTitle || 'Google Account'}
                </div>
              </div>
            </button>

            {onSignOut && (
              <button
                type="button"
                onClick={() => {
                  onCloseMobile();
                  void onSignOut();
                }}
                title="Đăng xuất (Sign Out)"
                aria-label="Đăng xuất tài khoản Google"
                className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-900/10 bg-white/65 text-stone-700 transition-colors hover:border-rose-500/35 hover:bg-rose-500/10 hover:text-rose-700 cursor-pointer dark:border-amber-200/15 dark:bg-white/[0.04] dark:text-stone-300 dark:hover:text-rose-300"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition-all duration-200 cursor-pointer
            bg-white/60 text-stone-800 border border-stone-900/10 hover:bg-white/90
            dark:bg-white/[0.04] dark:text-[#EAE4D7] dark:border-amber-200/15 dark:hover:bg-white/[0.08]
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600/50"
        >
          <span className="flex items-center gap-2.5 whitespace-nowrap">
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-300" strokeWidth={1.8} />
            ) : (
              <Moon className="h-4 w-4 text-amber-800" strokeWidth={1.8} />
            )}
            <span>{theme === 'dark' ? 'Nền Sáng Cẩm Thạch' : 'Nền Tối Vàng Đen'}</span>
          </span>
          <span className="font-mono text-[11px] text-stone-500 dark:text-amber-300/80">
            {theme === 'dark' ? 'Dark' : 'Light'}
          </span>
        </button>
      </div>
    </div>
  );

  const widthClass = sidebarLayout === 'compact' ? 'lg:w-[224px]' : 'lg:w-[268px]';
  const borderClass =
    sidebarPosition === 'right'
      ? 'border-l border-stone-900/10 dark:border-amber-200/10'
      : 'border-r border-stone-900/10 dark:border-amber-200/10';

  return (
    <>
      {/* Desktop Persistent Glass Sidebar */}
      <aside
        className={`hidden lg:block ${widthClass} lg:shrink-0 ${borderClass} bg-white/45 backdrop-blur-xl dark:bg-[#11100D]/70`}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-stone-950/45 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-[280px] max-w-[85vw] flex-col border-r border-stone-900/10 bg-[#FAF8F3]/95 backdrop-blur-2xl dark:border-amber-200/15 dark:bg-[#12110E]/95">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}

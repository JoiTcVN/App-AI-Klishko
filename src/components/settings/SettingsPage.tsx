import {useEffect, useMemo, useState} from 'react';
import {
  AlertTriangle,
  AudioLines,
  Bell,
  Bot,
  CalendarRange,
  Check,
  CheckCircle2,
  Cpu,
  Database,
  Headphones,
  Info,
  Menu,
  Moon,
  Palette,
  RotateCcw,
  Search,
  Shield,
  ShieldCheck,
  Sun,
  User,
} from 'lucide-react';
import {StoredMediaRecord} from '../../data/plannerMediaDb';
import {resetSettingsByScope} from '../../data/workspaceStorage';
import {UserAccountProfile} from '../../services/firestoreWorkspace';
import {
  ApiManagerConfig,
  ApiManagerStatusResponse,
  AppSettings,
  BackupBundle,
  ChatConversation,
  Note,
  PlanItem,
  SettingsCategoryId,
  TaskItem,
  ThemeMode,
  VisionBoard,
} from '../../types/note';
import {AboutSettingsSection} from './AboutSettingsSection';
import {AccountSettingsSection} from './AccountSettingsSection';
import {AiApiSettingsSection} from './AiApiSettingsSection';
import {AppearanceSettingsSection} from './AppearanceSettingsSection';
import {ChatbotSettingsSection} from './ChatbotSettingsSection';
import {DataBackupSettingsSection} from './DataBackupSettingsSection';
import {MusicSettingsSection} from './MusicSettingsSection';
import {NotificationsSettingsSection} from './NotificationsSettingsSection';
import {PlannerSettingsSection} from './PlannerSettingsSection';
import {PrivacySecuritySettingsSection} from './PrivacySecuritySettingsSection';
import {ProfileSettingsSection} from './ProfileSettingsSection';
import {VoiceSettingsSection} from './VoiceSettingsSection';

interface SettingsPageProps {
  settings: AppSettings;
  onSaveSettings: (next: AppSettings) => {ok: boolean; error?: string};
  notes: Note[];
  tasks: TaskItem[];
  plans: PlanItem[];
  visionBoards: VisionBoard[];
  conversations: ChatConversation[];
  mediaMap: Record<string, StoredMediaRecord>;
  sessionStartedAt: string;
  onMediaSaved: (record: StoredMediaRecord) => void;
  onDeleteConversation: (id: string) => void;
  onClearAllConversations: () => void;
  onRestoreBackup: (bundle: BackupBundle, mode: 'merge' | 'replace') => void;
  onClearDataScope: (scope: 'trash' | 'tasks_planner') => void;
  onOpenFullApiManager: () => void;
  onLockNow: () => void;
  onAiStatusSync: (connected: boolean) => void;
  onOpenMobileMenu: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  initialCategory?: SettingsCategoryId;
  initialCategoryNonce?: number;
  accountProfile: UserAccountProfile;
  onSignOut: () => Promise<void>;
  onDeleteAccountData: () => Promise<void>;
}

const SETTINGS_CATEGORIES: Array<{
  id: SettingsCategoryId;
  label: string;
  icon: typeof User;
  keywords: string;
}> = [
  {
    id: 'account',
    label: 'Account & Google',
    icon: ShieldCheck,
    keywords: 'google tài khoản đăng nhập đăng xuất sign out uid cloud firestore ngày đăng ký xóa tài khoản',
  },
  {
    id: 'profile',
    label: 'Personal Profile',
    icon: User,
    keywords: 'hồ sơ tên người dùng ảnh đại diện avatar email tiểu sử bio',
  },
  {
    id: 'appearance',
    label: 'Appearance',
    icon: Palette,
    keywords: 'giao diện dark light system mode màu chủ đạo background glassmorphism font chữ sidebar xem trước',
  },
  {
    id: 'ai-api',
    label: 'AI & API Settings',
    icon: Cpu,
    keywords: 'gemini api key model chính dự phòng test connection 429 503 quota request giới hạn',
  },
  {
    id: 'chatbot',
    label: 'Chatbot Settings',
    icon: Bot,
    keywords: 'klishko assistant chatbot bật tắt ngôn ngữ phong cách lịch sử hội thoại quyền đọc ghi chú',
  },
  {
    id: 'voice',
    label: 'Voice Settings',
    icon: AudioLines,
    keywords: 'voice settings klishko raven tts gemini giọng nói tiếng việt miền nam tiếng nga algieba preview auto speak',
  },
  {
    id: 'planner',
    label: 'Planner Settings',
    icon: CalendarRange,
    keywords: 'lịch ngày tuần tháng bắt đầu thứ hai chủ nhật định dạng ngày ưu tiên deadline ảnh bìa kanban',
  },
  {
    id: 'music',
    label: 'Music Settings',
    icon: Headphones,
    keywords: 'nhạc nền audio âm lượng ambient repeat autoplay rest here weary traveler',
  },
  {
    id: 'notifications',
    label: 'Notifications',
    icon: Bell,
    keywords: 'thông báo nhắc nhở đến hạn quá hạn hoàn thành công việc trạng thái ai',
  },
  {
    id: 'backup',
    label: 'Data & Backup',
    icon: Database,
    keywords: 'dữ liệu sao lưu xuất nhập export import khôi phục json csv xóa thùng rác',
  },
  {
    id: 'privacy',
    label: 'Privacy & Security',
    icon: Shield,
    keywords: 'bảo mật quyền riêng tư khóa ứng dụng pin passcode phiên đăng nhập localstorage api key',
  },
  {
    id: 'about',
    label: 'About',
    icon: Info,
    keywords: 'giới thiệu phiên bản hướng dẫn phản hồi góp ý bản quyền',
  },
];

export function SettingsPage({
  settings,
  onSaveSettings,
  notes,
  tasks,
  plans,
  visionBoards,
  conversations,
  mediaMap,
  sessionStartedAt,
  onMediaSaved,
  onDeleteConversation,
  onClearAllConversations,
  onRestoreBackup,
  onClearDataScope,
  onOpenFullApiManager,
  onLockNow,
  onAiStatusSync,
  onOpenMobileMenu,
  theme,
  onToggleTheme,
  initialCategory = 'account',
  initialCategoryNonce = 0,
  accountProfile,
  onSignOut,
  onDeleteAccountData,
}: SettingsPageProps) {
  const [activeCategory, setActiveCategory] =
    useState<SettingsCategoryId>(initialCategory);
  const [searchQuery, setSearchQuery] = useState('');

  // Local draft for explicit Save Changes + Live Preview before applying
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [serverAiConfig, setServerAiConfig] = useState<ApiManagerConfig | null>(null);
  const [draftAiConfig, setDraftAiConfig] = useState<ApiManagerConfig | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [resetScope, setResetScope] = useState<'current' | 'all'>('current');

  useEffect(() => {
    setActiveCategory(initialCategory);
  }, [initialCategory, initialCategoryNonce]);

  // Keep draft synced when external settings update cleanly (e.g., backup restore)
  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SETTINGS_CATEGORIES;
    return SETTINGS_CATEGORIES.filter(
      (cat) =>
        cat.label.toLowerCase().includes(q) ||
        cat.keywords.toLowerCase().includes(q),
    );
  }, [searchQuery]);

  const isLocalDirty = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(settings),
    [draft, settings],
  );

  const isAiDirty = useMemo(() => {
    if (!draftAiConfig || !serverAiConfig) return false;
    return JSON.stringify(draftAiConfig) !== JSON.stringify(serverAiConfig);
  }, [draftAiConfig, serverAiConfig]);

  const hasUnsavedChanges = isLocalDirty || isAiDirty;

  const handleServerStatusLoaded = (status: ApiManagerStatusResponse) => {
    setServerAiConfig(status.config);
    onAiStatusSync(status.connected);
  };

  const handleSaveAll = async () => {
    setSaving(true);
    setSaveFeedback(null);

    try {
      // Validate email if entered
      const emailTrimmed = draft.profile.email.trim();
      if (emailTrimmed && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
        setSaveFeedback({
          ok: false,
          text: 'Email trong Personal Profile không đúng định dạng.',
        });
        setActiveCategory('profile');
        return;
      }

      if (!draft.profile.displayName.trim()) {
        setSaveFeedback({
          ok: false,
          text: 'Tên người dùng không được để trống.',
        });
        setActiveCategory('profile');
        return;
      }

      // 1. Save Server AI Config if modified
      if (draftAiConfig && isAiDirty) {
        const res = await fetch('/api/ai-manager/config', {
          method: 'PUT',
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify(draftAiConfig),
        });
        const data = await res.json();
        if (!res.ok) {
          setSaveFeedback({
            ok: false,
            text: data.error || 'Không thể lưu cấu hình AI & API.',
          });
          return;
        }
        setServerAiConfig(data.config);
        setDraftAiConfig(data.config);
      }

      // 2. Save Client AppSettings persistently
      const savedRes = onSaveSettings({
        ...draft,
        profile: {
          ...draft.profile,
          displayName: draft.profile.displayName.trim(),
          email: emailTrimmed,
        },
      });

      if (!savedRes.ok) {
        setSaveFeedback({
          ok: false,
          text: savedRes.error || 'Lỗi khi lưu cài đặt.',
        });
        return;
      }

      setSaveFeedback({
        ok: true,
        text: 'Đã lưu toàn bộ thay đổi cài đặt thành công.',
      });
    } catch {
      setSaveFeedback({
        ok: false,
        text: 'Không thể kết nối máy chủ khi lưu cấu hình AI.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmReset = () => {
    const nextSettings = resetSettingsByScope(
      draft,
      resetScope === 'all' ? 'all' : activeCategory,
    );
    setDraft(nextSettings);
    const result = onSaveSettings(nextSettings);

    if (
      (resetScope === 'all' || activeCategory === 'ai-api') &&
      serverAiConfig
    ) {
      const defaultAi: ApiManagerConfig = {
        primaryModel: 'gemini-4-hydrogen',
        fallbackModel: 'gemini-3.5-flash-lite',
        dailyWarningLimit: 100,
        max503Retries: 2,
        fallbackOn503: true,
        enforceDailyLimit: false,
      };
      setDraftAiConfig(defaultAi);
      void fetch('/api/ai-manager/config', {
        method: 'PUT',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(defaultAi),
      }).then(async (res) => {
        if (res.ok) {
          const d = await res.json();
          setServerAiConfig(d.config);
        }
      });
    }

    setShowResetDialog(false);
    setSaveFeedback(
      result.ok
        ? {
            ok: true,
            text:
              resetScope === 'all'
                ? 'Đã khôi phục toàn bộ tùy chọn Settings về mặc định (giữ nguyên toàn bộ Ghi chú, Công việc & Planner).'
                : `Đã khôi phục mục ${
                    SETTINGS_CATEGORIES.find((c) => c.id === activeCategory)?.label ??
                    ''
                  } về mặc định.`,
          }
        : {
            ok: false,
            text: result.error || 'Không thể lưu trạng thái sau khi khôi phục.',
          },
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-24">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Mở menu điều hướng"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-900/12 bg-white/75 text-stone-800 backdrop-blur-md lg:hidden dark:border-amber-200/15 dark:bg-[#161410]/70 dark:text-[#F6F2E9]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-stone-950 dark:text-[#FAF8F3]">
              Cài đặt hệ thống
            </h2>
            <p className="text-[13.5px] text-stone-600 dark:text-stone-400">
              Quản lý hồ sơ, giao diện, AI Gemini, Planner, âm nhạc, sao lưu và quyền riêng tư của Ngài.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setResetScope('current');
              setShowResetDialog(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-900/12 bg-white/75 px-3.5 py-2.5 text-[13px] font-medium text-stone-800 hover:bg-white cursor-pointer whitespace-nowrap dark:border-amber-200/15 dark:bg-[#161410]/75 dark:text-[#F6F2E9] dark:hover:bg-[#201C16]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset to Default</span>
          </button>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={saving}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap ${
              hasUnsavedChanges
                ? 'bg-gradient-to-r from-amber-500 via-amber-400 to-yellow-500 text-stone-950 shadow-[0_6px_22px_rgba(180,83,9,0.28)] hover:brightness-105'
                : 'bg-stone-950 text-[#FAF8F3] hover:bg-stone-800 dark:bg-amber-400 dark:text-stone-950 dark:hover:bg-amber-300'
            }`}
          >
            <Check className="h-4 w-4" />
            <span>
              {saving
                ? 'Đang lưu...'
                : hasUnsavedChanges
                  ? 'Save Changes *'
                  : 'Save Changes'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Đổi giao diện Sáng/Tối"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-900/12 bg-white/75 text-stone-800 backdrop-blur-md lg:hidden dark:border-amber-200/15 dark:bg-[#161410]/70 dark:text-amber-300"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {saveFeedback && (
        <div
          role="status"
          className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-[13.5px] backdrop-blur-md ${
            saveFeedback.ok
              ? 'border-amber-600/35 bg-amber-500/12 text-amber-950 dark:text-amber-200'
              : 'border-rose-600/30 bg-rose-500/12 text-rose-950 dark:text-rose-200'
          }`}
        >
          <div className="flex items-center gap-2 font-medium">
            {saveFeedback.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0" />
            )}
            <span>{saveFeedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setSaveFeedback(null)}
            className="text-[12px] opacity-75 hover:opacity-100 cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Scoped Reset Confirmation Dialog */}
      {showResetDialog && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="rounded-2xl border border-amber-500/40 bg-amber-50/92 p-4 backdrop-blur-md space-y-3 dark:border-amber-400/35 dark:bg-amber-950/45"
        >
          <div className="flex items-start gap-2.5 text-[13.5px] text-amber-950 dark:text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
            <div>
              <p className="font-semibold">
                Chọn phạm vi khôi phục cài đặt mặc định
              </p>
              <p className="mt-0.5 text-[12.5px] opacity-85">
                Thao tác này chỉ đặt lại cấu hình và giao diện Settings, hoàn toàn không xóa Ghi chú, Công việc hay Planner của bạn.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pl-6 text-[13px] text-amber-950 dark:text-amber-100">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="reset-scope"
                checked={resetScope === 'current'}
                onChange={() => setResetScope('current')}
              />
              <span>
                Chỉ nhóm đang mở (
                {SETTINGS_CATEGORIES.find((c) => c.id === activeCategory)?.label})
              </span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="reset-scope"
                checked={resetScope === 'all'}
                onChange={() => setResetScope('all')}
              />
              <span>Toàn bộ tùy chọn Settings</span>
            </label>
          </div>

          <div className="flex items-center gap-2 pl-6">
            <button
              type="button"
              onClick={handleConfirmReset}
              className="rounded-xl bg-stone-950 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#FAF8F3] hover:bg-stone-800 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
            >
              Xác nhận khôi phục
            </button>
            <button
              type="button"
              onClick={() => setShowResetDialog(false)}
              className="rounded-xl border border-stone-900/15 px-3.5 py-1.5 text-[12.5px] font-medium cursor-pointer dark:border-amber-200/20"
            >
              Hủy
            </button>
          </div>
        </div>
      )}

      {/* Split Settings Layout: Left Categories + Search | Right Active Panel */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[260px_1fr] items-start">
        {/* Settings Sidebar + Search */}
        <aside className="rounded-2xl border border-stone-900/12 bg-white/70 p-3 backdrop-blur-xl space-y-3 lg:sticky lg:top-6 dark:border-amber-200/15 dark:bg-[#161410]/70">
          <div className="flex items-center rounded-xl border border-stone-900/12 bg-white/85 px-3 py-2 focus-within:border-amber-600/50 focus-within:ring-2 focus-within:ring-amber-500/15 dark:border-amber-200/15 dark:bg-[#201C16]">
            <Search className="mr-2 h-4 w-4 shrink-0 text-stone-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm trong Settings..."
              aria-label="Tìm kiếm mục cài đặt"
              className="w-full bg-transparent text-[13px] text-stone-950 placeholder:text-stone-400 focus:outline-none dark:text-[#FAF8F3]"
            />
          </div>

          <nav
            aria-label="Danh mục cài đặt"
            className="flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-x-visible lg:pb-0"
          >
            {filteredCategories.length === 0 ? (
              <p className="px-3 py-4 text-[12.5px] text-stone-500 dark:text-stone-400">
                Không tìm thấy mục cài đặt phù hợp.
              </p>
            ) : (
              filteredCategories.map((cat) => {
                const Icon = cat.icon;
                const active = activeCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setActiveCategory(cat.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-[13px] font-medium transition-all cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-stone-950 text-[#FAF8F3] shadow-sm dark:bg-amber-400/15 dark:text-amber-200 dark:border dark:border-amber-300/30'
                        : 'text-stone-700 hover:bg-stone-900/[0.05] dark:text-stone-300 dark:hover:bg-amber-200/[0.07] border border-transparent'
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active
                          ? 'text-amber-300'
                          : 'text-stone-500 dark:text-stone-400'
                      }`}
                    />
                    <span>{cat.label}</span>
                  </button>
                );
              })
            )}
          </nav>
        </aside>

        {/* Settings Active Content Panel */}
        <section className="min-w-0 rounded-2xl border border-stone-900/12 bg-white/65 p-5 sm:p-6 backdrop-blur-xl shadow-[0_8px_32px_rgba(20,16,10,0.06)] dark:border-amber-200/15 dark:bg-[#161410]/65">
          {activeCategory === 'account' && (
            <AccountSettingsSection
              accountProfile={accountProfile}
              workspaceCounts={{
                notes: notes.length,
                tasks: tasks.length,
                plans: plans.length,
                visionBoards: visionBoards.length,
                conversations: conversations.length,
              }}
              onSignOut={onSignOut}
              onDeleteAccountData={onDeleteAccountData}
            />
          )}

          {activeCategory === 'profile' && (
            <ProfileSettingsSection
              profile={draft.profile}
              googlePhotoUrl={accountProfile.photoURL}
              mediaMap={mediaMap}
              onMediaSaved={onMediaSaved}
              onChange={(profile) => setDraft((prev) => ({...prev, profile}))}
            />
          )}

          {activeCategory === 'appearance' && (
            <AppearanceSettingsSection
              appearance={draft.appearance}
              onChange={(appearance) =>
                setDraft((prev) => ({...prev, appearance}))
              }
            />
          )}

          {activeCategory === 'ai-api' && (
            <AiApiSettingsSection
              draftConfig={draftAiConfig}
              onDraftConfigChange={setDraftAiConfig}
              onServerStatusLoaded={handleServerStatusLoaded}
              onOpenFullApiManager={onOpenFullApiManager}
            />
          )}

          {activeCategory === 'chatbot' && (
            <ChatbotSettingsSection
              chatbot={draft.chatbot}
              privacyAllowsAiNotes={draft.privacy.shareNotesWithAi}
              conversations={conversations}
              onChange={(chatbot) => setDraft((prev) => ({...prev, chatbot}))}
              onDeleteConversation={onDeleteConversation}
              onClearAllConversations={onClearAllConversations}
            />
          )}

          {activeCategory === 'voice' && <VoiceSettingsSection />}

          {activeCategory === 'planner' && (
            <PlannerSettingsSection
              planner={draft.planner}
              onChange={(planner) => setDraft((prev) => ({...prev, planner}))}
            />
          )}

          {activeCategory === 'music' && (
            <MusicSettingsSection
              music={draft.music}
              onChange={(music) => setDraft((prev) => ({...prev, music}))}
            />
          )}

          {activeCategory === 'notifications' && (
            <NotificationsSettingsSection
              notifications={draft.notifications}
              deadlineReminderDays={draft.planner.deadlineReminderDays}
              tasks={tasks}
              onChange={(notifications) =>
                setDraft((prev) => ({...prev, notifications}))
              }
            />
          )}

          {activeCategory === 'backup' && (
            <DataBackupSettingsSection
              notes={notes}
              tasks={tasks}
              plans={plans}
              visionBoards={visionBoards}
              settings={draft}
              onRestoreBackup={onRestoreBackup}
              onClearDataScope={onClearDataScope}
            />
          )}

          {activeCategory === 'privacy' && (
            <PrivacySecuritySettingsSection
              privacy={draft.privacy}
              sessionStartedAt={sessionStartedAt}
              accountEmail={accountProfile.email}
              onChange={(privacy) => setDraft((prev) => ({...prev, privacy}))}
              onLockNow={onLockNow}
            />
          )}

          {activeCategory === 'about' && <AboutSettingsSection />}
        </section>
      </div>
    </div>
  );
}

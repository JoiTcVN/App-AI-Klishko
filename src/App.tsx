import {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Lock,
  Pause,
  Play,
  Plus,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import {AiApiManager} from './components/AiApiManager';
import {AiWorkAssistant} from './components/AiWorkAssistant';
import {BackgroundMusicPlayer} from './components/BackgroundMusicPlayer';
import {RavenChessApp} from './chess/RavenChessApp';
import {HellenicBackground} from './components/HellenicBackground';
import {GreekMeanderDivider} from './components/GreekOrnament';
import {LoginPage} from './components/LoginPage';
import {NoteCard} from './components/NoteCard';
import {NoteEditorModal} from './components/NoteEditorModal';
import {NotebookLmWorkspace} from './components/NotebookLmWorkspace';
import {SearchToolbar} from './components/SearchToolbar';
import {SettingsPage} from './components/settings/SettingsPage';
import {Sidebar} from './components/Sidebar';
import {TaskManager} from './components/TaskManager';
import {VisualPlanner} from './components/VisualPlanner';
import {useAuth} from './contexts/AuthContext';
import {useSpeechSynthesis} from './hooks/useSpeechSynthesis';
import {loadAllMediaRecords, StoredMediaRecord} from './data/plannerMediaDb';
import {THEME_STORAGE_KEY} from './data/seedNotes';
import {
  COVER_PRESETS,
  DEFAULT_APP_SETTINGS,
  DEFAULT_MUSIC_PREFS,
} from './data/workspaceStorage';
import {
  appendUserAiNotebookMessage,
  appendUserSyncHistory,
  clearAllUserConversations,
  createUserAiNotebookConversation,
  deleteAllUserFirestoreData,
  deleteUserAiNotebookConversation,
  deleteUserConversation,
  deleteUserNote,
  deleteUserPlan,
  deleteUserTasks,
  deleteUserVisionBoard,
  ensureUserAccountInitialized,
  sanitizeDocId,
  saveUserMusicPrefsToFirestore,
  saveUserSettingsToFirestore,
  setDefaultUserNotebook,
  subscribeUserAiNotebookConversations,
  subscribeUserAiNotebookMessages,
  subscribeUserConversations,
  subscribeUserNotebookSources,
  subscribeUserNotebooks,
  subscribeUserNotes,
  subscribeUserPlans,
  subscribeUserSyncHistory,
  subscribeUserTasks,
  subscribeUserVisionBoards,
  upsertUserConversation,
  upsertUserNote,
  upsertUserNotebook,
  upsertUserNotebookSource,
  upsertUserPlan,
  upsertUserTask,
  upsertUserVisionBoard,
  UserAccountProfile,
} from './services/firestoreWorkspace';
import {getNotebookAuthStatus, pushNoteToNotebook} from './services/notebookClient';
import {
  AccentColorId,
  AppSection,
  AppSettings,
  BackupBundle,
  ChatConversation,
  ChatMessage,
  FontFamilyOption,
  FontSizeScale,
  MusicPreferences,
  NavFilter,
  Note,
  NoteFolder,
  NotebookAiConversation,
  NotebookAiMessage,
  NotebookRecord,
  NotebookSourceRecord,
  NotebookSyncHistoryRecord,
  PendingBulkConfirmation,
  PlanItem,
  SettingsCategoryId,
  SortOption,
  TaskItem,
  TaskPriority,
  TaskStatus,
  ThemeMode,
  ViewMode,
  VisionBoard,
} from './types/note';
import {hashPasscode} from './utils/dateFormatting';

const FILTER_TITLES: Record<NavFilter, {title: string; subtitle: string}> = {
  all: {
    title: 'Tất cả ghi chú',
    subtitle: 'Kho lưu trữ suy ngẫm, ý tưởng và ghi chép cá nhân.',
  },
  pinned: {
    title: 'Ghi chú đã ghim',
    subtitle: 'Những trang viết quan trọng được ưu tiên hiển thị.',
  },
  philosophy: {
    title: 'Triết học & Suy ngẫm',
    subtitle: 'Chiêm nghiệm, nguyên lý sống và góc nhìn tĩnh tại.',
  },
  journal: {
    title: 'Nhật ký cá nhân',
    subtitle: 'Nhịp sống thường nhật và những khoảnh khắc đáng nhớ.',
  },
  reading: {
    title: 'Đọc sách & Trích dẫn',
    subtitle: 'Tinh hoa chắt lọc từ sách và các cuộc đối thoại.',
  },
  ideas: {
    title: 'Ý tưởng sáng tạo',
    subtitle: 'Phác thảo, dự án mới và những tia sáng cảm hứng.',
  },
  archive: {
    title: 'Lưu trữ',
    subtitle: 'Các ghi chú đã hoàn tất được cất giữ gọn gàng.',
  },
  trash: {
    title: 'Thùng rác',
    subtitle: 'Ghi chú đã xóa có thể khôi phục hoặc xóa vĩnh viễn.',
  },
};

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (saved === 'dark' || saved === 'light') return saved;
  return 'light';
}

function parseChessRoomFromPath(): string | null {
  if (typeof window === 'undefined') return null;
  const match = window.location.pathname.match(/^\/chess\/room\/([A-Za-z0-9_-]{6,32})/);
  return match ? match[1] : null;
}

const FONT_STACK_MAP: Record<FontFamilyOption, string> = {
  jakarta: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
  manrope: '"Manrope", -apple-system, BlinkMacSystemFont, sans-serif',
  cormorant: '"Cormorant Garamond", Georgia, serif',
  system: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
};

const FONT_SIZE_PX_MAP: Record<FontSizeScale, string> = {
  sm: '14px',
  md: '16px',
  lg: '17px',
};

const ACCENT_HEX_MAP: Record<AccentColorId, {from: string; to: string}> = {
  sapphire: {from: '#b48a28', to: '#d4af37'},
  violet: {from: '#85651d', to: '#eab308'},
  cyan: {from: '#ca8a04', to: '#facc15'},
  gold: {from: '#b48a28', to: '#eab308'},
  emerald: {from: '#785c1e', to: '#d4af37'},
};

export default function App() {
  const {
    user,
    authReady,
    signingIn,
    authError,
    signInWithGoogle,
    signOutUser,
    clearAuthError,
    setSessionExpiredError,
  } = useAuth();

  const [appSettings, setAppSettings] = useState<AppSettings>(() => ({
    ...DEFAULT_APP_SETTINGS,
    appearance: {
      ...DEFAULT_APP_SETTINGS.appearance,
      themeMode: getInitialTheme(),
    },
  }));
  const [accountProfile, setAccountProfile] = useState<UserAccountProfile | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [firestoreError, setFirestoreError] = useState<Error | null>(null);
  const [settingsInitialCategory, setSettingsInitialCategory] =
    useState<SettingsCategoryId>('account');
  const [settingsCategoryNonce, setSettingsCategoryNonce] = useState(0);
  const [sessionStartedAt, setSessionStartedAt] = useState<string>(() =>
    new Date().toISOString(),
  );

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );

  const resolvedTheme: ThemeMode =
    appSettings.appearance.themeMode === 'system'
      ? systemPrefersDark
        ? 'dark'
        : 'light'
      : appSettings.appearance.themeMode;

  const [notes, setNotes] = useState<Note[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const noteTts = useSpeechSynthesis();
  const [conversations, setConversations] = useState<ChatConversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [musicPrefs, setMusicPrefs] = useState<MusicPreferences>(DEFAULT_MUSIC_PREFS);
  const [plans, setPlans] = useState<PlanItem[]>([]);
  const [visionBoards, setVisionBoards] = useState<VisionBoard[]>([]);
  const [notebooks, setNotebooks] = useState<NotebookRecord[]>([]);
  const [notebookSources, setNotebookSources] = useState<NotebookSourceRecord[]>([]);
  const [syncHistory, setSyncHistory] = useState<NotebookSyncHistoryRecord[]>([]);
  const [aiNotebookConversations, setAiNotebookConversations] = useState<
    NotebookAiConversation[]
  >([]);
  const [activeAiNotebookConvId, setActiveAiNotebookConvId] = useState<string | null>(null);
  const [activeAiNotebookMessages, setActiveAiNotebookMessages] = useState<
    NotebookAiMessage[]
  >([]);
  const [mediaMap, setMediaMap] = useState<Record<string, StoredMediaRecord>>({});
  const [requestedPlanId, setRequestedPlanId] = useState<string | null>(null);
  const [pendingConvertNoteId, setPendingConvertNoteId] = useState<string | null>(null);
  const [pendingQuickPrompt, setPendingQuickPrompt] = useState<string | null>(null);

  const knownNoteIdsRef = useRef<Set<string>>(new Set());
  const knownTaskIdsRef = useRef<Set<string>>(new Set());
  const knownPlanIdsRef = useRef<Set<string>>(new Set());
  const knownBoardIdsRef = useRef<Set<string>>(new Set());
  const knownConvIdsRef = useRef<Set<string>>(new Set());
  const knownNotebookIdsRef = useRef<Set<string>>(new Set());
  const knownNotebookSourceIdsRef = useRef<Set<string>>(new Set());
  const autoSyncTimersRef = useRef<Map<string, number>>(new Map());
  const notebooksRef = useRef<NotebookRecord[]>([]);
  const notebookSourcesRef = useRef<NotebookSourceRecord[]>([]);

  notebooksRef.current = notebooks;
  notebookSourcesRef.current = notebookSources;

  const [pendingChessRoomId, setPendingChessRoomId] = useState<string | null>(() =>
    parseChessRoomFromPath(),
  );
  const [activeSection, setActiveSection] = useState<AppSection>(() =>
    parseChessRoomFromPath() ? 'chess' : 'notes',
  );

  useEffect(() => {
    const onPopState = () => {
      const room = parseChessRoomFromPath();
      if (room) {
        setPendingChessRoomId(room);
        setActiveSection('chess');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const [activeFilter, setActiveFilter] = useState<NavFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<SortOption>('updated');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [apiConnected, setApiConnected] = useState<boolean | undefined>(undefined);

  // App Lock & Inactivity Lock State
  const [isAppLocked, setIsAppLocked] = useState<boolean>(false);
  const [lockPinInput, setLockPinInput] = useState('');
  const [lockError, setLockError] = useState<string | null>(null);

  // Toast Notification & Dismissible Reminder Banner
  const [toastNotification, setToastNotification] = useState<{
    title: string;
    body: string;
    tone: 'success' | 'error' | 'info';
  } | null>(null);
  const [dismissedReminderKey, setDismissedReminderKey] = useState<string>('');

  // Per-UID Cloud Firestore Workspace Initialization & Real-Time Listeners
  useEffect(() => {
    const uid = user?.uid;

    // Immediately clear previous account's in-memory workspace state when signed out or switching UID
    setNotes([]);
    setTasks([]);
    setPlans([]);
    setVisionBoards([]);
    setConversations([]);
    setNotebooks([]);
    setNotebookSources([]);
    setSyncHistory([]);
    setAiNotebookConversations([]);
    setActiveAiNotebookConvId(null);
    setActiveAiNotebookMessages([]);
    setActiveConversationId(null);
    setEditingNoteId(null);
    setRequestedPlanId(null);
    setPendingConvertNoteId(null);
    setPendingQuickPrompt(null);
    setAccountProfile(null);
    setFirestoreError(null);
    setIsAppLocked(false);
    knownNoteIdsRef.current = new Set();
    knownTaskIdsRef.current = new Set();
    knownPlanIdsRef.current = new Set();
    knownBoardIdsRef.current = new Set();
    knownConvIdsRef.current = new Set();
    knownNotebookIdsRef.current = new Set();
    knownNotebookSourceIdsRef.current = new Set();
    autoSyncTimersRef.current.forEach((timerId) => window.clearTimeout(timerId));
    autoSyncTimersRef.current.clear();

    if (!authReady || !user || !uid) {
      setWorkspaceLoading(false);
      setAppSettings({
        ...DEFAULT_APP_SETTINGS,
        appearance: {
          ...DEFAULT_APP_SETTINGS.appearance,
          themeMode: getInitialTheme(),
        },
      });
      setMusicPrefs(DEFAULT_MUSIC_PREFS);
      return;
    }

    let cancelled = false;
    const unsubscribers: Array<() => void> = [];
    setWorkspaceLoading(true);
    setSessionStartedAt(new Date().toISOString());

    const handleAsyncFirestoreError = (err: Error) => {
      if (cancelled) return;
      if (
        err.message.includes('user-token-expired') ||
        err.message.includes('UNAUTHENTICATED')
      ) {
        setSessionExpiredError();
        void signOutUser();
        return;
      }
      setFirestoreError(err);
    };

    ensureUserAccountInitialized(user, getInitialTheme())
      .then((initResult) => {
        if (cancelled) return;

        initResult.seededIds.notes.forEach((id) => knownNoteIdsRef.current.add(id));
        initResult.seededIds.tasks.forEach((id) => knownTaskIdsRef.current.add(id));
        initResult.seededIds.plans.forEach((id) => knownPlanIdsRef.current.add(id));
        initResult.seededIds.visionBoards.forEach((id) =>
          knownBoardIdsRef.current.add(id),
        );
        initResult.seededIds.conversations.forEach((id) =>
          knownConvIdsRef.current.add(id),
        );

        setAccountProfile(initResult.accountProfile);
        setAppSettings(initResult.settings);
        setMusicPrefs(initResult.musicPrefs);
        setIsAppLocked(
          Boolean(
            initResult.settings.privacy.appLockEnabled &&
              initResult.settings.privacy.appLockHash,
          ),
        );

        unsubscribers.push(
          subscribeUserNotes(
            uid,
            (items, ids) => {
              if (cancelled) return;
              knownNoteIdsRef.current = ids;
              setNotes(
                items.sort(
                  (a, b) =>
                    new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
                ),
              );
            },
            handleAsyncFirestoreError,
          ),
        );

        unsubscribers.push(
          subscribeUserTasks(
            uid,
            (items, ids) => {
              if (cancelled) return;
              knownTaskIdsRef.current = ids;
              setTasks(
                items.sort(
                  (a, b) =>
                    new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
                ),
              );
            },
            handleAsyncFirestoreError,
          ),
        );

        unsubscribers.push(
          subscribeUserPlans(
            uid,
            (items, ids) => {
              if (cancelled) return;
              knownPlanIdsRef.current = ids;
              setPlans(
                items.sort(
                  (a, b) =>
                    new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
                ),
              );
            },
            handleAsyncFirestoreError,
          ),
        );

        unsubscribers.push(
          subscribeUserVisionBoards(
            uid,
            (items, ids) => {
              if (cancelled) return;
              knownBoardIdsRef.current = ids;
              setVisionBoards(
                items.sort(
                  (a, b) =>
                    new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
                ),
              );
            },
            handleAsyncFirestoreError,
          ),
        );

        unsubscribers.push(
          subscribeUserConversations(
            uid,
            (items, ids) => {
              if (cancelled) return;
              knownConvIdsRef.current = ids;
              const sorted = items.sort(
                (a, b) =>
                  new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
              );
              setConversations(sorted);
              setActiveConversationId((prev) =>
                prev && sorted.some((c) => c.id === prev)
                  ? prev
                  : sorted[0]?.id ?? null,
              );
            },
            handleAsyncFirestoreError,
          ),
        );

        unsubscribers.push(
          subscribeUserNotebooks(
            uid,
            (items, ids) => {
              if (cancelled) return;
              knownNotebookIdsRef.current = ids;
              setNotebooks(
                items.sort(
                  (a, b) =>
                    Number(b.isDefault) - Number(a.isDefault) ||
                    new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
                ),
              );
            },
            handleAsyncFirestoreError,
          ),
        );

        unsubscribers.push(
          subscribeUserNotebookSources(
            uid,
            (items, ids) => {
              if (cancelled) return;
              knownNotebookSourceIdsRef.current = ids;
              setNotebookSources(items);
            },
            handleAsyncFirestoreError,
          ),
        );

        unsubscribers.push(
          subscribeUserSyncHistory(
            uid,
            (items) => {
              if (cancelled) return;
              setSyncHistory(
                items.sort(
                  (a, b) =>
                    new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
                ),
              );
            },
            handleAsyncFirestoreError,
          ),
        );

        unsubscribers.push(
          subscribeUserAiNotebookConversations(
            uid,
            (items) => {
              if (cancelled) return;
              const sorted = items.sort(
                (a, b) =>
                  new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
              );
              setAiNotebookConversations(sorted);
              setActiveAiNotebookConvId((prev) =>
                prev && sorted.some((c) => c.id === prev) ? prev : sorted[0]?.id ?? null,
              );
            },
            handleAsyncFirestoreError,
          ),
        );

        setWorkspaceLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setWorkspaceLoading(false);
        setFirestoreError(err instanceof Error ? err : new Error(String(err)));
      });

    return () => {
      cancelled = true;
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [authReady, user, setSessionExpiredError, signOutUser]);

  useEffect(() => {
    const uid = user?.uid;
    if (!uid || !activeAiNotebookConvId) {
      setActiveAiNotebookMessages([]);
      return;
    }
    return subscribeUserAiNotebookMessages(
      uid,
      activeAiNotebookConvId,
      (messages) => {
        setActiveAiNotebookMessages(messages);
      },
      () => {
        // Ignore transient listener error on deleted conversation
      },
    );
  }, [user?.uid, activeAiNotebookConvId]);

  useEffect(() => {
    loadAllMediaRecords()
      .then((recordsMap) => {
        setMediaMap(recordsMap);
      })
      .catch(() => {
        // Ignore IndexedDB hydration failure quietly
      });
  }, []);

  // Listen for OS color-scheme changes when themeMode === 'system'
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mql = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  // Apply resolved dark/light class + CSS typography/glass/accent tokens
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', resolvedTheme === 'dark');
    window.localStorage.setItem(THEME_STORAGE_KEY, resolvedTheme);

    root.style.setProperty(
      '--app-font-sans',
      FONT_STACK_MAP[appSettings.appearance.fontFamily],
    );
    root.style.setProperty(
      '--app-root-font-size',
      FONT_SIZE_PX_MAP[appSettings.appearance.fontSizeScale],
    );
    root.style.setProperty(
      '--app-glass-alpha',
      String(appSettings.appearance.glassOpacity / 100),
    );
    const accent = ACCENT_HEX_MAP[appSettings.appearance.accentColor];
    root.style.setProperty('--app-accent-from', accent.from);
    root.style.setProperty('--app-accent-to', accent.to);
  }, [resolvedTheme, appSettings.appearance]);

  // Auto-dismiss transient toast notifications
  useEffect(() => {
    if (!toastNotification) return;
    const timer = window.setTimeout(() => setToastNotification(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toastNotification]);

  // Inactivity Auto-Lock listener
  useEffect(() => {
    const minutes = appSettings.privacy.autoLockMinutes;
    if (
      !appSettings.privacy.appLockEnabled ||
      !appSettings.privacy.appLockHash ||
      minutes <= 0 ||
      isAppLocked
    ) {
      return;
    }

    let timeoutId: number | undefined;
    const resetTimer = () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        setIsAppLocked(true);
        setLockPinInput('');
        setLockError(null);
      }, minutes * 60 * 1000);
    };

    resetTimer();
    const events: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'scroll',
    ];
    events.forEach((evt) => window.addEventListener(evt, resetTimer, {passive: true}));

    return () => {
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [
    appSettings.privacy.appLockEnabled,
    appSettings.privacy.appLockHash,
    appSettings.privacy.autoLockMinutes,
    isAppLocked,
  ]);

  useEffect(() => {
    fetch('/api/ai-manager/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && typeof data.connected === 'boolean') {
          setApiConnected(data.connected);
        }
      })
      .catch(() => {
        // Ignore initial status check failure quietly
      });
  }, []);

  const counts = useMemo<Record<NavFilter, number>>(() => {
    const activeNotes = notes.filter((n) => !n.archived && !n.trashed);
    return {
      all: activeNotes.length,
      pinned: activeNotes.filter((n) => n.pinned).length,
      philosophy: activeNotes.filter((n) => n.folder === 'philosophy').length,
      journal: activeNotes.filter((n) => n.folder === 'journal').length,
      reading: activeNotes.filter((n) => n.folder === 'reading').length,
      ideas: activeNotes.filter((n) => n.folder === 'ideas').length,
      archive: notes.filter((n) => n.archived && !n.trashed).length,
      trash: notes.filter((n) => n.trashed).length,
    };
  }, [notes]);

  const availableTags = useMemo(() => {
    const tagSet = new Set<string>();
    notes.forEach((note) => {
      if (activeFilter === 'trash' && !note.trashed) return;
      if (activeFilter === 'archive' && (!note.archived || note.trashed)) return;
      if (
        activeFilter !== 'trash' &&
        activeFilter !== 'archive' &&
        (note.archived || note.trashed)
      ) {
        return;
      }
      note.tags.forEach((t) => tagSet.add(t));
    });
    return Array.from(tagSet).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [notes, activeFilter]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = notes.filter((note) => {
      if (activeFilter === 'trash') {
        if (!note.trashed) return false;
      } else if (activeFilter === 'archive') {
        if (!note.archived || note.trashed) return false;
      } else {
        if (note.archived || note.trashed) return false;
        if (activeFilter === 'pinned' && !note.pinned) return false;
        if (
          activeFilter !== 'all' &&
          activeFilter !== 'pinned' &&
          note.folder !== activeFilter
        ) {
          return false;
        }
      }

      if (selectedTag && !note.tags.includes(selectedTag)) {
        return false;
      }

      if (q) {
        const matchesTitle = note.title.toLowerCase().includes(q);
        const matchesContent = note.content.toLowerCase().includes(q);
        const matchesTags = note.tags.some((t) => t.toLowerCase().includes(q));
        if (!matchesTitle && !matchesContent && !matchesTags) return false;
      }

      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'title') {
        return (a.title || '').localeCompare(b.title || '', 'vi');
      }
      if (sortBy === 'created') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [notes, activeFilter, searchQuery, selectedTag, sortBy]);

  const pinnedNotes = useMemo(
    () =>
      activeFilter === 'all'
        ? filteredNotes.filter((n) => n.pinned)
        : [],
    [filteredNotes, activeFilter],
  );

  const regularNotes = useMemo(
    () =>
      activeFilter === 'all'
        ? filteredNotes.filter((n) => !n.pinned)
        : filteredNotes,
    [filteredNotes, activeFilter],
  );

  const editingNote = useMemo(
    () => notes.find((n) => n.id === editingNoteId) ?? null,
    [notes, editingNoteId],
  );

  const handleCreateNote = () => {
    if (!user) return;
    const defaultFolder: NoteFolder =
      activeFilter === 'philosophy' ||
      activeFilter === 'journal' ||
      activeFilter === 'reading' ||
      activeFilter === 'ideas'
        ? activeFilter
        : 'philosophy';

    const now = new Date().toISOString();
    const newNote: Note = {
      id: `note-${Date.now()}`,
      title: '',
      content: '',
      folder: defaultFolder,
      tags: [],
      pinned: activeFilter === 'pinned',
      archived: false,
      trashed: false,
      createdAt: now,
      updatedAt: now,
    };

    setNotes((prev) => [newNote, ...prev]);
    void upsertUserNote(user.uid, newNote, knownNoteIdsRef.current);
    if (activeFilter === 'archive' || activeFilter === 'trash') {
      setActiveFilter('all');
    }
    setEditingNoteId(newNote.id);
  };

  const scheduleAutoSyncForNote = (note: Note) => {
    const currentUid = user?.uid;
    if (!currentUid || note.trashed || note.archived) return;
    if (!note.title.trim() && !note.content.trim()) return;

    const targetNotebook =
      notebooksRef.current.find((nb) => nb.isDefault && nb.autoSync) ??
      notebooksRef.current.find((nb) => nb.autoSync);
    if (!targetNotebook) return;

    const existingTimer = autoSyncTimersRef.current.get(note.id);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
    }

    const timerId = window.setTimeout(() => {
      autoSyncTimersRef.current.delete(note.id);
      void (async () => {
        try {
          const authStatus = await getNotebookAuthStatus();
          if (!authStatus.connected) return;

          const existingMap = notebookSourcesRef.current.find(
            (s) =>
              s.notebookId === targetNotebook.notebookId && s.noteId === note.id,
          );
          const res = await pushNoteToNotebook({
            notebookId: targetNotebook.notebookId,
            note: {
              id: note.id,
              title: note.title,
              content: note.content,
              folder: note.folder,
              tags: note.tags,
              updatedAt: note.updatedAt,
            },
            previousContentHash: existingMap?.contentHash,
            isVersionedEdit: Boolean(existingMap),
          });

          if (!res.skippedUnchanged) {
            await upsertUserNotebookSource(
              currentUid,
              {
                id: existingMap?.id || `${targetNotebook.notebookId}_${note.id}`,
                notebookId: targetNotebook.notebookId,
                sourceId: res.source.sourceId,
                noteId: note.id,
                displayName: res.source.displayName,
                state: res.source.state,
                contentHash: res.contentHash,
                originalUrl: res.source.originalUrl ?? undefined,
                errorMessage: res.source.errorMessage ?? undefined,
                remoteMissing: false,
                remoteCreateTime: res.source.createTime ?? undefined,
                lastSyncedAt: new Date().toISOString(),
              },
              knownNotebookSourceIdsRef.current,
            );
            await appendUserSyncHistory(currentUid, {
              id: res.historyEntry.id,
              notebookId: targetNotebook.notebookId,
              noteId: note.id,
              sourceId: res.source.sourceId,
              direction: 'app_to_notebook',
              action: 'auto_sync_note',
              status: res.historyEntry.status,
              message: res.historyEntry.message,
              retryable: res.historyEntry.retryable,
            });
          }
        } catch (err) {
          await appendUserSyncHistory(currentUid, {
            id: `sync-auto-err-${Date.now()}`,
            notebookId: targetNotebook.notebookId,
            noteId: note.id,
            direction: 'app_to_notebook',
            action: 'auto_sync_note',
            status: 'failed',
            message:
              err instanceof Error ? err.message : 'Auto-sync ghi chú thất bại.',
            retryable: true,
          }).catch(() => undefined);
        }
      })();
    }, 1500);

    autoSyncTimersRef.current.set(note.id, timerId);
  };

  const handleSaveNote = (updated: Note) => {
    setNotes((prev) =>
      prev.map((n) => (n.id === updated.id ? updated : n)),
    );
    if (user) {
      void upsertUserNote(user.uid, updated, knownNoteIdsRef.current);
      scheduleAutoSyncForNote(updated);
    }
  };

  const handleTogglePin = (id: string) => {
    const current = notes.find((n) => n.id === id);
    if (!current) return;
    const updated: Note = {
      ...current,
      pinned: !current.pinned,
      updatedAt: new Date().toISOString(),
    };
    setNotes((prev) => prev.map((n) => (n.id === id ? updated : n)));
    if (user) {
      void upsertUserNote(user.uid, updated, knownNoteIdsRef.current);
    }
  };

  const handleToggleArchive = (id: string) => {
    const current = notes.find((n) => n.id === id);
    if (!current) return;
    const updated: Note = {
      ...current,
      archived: !current.archived,
      pinned: false,
      updatedAt: new Date().toISOString(),
    };
    setNotes((prev) => prev.map((n) => (n.id === id ? updated : n)));
    if (user) {
      void upsertUserNote(user.uid, updated, knownNoteIdsRef.current);
    }
  };

  const handleMoveToTrash = (id: string) => {
    const current = notes.find((n) => n.id === id);
    if (!current) return;
    const updated: Note = {
      ...current,
      trashed: true,
      pinned: false,
      updatedAt: new Date().toISOString(),
    };
    setNotes((prev) => prev.map((n) => (n.id === id ? updated : n)));
    if (user) {
      void upsertUserNote(user.uid, updated, knownNoteIdsRef.current);
    }
  };

  const handleRestoreFromTrash = (id: string) => {
    const current = notes.find((n) => n.id === id);
    if (!current) return;
    const updated: Note = {
      ...current,
      trashed: false,
      updatedAt: new Date().toISOString(),
    };
    setNotes((prev) => prev.map((n) => (n.id === id ? updated : n)));
    if (user) {
      void upsertUserNote(user.uid, updated, knownNoteIdsRef.current);
    }
  };

  const handleDeleteForever = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (user) {
      void deleteUserNote(user.uid, id, knownNoteIdsRef.current);
    }
  };

  // Task Manager Handlers
  const handleCreateTask = (
    input: Omit<TaskItem, 'id' | 'createdAt' | 'updatedAt'>,
  ) => {
    const now = new Date().toISOString();
    const next: TaskItem = {
      ...input,
      id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: now,
      updatedAt: now,
    };
    setTasks((prev) => [next, ...prev]);
    if (user) {
      void upsertUserTask(user.uid, next, knownTaskIdsRef.current);
    }
  };

  const handleUpdateTask = (updated: TaskItem) => {
    const previous = tasks.find((t) => t.id === updated.id);
    setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
    if (user) {
      void upsertUserTask(user.uid, updated, knownTaskIdsRef.current);
    }
    if (
      appSettings.notifications.taskCompleted &&
      previous?.status !== 'completed' &&
      updated.status === 'completed'
    ) {
      setToastNotification({
        title: 'Hoàn thành công việc',
        body: updated.title,
        tone: 'success',
      });
    }
  };

  const handleDeleteTasks = (ids: string[]) => {
    const idSet = new Set(ids);
    setTasks((prev) => prev.filter((t) => !idSet.has(t.id)));
    if (user) {
      void deleteUserTasks(user.uid, ids, knownTaskIdsRef.current);
    }
  };

  const handleBulkUpdateTaskStatus = (ids: string[], status: TaskStatus) => {
    const idSet = new Set(ids);
    const now = new Date().toISOString();
    const updatedItems: TaskItem[] = [];
    setTasks((prev) =>
      prev.map((t) => {
        if (!idSet.has(t.id)) return t;
        const next = {...t, status, updatedAt: now};
        updatedItems.push(next);
        return next;
      }),
    );
    if (user) {
      updatedItems.forEach((t) => {
        void upsertUserTask(user.uid, t, knownTaskIdsRef.current);
      });
    }
    if (appSettings.notifications.taskCompleted && status === 'completed') {
      setToastNotification({
        title: 'Hoàn thành hàng loạt',
        body: `Đã hoàn thành ${ids.length} công việc.`,
        tone: 'success',
      });
    }
  };

  const handleCreateTasksFromAi = (
    items: Array<{
      title: string;
      description: string;
      dueDate: string;
      priority: TaskPriority;
      status: TaskStatus;
    }>,
  ) => {
    const now = new Date().toISOString();
    const created: TaskItem[] = items.map((item, idx) => ({
      ...item,
      id: `task-ai-${Date.now()}-${idx}`,
      createdAt: now,
      updatedAt: now,
    }));
    setTasks((prev) => [...created, ...prev]);
    if (user) {
      created.forEach((t) => {
        void upsertUserTask(user.uid, t, knownTaskIdsRef.current);
      });
    }
  };

  const handleUpdateTasksFromAi = (
    items: Array<{
      id?: string;
      title: string;
      description: string;
      dueDate: string;
      priority: TaskPriority;
      status: TaskStatus;
    }>,
  ) => {
    const now = new Date().toISOString();
    const updatedMap = new Map<string, TaskItem>();
    for (const existing of tasks) {
      const match = items.find(
        (item) =>
          (item.id && item.id === existing.id) ||
          existing.title.trim().toLowerCase() === item.title.trim().toLowerCase(),
      );
      if (!match) continue;
      updatedMap.set(existing.id, {
        ...existing,
        title: match.title || existing.title,
        description: match.description || existing.description,
        dueDate: match.dueDate || existing.dueDate,
        priority: match.priority || existing.priority,
        status: match.status || existing.status,
        updatedAt: now,
      });
    }
    if (updatedMap.size === 0) return;
    setTasks((prev) => prev.map((existing) => updatedMap.get(existing.id) ?? existing));
    if (user) {
      updatedMap.forEach((t) => {
        void upsertUserTask(user.uid, t, knownTaskIdsRef.current);
      });
    }
  };

  const handleCreateNoteFromAi = (payload: {
    title: string;
    content: string;
    folder: NoteFolder;
    tags: string[];
  }): string => {
    const now = new Date().toISOString();
    const noteId = `note-ai-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const newNote: Note = {
      id: noteId,
      title: payload.title,
      content: payload.content,
      folder: payload.folder,
      tags: payload.tags,
      pinned: false,
      archived: false,
      trashed: false,
      createdAt: now,
      updatedAt: now,
    };
    setNotes((prev) => [newNote, ...prev]);
    if (user) {
      void upsertUserNote(user.uid, newNote, knownNoteIdsRef.current);
      scheduleAutoSyncForNote(newNote);
    }
    return noteId;
  };

  const handleUpdateNoteFromAi = (payload: {
    id?: string;
    title: string;
    content: string;
    folder: NoteFolder;
    tags: string[];
  }): string | undefined => {
    const now = new Date().toISOString();
    const target = notes.find(
      (existing) =>
        (payload.id && existing.id === payload.id) ||
        (!payload.id &&
          existing.title.trim().toLowerCase() === payload.title.trim().toLowerCase()),
    );
    if (!target) return undefined;
    const updatedNote: Note = {
      ...target,
      title: payload.title || target.title,
      content: payload.content || target.content,
      folder: payload.folder || target.folder,
      tags: payload.tags.length > 0 ? payload.tags : target.tags,
      updatedAt: now,
    };
    setNotes((prev) => prev.map((n) => (n.id === target.id ? updatedNote : n)));
    if (user) {
      void upsertUserNote(user.uid, updatedNote, knownNoteIdsRef.current);
    }
    return updatedNote.id;
  };

  const handleExecuteBulkConfirmation = (confirmation: PendingBulkConfirmation) => {
    const idSet = new Set(confirmation.targetIds);
    const now = new Date().toISOString();

    if (confirmation.actionType === 'bulk_delete_tasks') {
      setTasks((prev) => prev.filter((t) => !idSet.has(t.id)));
      if (user) {
        void deleteUserTasks(user.uid, confirmation.targetIds, knownTaskIdsRef.current);
      }
    } else if (
      confirmation.actionType === 'bulk_update_tasks' &&
      confirmation.newStatus
    ) {
      const updatedTasks = tasks
        .filter((t) => idSet.has(t.id))
        .map((t) => ({
          ...t,
          status: confirmation.newStatus as TaskStatus,
          updatedAt: now,
        }));
      const updatedMap = new Map(updatedTasks.map((t) => [t.id, t]));
      setTasks((prev) => prev.map((t) => updatedMap.get(t.id) ?? t));
      if (user) {
        updatedTasks.forEach((t) => {
          void upsertUserTask(user.uid, t, knownTaskIdsRef.current);
        });
      }
    } else if (confirmation.actionType === 'bulk_delete_notes') {
      const updatedNotes = notes
        .filter((n) => idSet.has(n.id))
        .map((n) => ({...n, trashed: true, pinned: false, updatedAt: now}));
      const updatedMap = new Map(updatedNotes.map((n) => [n.id, n]));
      setNotes((prev) => prev.map((n) => updatedMap.get(n.id) ?? n));
      if (user) {
        updatedNotes.forEach((n) => {
          void upsertUserNote(user.uid, n, knownNoteIdsRef.current);
        });
      }
    }
  };

  // AI Conversation Handlers
  const handleCreateConversation = (): string => {
    const id = `conv-${Date.now()}`;
    const newConv: ChatConversation = {
      id,
      title: 'Cuộc trò chuyện mới',
      updatedAt: new Date().toISOString(),
      messages: [],
    };
    setConversations((prev) => [newConv, ...prev]);
    setActiveConversationId(id);
    if (user) {
      void upsertUserConversation(user.uid, newConv, knownConvIdsRef.current);
    }
    return id;
  };

  const handleDeleteConversation = (id: string) => {
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== id);
      if (activeConversationId === id) {
        setActiveConversationId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
    if (user) {
      void deleteUserConversation(user.uid, id, knownConvIdsRef.current);
    }
  };

  const handleUpdateConversationMessages = (
    id: string,
    messages: ChatMessage[],
    title?: string,
  ) => {
    const now = new Date().toISOString();
    const existing = conversations.find((c) => c.id === id);
    const updatedConv: ChatConversation = existing
      ? {
          ...existing,
          messages,
          title: title ?? existing.title,
          updatedAt: now,
        }
      : {
          id,
          title: title ?? 'Cuộc trò chuyện mới',
          messages,
          updatedAt: now,
        };
    setConversations((prev) =>
      prev.some((c) => c.id === id)
        ? prev.map((c) => (c.id === id ? updatedConv : c))
        : [updatedConv, ...prev],
    );
    if (user) {
      void upsertUserConversation(user.uid, updatedConv, knownConvIdsRef.current);
    }
  };

  // Visual Planner & Vision Board Handlers
  const handleMediaSaved = (record: StoredMediaRecord) => {
    setMediaMap((prev) => ({...prev, [record.id]: record}));
  };

  const handleCreatePlan = (
    planInput: Omit<PlanItem, 'id' | 'createdAt' | 'updatedAt'>,
    initialTasks?: Array<{
      title: string;
      description: string;
      dueDate: string;
      priority: TaskPriority;
    }>,
  ): string => {
    const now = new Date().toISOString();
    const planId = `plan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const newPlan: PlanItem = {
      ...planInput,
      id: planId,
      createdAt: now,
      updatedAt: now,
    };
    setPlans((prev) => [newPlan, ...prev]);
    if (user) {
      void upsertUserPlan(user.uid, newPlan, knownPlanIdsRef.current);
    }

    if (initialTasks && initialTasks.length > 0) {
      const createdTasks: TaskItem[] = initialTasks.map((t, idx) => ({
        id: `task-plan-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        title: t.title,
        description: t.description,
        dueDate: t.dueDate,
        priority: t.priority,
        status: 'pending',
        planId,
        sourceNoteId: planInput.sourceNoteId,
        createdAt: now,
        updatedAt: now,
      }));
      setTasks((prev) => [...createdTasks, ...prev]);
      if (user) {
        createdTasks.forEach((t) => {
          void upsertUserTask(user.uid, t, knownTaskIdsRef.current);
        });
      }
    }
    return planId;
  };

  const handleUpdatePlan = (updated: PlanItem) => {
    setPlans((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    if (user) {
      void upsertUserPlan(user.uid, updated, knownPlanIdsRef.current);
    }
  };

  const handleDeletePlan = (planId: string) => {
    const linkedTaskIds = tasks.filter((t) => t.planId === planId).map((t) => t.id);
    setPlans((prev) => prev.filter((p) => p.id !== planId));
    setTasks((prev) => prev.filter((t) => t.planId !== planId));
    if (user) {
      void deleteUserPlan(user.uid, planId, knownPlanIdsRef.current);
      if (linkedTaskIds.length > 0) {
        void deleteUserTasks(user.uid, linkedTaskIds, knownTaskIdsRef.current);
      }
    }
  };

  const handleCreatePlanFromAi = (payload: {
    title: string;
    description: string;
    startDate: string;
    endDate: string;
    priority: TaskPriority;
    coverStyle: string;
    imageSuggestion: string;
    tasks: Array<{
      title: string;
      description: string;
      dueDate: string;
      priority: TaskPriority;
    }>;
  }): string => {
    const today = new Date().toISOString().slice(0, 10);
    const presetUrl =
      COVER_PRESETS.find((c) => c.id === payload.coverStyle)?.url ??
      COVER_PRESETS[0].url;
    return handleCreatePlan(
      {
        title: payload.title,
        description: payload.description,
        startDate: payload.startDate || today,
        endDate: payload.endDate || today,
        priority: payload.priority,
        status: 'active',
        coverPresetUrl: presetUrl,
        imageSuggestion: payload.imageSuggestion,
      },
      payload.tasks,
    );
  };

  const handleUpdatePlanFromAi = (payload: {
    id?: string;
    title: string;
    description: string;
    startDate: string;
    endDate: string;
    priority: TaskPriority;
    status?: PlanItem['status'];
  }): string | undefined => {
    const now = new Date().toISOString();
    const target = plans.find(
      (existing) =>
        (payload.id && existing.id === payload.id) ||
        (!payload.id &&
          existing.title.trim().toLowerCase() === payload.title.trim().toLowerCase()),
    );
    if (!target) return undefined;
    const updatedPlan: PlanItem = {
      ...target,
      title: payload.title || target.title,
      description: payload.description || target.description,
      startDate: payload.startDate || target.startDate,
      endDate: payload.endDate || target.endDate,
      priority: payload.priority || target.priority,
      status: payload.status || target.status,
      updatedAt: now,
    };
    setPlans((prev) => prev.map((p) => (p.id === target.id ? updatedPlan : p)));
    if (user) {
      void upsertUserPlan(user.uid, updatedPlan, knownPlanIdsRef.current);
    }
    return updatedPlan.id;
  };

  const handleCreateVisionGoalFromAi = (payload: {
    boardId?: string;
    boardTitle: string;
    goalTitle: string;
    description: string;
    steps: string[];
  }): string => {
    const now = new Date().toISOString();
    const stepsText = [
      payload.description,
      ...(payload.steps.length > 0
        ? ['', ...payload.steps.map((s, idx) => `${idx + 1}. ${s}`)]
        : []),
    ]
      .filter(Boolean)
      .join('\n');

    const newCard = {
      id: `vcard-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type: 'goal' as const,
      title: payload.goalTitle,
      quoteText: stepsText,
      author: 'Mục tiêu AI',
    };

    const existingBoard =
      (payload.boardId ? visionBoards.find((b) => b.id === payload.boardId) : undefined) ??
      visionBoards.find(
        (b) => b.title.trim().toLowerCase() === payload.boardTitle.trim().toLowerCase(),
      );

    if (existingBoard) {
      const updatedBoard: VisionBoard = {
        ...existingBoard,
        cards: [newCard, ...existingBoard.cards],
        updatedAt: now,
      };
      setVisionBoards((prev) =>
        prev.map((b) => (b.id === existingBoard.id ? updatedBoard : b)),
      );
      if (user) {
        void upsertUserVisionBoard(user.uid, updatedBoard, knownBoardIdsRef.current);
      }
      return existingBoard.id;
    }

    const newBoardId = `vb-ai-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const createdBoard: VisionBoard = {
      id: newBoardId,
      title: payload.boardTitle || 'Vision Board Mục tiêu',
      description: payload.description || 'Khởi tạo từ Klishko Assistant.',
      cards: [newCard],
      createdAt: now,
      updatedAt: now,
    };
    setVisionBoards((prev) => [createdBoard, ...prev]);
    if (user) {
      void upsertUserVisionBoard(user.uid, createdBoard, knownBoardIdsRef.current);
    }
    return newBoardId;
  };

  const handleConvertTaskToNote = (task: TaskItem) => {
    // Prevent duplicate notes when this task is already linked to an active note
    if (task.linkedNoteId) {
      const existing = notes.find((n) => n.id === task.linkedNoteId && !n.trashed);
      if (existing) {
        setActiveSection('notes');
        setActiveFilter('all');
        setEditingNoteId(existing.id);
        return;
      }
    }

    const linkedPlan = task.planId
      ? plans.find((p) => p.id === task.planId)
      : undefined;
    const now = new Date().toISOString();
    const noteId = `note-task-${Date.now()}`;
    const bodyLines = [
      task.description || 'Chi tiết công việc từ Visual Planner.',
      '',
      `Mức ưu tiên: ${task.priority}`,
      `Trạng thái: ${task.status}`,
      task.dueDate ? `Hạn hoàn thành: ${task.dueDate}` : '',
      linkedPlan ? `Thuộc kế hoạch: ${linkedPlan.title}` : '',
    ].filter(Boolean);

    const createdNote: Note = {
      id: noteId,
      title: task.title,
      content: bodyLines.join('\n'),
      folder: 'ideas',
      tags: ['planner', 'task'],
      pinned: false,
      archived: false,
      trashed: false,
      createdAt: now,
      updatedAt: now,
    };

    setNotes((prev) => [createdNote, ...prev]);
    const updatedTask: TaskItem = {...task, linkedNoteId: noteId, updatedAt: now};
    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? updatedTask : t)),
    );
    if (user) {
      void upsertUserNote(user.uid, createdNote, knownNoteIdsRef.current);
      void upsertUserTask(user.uid, updatedTask, knownTaskIdsRef.current);
    }
    setActiveSection('notes');
    setActiveFilter('all');
    setEditingNoteId(noteId);
  };

  const handleConvertNoteToPlan = (note: Note) => {
    setEditingNoteId(null);
    const existingPlan = plans.find((p) => p.sourceNoteId === note.id);
    if (existingPlan) {
      setRequestedPlanId(existingPlan.id);
      setActiveSection('planner');
      return;
    }
    setPendingConvertNoteId(note.id);
    setActiveSection('planner');
  };

  const handleCreateVisionBoard = (title: string, description: string): string => {
    const now = new Date().toISOString();
    const id = `vb-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const board: VisionBoard = {
      id,
      title,
      description,
      cards: [],
      createdAt: now,
      updatedAt: now,
    };
    setVisionBoards((prev) => [board, ...prev]);
    if (user) {
      void upsertUserVisionBoard(user.uid, board, knownBoardIdsRef.current);
    }
    return id;
  };

  const handleUpdateVisionBoard = (board: VisionBoard) => {
    setVisionBoards((prev) => prev.map((b) => (b.id === board.id ? board : b)));
    if (user) {
      void upsertUserVisionBoard(user.uid, board, knownBoardIdsRef.current);
    }
  };

  const handleDeleteVisionBoard = (boardId: string) => {
    setVisionBoards((prev) => prev.filter((b) => b.id !== boardId));
    if (user) {
      void deleteUserVisionBoard(user.uid, boardId, knownBoardIdsRef.current);
    }
  };

  const handlePersistBeforeAiCall = () => {
    // Cloud Firestore mutations are already dispatched per action
  };

  const handleUpdateMusicPrefs = (next: MusicPreferences) => {
    setMusicPrefs(next);
    if (user && appSettings.music.rememberState) {
      void saveUserMusicPrefsToFirestore(user.uid, next);
    }
  };

  const handleQuickToggleTheme = () => {
    const nextTheme: ThemeMode = resolvedTheme === 'dark' ? 'light' : 'dark';
    const nextSettings: AppSettings = {
      ...appSettings,
      updatedAt: new Date().toISOString(),
      appearance: {
        ...appSettings.appearance,
        themeMode: nextTheme,
      },
    };
    setAppSettings(nextSettings);
    if (user) {
      void saveUserSettingsToFirestore(user.uid, nextSettings);
    }
  };

  const handleSaveSettings = (nextSettings: AppSettings): {ok: boolean; error?: string} => {
    const stamped: AppSettings = {
      ...nextSettings,
      updatedAt: new Date().toISOString(),
    };
    setAppSettings(stamped);
    const nextMusicPrefs: MusicPreferences = {
      ...musicPrefs,
      enabled: stamped.music.enabled,
      volume: stamped.music.defaultVolume,
      genre: stamped.music.favoriteGenre,
      repeat: stamped.music.repeat,
      shuffle: stamped.music.shuffle,
    };
    setMusicPrefs(nextMusicPrefs);
    if (user) {
      void saveUserSettingsToFirestore(user.uid, stamped);
      if (stamped.music.rememberState) {
        void saveUserMusicPrefsToFirestore(user.uid, nextMusicPrefs);
      }
    }
    return {ok: true};
  };

  const handleClearAllConversations = () => {
    setConversations([]);
    setActiveConversationId(null);
    if (user) {
      void clearAllUserConversations(user.uid, knownConvIdsRef.current);
    }
  };

  const handleRestoreBackup = (
    bundle: BackupBundle,
    mode: 'merge' | 'replace',
  ) => {
    const mergeById = <T extends {id: string}>(existing: T[], incoming: T[]): T[] => {
      const map = new Map<string, T>();
      existing.forEach((item) => map.set(item.id, item));
      incoming.forEach((item) => map.set(item.id, item));
      return Array.from(map.values());
    };

    if (bundle.notes) {
      const sanitizedIncoming = bundle.notes.map((n) => ({
        ...n,
        id: sanitizeDocId(n.id, 'note'),
      }));
      const nextNotes =
        mode === 'replace' ? sanitizedIncoming : mergeById(notes, sanitizedIncoming);
      if (user && mode === 'replace') {
        const nextIds = new Set(nextNotes.map((n) => n.id));
        notes.filter((n) => !nextIds.has(n.id)).forEach((n) => {
          void deleteUserNote(user.uid, n.id, knownNoteIdsRef.current);
        });
      }
      setNotes(nextNotes);
      if (user) {
        nextNotes.forEach((n) => {
          void upsertUserNote(user.uid, n, knownNoteIdsRef.current);
        });
      }
    }

    if (bundle.tasks) {
      const sanitizedIncoming = bundle.tasks.map((t) => ({
        ...t,
        id: sanitizeDocId(t.id, 'task'),
        ...(t.sourceNoteId ? {sourceNoteId: sanitizeDocId(t.sourceNoteId, 'note')} : {}),
        ...(t.planId ? {planId: sanitizeDocId(t.planId, 'plan')} : {}),
        ...(t.linkedNoteId ? {linkedNoteId: sanitizeDocId(t.linkedNoteId, 'note')} : {}),
      }));
      const nextTasks =
        mode === 'replace' ? sanitizedIncoming : mergeById(tasks, sanitizedIncoming);
      if (user && mode === 'replace') {
        const nextIds = new Set(nextTasks.map((t) => t.id));
        const removedIds = tasks.filter((t) => !nextIds.has(t.id)).map((t) => t.id);
        if (removedIds.length > 0) {
          void deleteUserTasks(user.uid, removedIds, knownTaskIdsRef.current);
        }
      }
      setTasks(nextTasks);
      if (user) {
        nextTasks.forEach((t) => {
          void upsertUserTask(user.uid, t, knownTaskIdsRef.current);
        });
      }
    }

    if (bundle.plans) {
      const sanitizedIncoming = bundle.plans.map((p) => ({
        ...p,
        id: sanitizeDocId(p.id, 'plan'),
        ...(p.sourceNoteId ? {sourceNoteId: sanitizeDocId(p.sourceNoteId, 'note')} : {}),
      }));
      const nextPlans =
        mode === 'replace' ? sanitizedIncoming : mergeById(plans, sanitizedIncoming);
      if (user && mode === 'replace') {
        const nextIds = new Set(nextPlans.map((p) => p.id));
        plans.filter((p) => !nextIds.has(p.id)).forEach((p) => {
          void deleteUserPlan(user.uid, p.id, knownPlanIdsRef.current);
        });
      }
      setPlans(nextPlans);
      if (user) {
        nextPlans.forEach((p) => {
          void upsertUserPlan(user.uid, p, knownPlanIdsRef.current);
        });
      }
    }

    if (bundle.visionBoards) {
      const sanitizedIncoming = bundle.visionBoards.map((b) => ({
        ...b,
        id: sanitizeDocId(b.id, 'vb'),
      }));
      const nextBoards =
        mode === 'replace'
          ? sanitizedIncoming
          : mergeById(visionBoards, sanitizedIncoming);
      if (user && mode === 'replace') {
        const nextIds = new Set(nextBoards.map((b) => b.id));
        visionBoards.filter((b) => !nextIds.has(b.id)).forEach((b) => {
          void deleteUserVisionBoard(user.uid, b.id, knownBoardIdsRef.current);
        });
      }
      setVisionBoards(nextBoards);
      if (user) {
        nextBoards.forEach((b) => {
          void upsertUserVisionBoard(user.uid, b, knownBoardIdsRef.current);
        });
      }
    }

    if (bundle.settings) {
      const incoming = bundle.settings;
      const merged: AppSettings = {
        ...appSettings,
        profile: {...appSettings.profile, ...(incoming.profile ?? {})},
        appearance: {...appSettings.appearance, ...(incoming.appearance ?? {})},
        chatbot: {...appSettings.chatbot, ...(incoming.chatbot ?? {})},
        planner: {...appSettings.planner, ...(incoming.planner ?? {})},
        music: {...appSettings.music, ...(incoming.music ?? {})},
        notifications: {
          ...appSettings.notifications,
          ...(incoming.notifications ?? {}),
        },
        privacy: {
          ...appSettings.privacy,
          shareNotesWithAi:
            incoming.privacy?.shareNotesWithAi ?? appSettings.privacy.shareNotesWithAi,
          maskSensitivePreview:
            incoming.privacy?.maskSensitivePreview ??
            appSettings.privacy.maskSensitivePreview,
        },
      };
      handleSaveSettings(merged);
    }
    setToastNotification({
      title: 'Khôi phục dữ liệu hoàn tất',
      body: mode === 'replace' ? 'Đã thay thế dữ liệu từ bản sao lưu.' : 'Đã gộp dữ liệu từ bản sao lưu.',
      tone: 'success',
    });
  };

  const handleClearDataScope = (scope: 'trash' | 'tasks_planner') => {
    if (scope === 'trash') {
      const trashedIds = notes.filter((n) => n.trashed).map((n) => n.id);
      setNotes((prev) => prev.filter((n) => !n.trashed));
      if (user) {
        trashedIds.forEach((id) => {
          void deleteUserNote(user.uid, id, knownNoteIdsRef.current);
        });
      }
      setToastNotification({
        title: 'Đã dọn sạch thùng rác',
        body: 'Các ghi chú trong thùng rác đã được xóa vĩnh viễn.',
        tone: 'info',
      });
    } else {
      const oldTaskIds = tasks.map((t) => t.id);
      const oldPlanIds = plans.map((p) => p.id);
      const oldBoardIds = visionBoards.map((b) => b.id);
      setTasks([]);
      setPlans([]);
      setVisionBoards([]);
      if (user) {
        if (oldTaskIds.length > 0) {
          void deleteUserTasks(user.uid, oldTaskIds, knownTaskIdsRef.current);
        }
        oldPlanIds.forEach((id) => {
          void deleteUserPlan(user.uid, id, knownPlanIdsRef.current);
        });
        oldBoardIds.forEach((id) => {
          void deleteUserVisionBoard(user.uid, id, knownBoardIdsRef.current);
        });
      }
      setToastNotification({
        title: 'Đã xóa dữ liệu công việc',
        body: 'Task Manager, Visual Planner và Vision Board đã được làm mới.',
        tone: 'info',
      });
    }
  };

  const handleDeleteAccountData = async () => {
    if (!user) return;
    await deleteAllUserFirestoreData(user.uid);
    await signOutUser();
  };

  const handleUnlockApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appSettings.privacy.appLockHash || !appSettings.privacy.appLockSalt) {
      setIsAppLocked(false);
      return;
    }
    const candidateHash = await hashPasscode(
      lockPinInput.trim(),
      appSettings.privacy.appLockSalt,
    );
    if (candidateHash === appSettings.privacy.appLockHash) {
      setIsAppLocked(false);
      setLockPinInput('');
      setLockError(null);
    } else {
      setLockError('Mã PIN không chính xác. Vui lòng thử lại.');
    }
  };

  const taskReminderSummary = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    const limit = new Date();
    limit.setDate(limit.getDate() + appSettings.planner.deadlineReminderDays);
    const limitIso = limit.toISOString().slice(0, 10);

    let overdue = 0;
    let upcoming = 0;
    tasks.forEach((t) => {
      if (t.status === 'completed' || !t.dueDate) return;
      if (t.dueDate < today) overdue += 1;
      else if (t.dueDate <= limitIso) upcoming += 1;
    });
    return {
      overdue,
      upcoming,
      key: `${overdue}:${upcoming}:${appSettings.planner.deadlineReminderDays}`,
    };
  }, [tasks, appSettings.planner.deadlineReminderDays]);

  const showReminderBanner =
    dismissedReminderKey !== taskReminderSummary.key &&
    ((appSettings.notifications.overdueTasks && taskReminderSummary.overdue > 0) ||
      (appSettings.notifications.upcomingTasks && taskReminderSummary.upcoming > 0));

  const openTaskCount = useMemo(
    () => tasks.filter((t) => t.status !== 'completed').length,
    [tasks],
  );

  const headerInfo = FILTER_TITLES[activeFilter];
  const containerClass =
    viewMode === 'grid'
      ? 'grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3'
      : 'flex flex-col gap-3';

  if (firestoreError) {
    throw firestoreError;
  }

  if (!authReady || (user && workspaceLoading && !accountProfile)) {
    return (
      <div className="relative flex min-h-screen w-full items-center justify-center p-6 text-stone-900 dark:text-[#F6F2E9]">
        <HellenicBackground backgroundStyle="hellenic-classic" animateBackground />
        <div className="flex flex-col items-center gap-4 rounded-3xl border border-stone-900/12 bg-white/80 px-8 py-7 text-center shadow-2xl backdrop-blur-2xl dark:border-amber-300/25 dark:bg-[#12110E]/85">
          <div className="h-9 w-9 animate-spin rounded-full border-3 border-amber-600 border-t-transparent dark:border-amber-400 dark:border-t-transparent" />
          <div className="text-[14px] font-semibold">
            {!authReady
              ? 'Đang kiểm tra phiên đăng nhập Google...'
              : 'Đang tải không gian dữ liệu riêng của Ngài...'}
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <LoginPage
        signingIn={signingIn}
        authError={authError}
        onSignInWithGoogle={signInWithGoogle}
        onDismissError={clearAuthError}
        theme={resolvedTheme}
        onToggleTheme={handleQuickToggleTheme}
      />
    );
  }

  const effectiveAccountProfile: UserAccountProfile = accountProfile ?? {
    uid: user.uid,
    displayName: user.displayName || user.email?.split('@')[0] || 'Personal User',
    email: user.email || '',
    photoURL: user.photoURL || '',
    registeredAt: user.metadata.creationTime || sessionStartedAt,
    lastLoginAt: user.metadata.lastSignInTime || sessionStartedAt,
  };

  return (
    <div className="relative min-h-screen w-full text-stone-900 dark:text-[#F6F2E9]">
      <HellenicBackground
        backgroundStyle={appSettings.appearance.backgroundStyle}
        animateBackground={appSettings.appearance.animateBackground}
      />

      <div
        className={`flex min-h-screen w-full ${
          appSettings.appearance.sidebarPosition === 'right'
            ? 'lg:flex-row-reverse'
            : ''
        }`}
      >
        <Sidebar
          activeSection={activeSection}
          onSelectSection={setActiveSection}
          activeFilter={activeFilter}
          onSelectFilter={(filter) => {
            setActiveFilter(filter);
            setSelectedTag(null);
          }}
          counts={counts}
          onCreateNote={handleCreateNote}
          theme={resolvedTheme}
          onToggleTheme={handleQuickToggleTheme}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          apiConnected={apiConnected}
          openTaskCount={openTaskCount}
          planCount={plans.length}
          notebookCount={notebooks.length}
          sidebarLayout={appSettings.appearance.sidebarLayout}
          sidebarPosition={appSettings.appearance.sidebarPosition}
          profile={appSettings.profile}
          accountProfile={effectiveAccountProfile}
          onOpenAccountSettings={() => {
            setSettingsInitialCategory('account');
            setSettingsCategoryNonce((n) => n + 1);
            setActiveSection('settings');
          }}
          onSignOut={signOutUser}
          mediaMap={mediaMap}
        />

        <main className="min-w-0 flex-1 px-4 py-6 pb-24 sm:px-8 sm:py-8 sm:pb-24 lg:px-10">
          {/* Active Task Deadline Reminder Strip */}
          {showReminderBanner && activeSection !== 'settings' && activeSection !== 'chess' && (
            <div className="mx-auto mb-5 flex max-w-6xl flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-50/85 px-4 py-2.5 text-[13px] text-amber-950 backdrop-blur-md dark:border-amber-400/30 dark:bg-amber-950/35 dark:text-amber-100">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                <span>
                  {appSettings.notifications.overdueTasks &&
                  taskReminderSummary.overdue > 0
                    ? `${taskReminderSummary.overdue} công việc đã quá hạn`
                    : ''}
                  {appSettings.notifications.overdueTasks &&
                  taskReminderSummary.overdue > 0 &&
                  appSettings.notifications.upcomingTasks &&
                  taskReminderSummary.upcoming > 0
                    ? ' · '
                    : ''}
                  {appSettings.notifications.upcomingTasks &&
                  taskReminderSummary.upcoming > 0
                    ? `${taskReminderSummary.upcoming} công việc sắp đến hạn (${appSettings.planner.deadlineReminderDays} ngày tới)`
                    : ''}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveSection('tasks')}
                  className="rounded-lg bg-stone-950 px-2.5 py-1 text-[12px] font-semibold text-amber-200 hover:bg-stone-800 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
                >
                  Xem công việc
                </button>
                <button
                  type="button"
                  onClick={() => setDismissedReminderKey(taskReminderSummary.key)}
                  aria-label="Ẩn nhắc nhở"
                  className="text-amber-800/75 hover:text-amber-950 dark:text-amber-200 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
          {activeSection === 'settings' ? (
            <SettingsPage
              settings={appSettings}
              onSaveSettings={handleSaveSettings}
              notes={notes}
              tasks={tasks}
              plans={plans}
              visionBoards={visionBoards}
              conversations={conversations}
              mediaMap={mediaMap}
              sessionStartedAt={sessionStartedAt}
              onMediaSaved={handleMediaSaved}
              onDeleteConversation={handleDeleteConversation}
              onClearAllConversations={handleClearAllConversations}
              onRestoreBackup={handleRestoreBackup}
              onClearDataScope={handleClearDataScope}
              onOpenFullApiManager={() => setActiveSection('ai-manager')}
              onLockNow={() => {
                if (appSettings.privacy.appLockEnabled && appSettings.privacy.appLockHash) {
                  setIsAppLocked(true);
                  setLockPinInput('');
                  setLockError(null);
                }
              }}
              onAiStatusSync={setApiConnected}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              theme={resolvedTheme}
              onToggleTheme={handleQuickToggleTheme}
              initialCategory={settingsInitialCategory}
              initialCategoryNonce={settingsCategoryNonce}
              accountProfile={effectiveAccountProfile}
              onSignOut={signOutUser}
              onDeleteAccountData={handleDeleteAccountData}
            />
          ) : activeSection === 'ai-manager' ? (
            <AiApiManager
              onBackToNotes={() => setActiveSection('notes')}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              theme={resolvedTheme}
              onToggleTheme={handleQuickToggleTheme}
              onConnectionStatusChange={setApiConnected}
            />
          ) : activeSection === 'tasks' ? (
            <TaskManager
              tasks={tasks}
              plans={plans}
              onCreateTask={handleCreateTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTasks={handleDeleteTasks}
              onBulkUpdateStatus={handleBulkUpdateTaskStatus}
              onOpenAiAssistant={(prompt) => {
                if (prompt) setPendingQuickPrompt(prompt);
                setActiveSection('assistant');
              }}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              theme={resolvedTheme}
              onToggleTheme={handleQuickToggleTheme}
              plannerSettings={appSettings.planner}
            />
          ) : activeSection === 'planner' ? (
            <VisualPlanner
              plans={plans}
              tasks={tasks}
              notes={notes}
              visionBoards={visionBoards}
              mediaMap={mediaMap}
              onMediaSaved={handleMediaSaved}
              onCreatePlan={handleCreatePlan}
              onUpdatePlan={handleUpdatePlan}
              onDeletePlan={handleDeletePlan}
              onCreateTask={handleCreateTask}
              onUpdateTask={handleUpdateTask}
              onDeleteTask={(taskId) => handleDeleteTasks([taskId])}
              onConvertTaskToNote={handleConvertTaskToNote}
              onCreateVisionBoard={handleCreateVisionBoard}
              onUpdateVisionBoard={handleUpdateVisionBoard}
              onDeleteVisionBoard={handleDeleteVisionBoard}
              onPersistBeforeAiCall={handlePersistBeforeAiCall}
              onOpenNoteById={(noteId) => {
                setActiveSection('notes');
                setEditingNoteId(noteId);
              }}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              theme={resolvedTheme}
              onToggleTheme={handleQuickToggleTheme}
              requestedPlanId={requestedPlanId}
              onConsumeRequestedPlanId={() => setRequestedPlanId(null)}
              pendingConvertNoteId={pendingConvertNoteId}
              onConsumePendingConvertNoteId={() => setPendingConvertNoteId(null)}
              plannerSettings={appSettings.planner}
            />
          ) : activeSection === 'assistant' ? (
            <AiWorkAssistant
              notes={notes}
              tasks={tasks}
              plans={plans}
              visionBoards={visionBoards}
              conversations={conversations}
              activeConversationId={activeConversationId}
              onSelectConversation={setActiveConversationId}
              onCreateConversation={handleCreateConversation}
              onDeleteConversation={handleDeleteConversation}
              onClearAllConversations={handleClearAllConversations}
              onUpdateConversationMessages={handleUpdateConversationMessages}
              onCreateTasksFromAi={handleCreateTasksFromAi}
              onUpdateTasksFromAi={handleUpdateTasksFromAi}
              onCreateNoteFromAi={handleCreateNoteFromAi}
              onUpdateNoteFromAi={handleUpdateNoteFromAi}
              onCreatePlanFromAi={handleCreatePlanFromAi}
              onUpdatePlanFromAi={handleUpdatePlanFromAi}
              onCreateVisionGoalFromAi={handleCreateVisionGoalFromAi}
              onExecuteBulkConfirmation={handleExecuteBulkConfirmation}
              onOpenNoteById={(noteId) => {
                setActiveSection('notes');
                setEditingNoteId(noteId);
              }}
              onOpenTaskManager={() => setActiveSection('tasks')}
              onOpenPlanner={(planId) => {
                if (planId) setRequestedPlanId(planId);
                setActiveSection('planner');
              }}
              onPersistBeforeAiCall={handlePersistBeforeAiCall}
              pendingQuickPrompt={pendingQuickPrompt}
              onConsumeQuickPrompt={() => setPendingQuickPrompt(null)}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              theme={resolvedTheme}
              onToggleTheme={handleQuickToggleTheme}
              chatbotSettings={appSettings.chatbot}
              shareNotesWithAi={appSettings.privacy.shareNotesWithAi}
              userDisplayName={effectiveAccountProfile.displayName}
              userPhotoURL={effectiveAccountProfile.photoURL}
              onOpenSettings={(cat) => {
                if (cat) {
                  setSettingsInitialCategory(cat);
                  setSettingsCategoryNonce((n) => n + 1);
                }
                setActiveSection('settings');
              }}
              onNotifyAiError={(msg) => {
                if (appSettings.notifications.aiStatusAlerts) {
                  setToastNotification({
                    title: 'Thông báo trạng thái AI',
                    body: msg,
                    tone: 'error',
                  });
                }
              }}
            />
          ) : activeSection === 'notebooklm' ? (
            <NotebookLmWorkspace
              uid={user.uid}
              notes={notes}
              notebooks={notebooks}
              notebookSources={notebookSources}
              syncHistory={syncHistory}
              aiConversations={aiNotebookConversations}
              activeAiMessages={activeAiNotebookMessages}
              activeAiConvId={activeAiNotebookConvId}
              onSelectAiConv={setActiveAiNotebookConvId}
              onCreateAiConv={async (input) => {
                const convId = `aiconv-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
                await createUserAiNotebookConversation(user.uid, {
                  id: convId,
                  title: input.title,
                  mode: input.mode,
                  notebookId: input.notebookId,
                  folderFilter: input.folderFilter,
                  tagFilter: input.tagFilter,
                });
                setActiveAiNotebookConvId(convId);
                return convId;
              }}
              onAppendAiMessage={async (msg) => {
                await appendUserAiNotebookMessage(user.uid, msg);
              }}
              onDeleteAiConv={async (convId) => {
                await deleteUserAiNotebookConversation(user.uid, convId);
                if (activeAiNotebookConvId === convId) {
                  setActiveAiNotebookConvId(null);
                }
              }}
              onUpsertNotebook={async (nb) => {
                await upsertUserNotebook(user.uid, nb, knownNotebookIdsRef.current);
              }}
              onSetDefaultNotebook={async (notebookId) => {
                await setDefaultUserNotebook(
                  user.uid,
                  notebookId,
                  notebooks,
                  knownNotebookIdsRef.current,
                );
              }}
              onUpsertNotebookSource={async (src) => {
                await upsertUserNotebookSource(
                  user.uid,
                  src,
                  knownNotebookSourceIdsRef.current,
                );
              }}
              onAppendSyncHistory={async (entry) => {
                await appendUserSyncHistory(user.uid, entry);
              }}
              onCreateNoteFromSummary={handleCreateNoteFromAi}
              onOpenNoteById={(noteId) => {
                setActiveSection('notes');
                setEditingNoteId(noteId);
              }}
              onSelectSection={setActiveSection}
              onNotify={setToastNotification}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              theme={resolvedTheme}
              onToggleTheme={handleQuickToggleTheme}
            />
          ) : activeSection === 'chess' ? (
            <RavenChessApp
              uid={user.uid}
              displayName={effectiveAccountProfile.displayName}
              photoURL={effectiveAccountProfile.photoURL}
              pendingRoomId={pendingChessRoomId}
              onConsumePendingRoomId={() => {
                setPendingChessRoomId(null);
                if (window.location.pathname.startsWith('/chess/room/')) {
                  window.history.replaceState(null, '', '/');
                }
              }}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              onNotify={setToastNotification}
            />
          ) : (
            <div className="mx-auto max-w-6xl space-y-6">
            {/* Search, Sort & Filter Toolbar */}
            <SearchToolbar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              sortBy={sortBy}
              onSortChange={setSortBy}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
              availableTags={availableTags}
              selectedTag={selectedTag}
              onSelectTag={setSelectedTag}
              onOpenMobileMenu={() => setMobileMenuOpen(true)}
              theme={resolvedTheme}
              onToggleTheme={handleQuickToggleTheme}
            />

            {/* Editorial Section Header */}
            <header className="flex flex-wrap items-end justify-between gap-4 pt-1">
              <div className="min-w-0">
                <div className="flex items-baseline gap-3">
                  <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-stone-950 dark:text-[#F7F3EA] text-balance">
                    {headerInfo.title}
                  </h2>
                  <span className="font-mono text-xs tabular-nums text-stone-500 dark:text-amber-300/80">
                    {filteredNotes.length} ghi chú
                  </span>
                </div>
                <p className="mt-1 text-[14px] text-stone-600 dark:text-[#A9A190]">
                  {headerInfo.subtitle}
                </p>
              </div>

              <button
                type="button"
                onClick={handleCreateNote}
                className="inline-flex lg:hidden items-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold transition-all cursor-pointer whitespace-nowrap
                  bg-stone-900 text-[#FAF8F3] shadow-sm hover:bg-stone-800
                  dark:bg-amber-400 dark:text-stone-950 dark:hover:bg-amber-300"
              >
                <Plus className="h-4 w-4" />
                <span>Ghi chú mới</span>
              </button>
            </header>

            <GreekMeanderDivider />

            {/* Notes Grid / List */}
            {filteredNotes.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-3xl border border-stone-900/10 bg-white/55 px-6 py-16 text-center backdrop-blur-md dark:border-amber-200/15 dark:bg-[#161410]/65">
                <h3 className="font-serif text-2xl font-semibold text-stone-900 dark:text-[#F6F2E9]">
                  {searchQuery || selectedTag
                    ? 'Không tìm thấy ghi chú phù hợp'
                    : 'Chưa có ghi chú nào trong mục này'}
                </h3>
                <p className="mt-2 max-w-md text-[14px] text-stone-600 dark:text-[#A69E8E]">
                  {searchQuery || selectedTag
                    ? 'Hãy thử từ khóa khác hoặc xóa bộ lọc thẻ hiện tại.'
                    : 'Bắt đầu lưu giữ những suy nghĩ, ý tưởng và trích dẫn quan trọng của bạn.'}
                </p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  {(searchQuery || selectedTag) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setSelectedTag(null);
                      }}
                      className="rounded-xl border border-stone-900/15 bg-white/75 px-4 py-2.5 text-[13px] font-medium text-stone-800 hover:bg-white dark:border-amber-200/20 dark:bg-white/[0.06] dark:text-[#EAE4D7] cursor-pointer"
                    >
                      Xóa bộ lọc
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleCreateNote}
                    className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-5 py-2.5 text-[13px] font-semibold text-[#FAF8F3] hover:bg-stone-800 dark:bg-amber-400 dark:text-stone-950 dark:hover:bg-amber-300 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Tạo ghi chú mới</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-8 pb-12">
                {pinnedNotes.length > 0 && (
                  <section aria-label="Ghi chú đã ghim" className="space-y-3.5">
                    <h3 className="text-[12px] font-semibold tracking-wider text-amber-800/90 dark:text-amber-300/90">
                      Đã ghim ({pinnedNotes.length})
                    </h3>
                    <div className={containerClass}>
                      {pinnedNotes.map((note) => (
                        <NoteCard
                          key={note.id}
                          note={note}
                          viewMode={viewMode}
                          onOpen={(n) => setEditingNoteId(n.id)}
                          onTogglePin={handleTogglePin}
                          onToggleArchive={handleToggleArchive}
                          onMoveToTrash={handleMoveToTrash}
                          onRestoreFromTrash={handleRestoreFromTrash}
                          onDeleteForever={handleDeleteForever}
                          maskSensitivePreview={appSettings.privacy.maskSensitivePreview}
                          dateFormat={appSettings.planner.dateFormat}
                          speechStatus={noteTts.status}
                          isSpeakingThisNote={
                            noteTts.activeMessageId === `note-${note.id}` ||
                            noteTts.activeMessageId === `note-${note.id}-selection`
                          }
                          onReadNote={(targetNote) => {
                            const fullText = [
                              targetNote.title.trim(),
                              targetNote.content.trim(),
                            ]
                              .filter(Boolean)
                              .join('. ');
                            if (!fullText) return;
                            if (noteTts.prefs.muted) noteTts.toggleMute();
                            noteTts.speak(`note-${targetNote.id}`, fullText);
                          }}
                          onPauseSpeech={noteTts.pause}
                          onResumeSpeech={noteTts.resume}
                          onStopSpeech={noteTts.stop}
                        />
                      ))}
                    </div>
                  </section>
                )}

                {regularNotes.length > 0 && (
                  <section aria-label="Danh sách ghi chú" className="space-y-3.5">
                    {pinnedNotes.length > 0 && (
                      <h3 className="text-[12px] font-semibold tracking-wider text-stone-500 dark:text-[#9A9281]">
                        Các ghi chú khác ({regularNotes.length})
                      </h3>
                    )}
                    <div className={containerClass}>
                      {regularNotes.map((note) => (
                        <NoteCard
                          key={note.id}
                          note={note}
                          viewMode={viewMode}
                          onOpen={(n) => setEditingNoteId(n.id)}
                          onTogglePin={handleTogglePin}
                          onToggleArchive={handleToggleArchive}
                          onMoveToTrash={handleMoveToTrash}
                          onRestoreFromTrash={handleRestoreFromTrash}
                          onDeleteForever={handleDeleteForever}
                          maskSensitivePreview={appSettings.privacy.maskSensitivePreview}
                          dateFormat={appSettings.planner.dateFormat}
                          speechStatus={noteTts.status}
                          isSpeakingThisNote={
                            noteTts.activeMessageId === `note-${note.id}` ||
                            noteTts.activeMessageId === `note-${note.id}-selection`
                          }
                          onReadNote={(targetNote) => {
                            const fullText = [
                              targetNote.title.trim(),
                              targetNote.content.trim(),
                            ]
                              .filter(Boolean)
                              .join('. ');
                            if (!fullText) return;
                            if (noteTts.prefs.muted) noteTts.toggleMute();
                            noteTts.speak(`note-${targetNote.id}`, fullText);
                          }}
                          onPauseSpeech={noteTts.pause}
                          onResumeSpeech={noteTts.resume}
                          onStopSpeech={noteTts.stop}
                        />
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
          )}
        </main>
      </div>

      <NoteEditorModal
        note={editingNote}
        onClose={() => setEditingNoteId(null)}
        onSave={handleSaveNote}
        onMoveToTrash={handleMoveToTrash}
        onRestoreFromTrash={handleRestoreFromTrash}
        onDeleteForever={handleDeleteForever}
        onConvertToPlan={handleConvertNoteToPlan}
        tts={noteTts}
        onOpenVoiceSettings={() => {
          setSettingsInitialCategory('voice');
          setSettingsCategoryNonce((n) => n + 1);
          setActiveSection('settings');
        }}
      />

      {/* Floating Note Reader Bar (shown when reading a note outside the editor modal) */}
      {noteTts.status !== 'idle' && !editingNote && !isAppLocked && (
        <div className="fixed bottom-20 left-4 sm:left-6 z-40 flex items-center gap-2.5 rounded-2xl border border-amber-500/40 bg-stone-950/95 px-3.5 py-2 text-[#FAF8F3] shadow-xl backdrop-blur-md dark:border-amber-300/35">
          <Volume2 className="h-4 w-4 text-amber-300 shrink-0" />
          <div className="min-w-0 text-[12px]">
            <div className="font-semibold text-amber-200 truncate max-w-[180px]">
              {(() => {
                const rawId = noteTts.activeMessageId || '';
                const cleanId = rawId.replace(/^note-/, '').replace(/-selection$/, '');
                const found = notes.find((n) => n.id === cleanId);
                return found?.title?.trim() || 'Đang đọc ghi chú';
              })()}
            </div>
            {noteTts.chunkProgress && noteTts.chunkProgress.total > 1 && (
              <div className="text-[10.5px] text-stone-400 font-mono tabular-nums">
                Đoạn {noteTts.chunkProgress.current}/{noteTts.chunkProgress.total}
              </div>
            )}
          </div>
          {noteTts.status === 'loading' ? (
            <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
          ) : noteTts.status === 'speaking' ? (
            <button
              type="button"
              onClick={noteTts.pause}
              aria-label="Tạm dừng đọc ghi chú"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400/20 text-amber-200 hover:bg-amber-400/30 cursor-pointer"
            >
              <Pause className="h-3.5 w-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={noteTts.resume}
              aria-label="Tiếp tục đọc ghi chú"
              className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-400/20 text-amber-200 hover:bg-amber-400/30 cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={noteTts.stop}
            aria-label="Dừng đọc ghi chú"
            className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/25 text-rose-200 hover:bg-rose-500/35 cursor-pointer"
          >
            <Square className="h-3 w-3 fill-current" />
          </button>
        </div>
      )}

      {/* Floating Corner Klishko Assistant Launcher */}
      {activeSection !== 'assistant' &&
        activeSection !== 'chess' &&
        appSettings.chatbot.assistantEnabled &&
        !isAppLocked && (
          <button
            type="button"
            onClick={() => setActiveSection('assistant')}
            aria-label="Mở Klishko Assistant"
            title="Mở Klishko Assistant"
            className="group fixed bottom-20 right-4 sm:right-6 z-40 flex flex-col items-center gap-1 rounded-2xl border border-amber-400/45 bg-stone-950/92 px-3 py-2 shadow-[0_12px_30px_rgba(15,12,6,0.36)] backdrop-blur-md transition-all duration-200 hover:-translate-y-1 hover:border-amber-300/80 hover:bg-stone-900 hover:shadow-[0_16px_38px_rgba(212,175,55,0.28)] cursor-pointer dark:border-amber-300/40 dark:bg-[#14120E]/95 dark:hover:border-amber-300/75"
          >
            <div className="relative flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle,rgba(253,230,138,0.42)_0%,rgba(217,119,6,0.16)_52%,transparent_75%)] transition-opacity duration-200 group-hover:opacity-100"
              />
              <img
                src="/assets/aistudio/Qu__H_c__m_M_t____2b408ffa.png"
                alt="Klishko Assistant"
                draggable={false}
                className="relative z-10 h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)] transition-transform duration-200 group-hover:scale-105"
              />
            </div>
            <span className="text-[11px] font-semibold leading-none tracking-wide text-amber-200 whitespace-nowrap dark:text-amber-300">
              Klishko Assistant
            </span>
          </button>
        )}

      {/* Docked Background Music Player & Mini Player */}
      <BackgroundMusicPlayer
        prefs={musicPrefs}
        onUpdatePrefs={handleUpdateMusicPrefs}
        allowAutoPlay={appSettings.music.allowAutoPlay}
        sidebarLayout={appSettings.appearance.sidebarLayout}
        sidebarPosition={appSettings.appearance.sidebarPosition}
      />

      {/* Real Event Toast Notification */}
      {toastNotification && (
        <div
          role="status"
          className={`fixed top-5 right-5 z-50 flex max-w-sm items-start gap-3 rounded-2xl border p-4 shadow-xl backdrop-blur-xl ${
            toastNotification.tone === 'success'
              ? 'border-amber-600/35 bg-[#FCFBF7]/95 text-stone-950 dark:border-amber-400/35 dark:bg-[#14120E]/95 dark:text-amber-200'
              : toastNotification.tone === 'error'
                ? 'border-rose-600/35 bg-[#FCFBF7]/95 text-rose-950 dark:bg-[#14120E]/95 dark:text-rose-200'
                : 'border-stone-900/20 bg-[#FCFBF7]/95 text-stone-950 dark:border-amber-300/25 dark:bg-[#14120E]/95 dark:text-[#F6F2E9]'
          }`}
        >
          {toastNotification.tone === 'error' ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
          )}
          <div className="min-w-0 flex-1 text-[13px]">
            <div className="font-semibold">{toastNotification.title}</div>
            <div className="mt-0.5 opacity-85 line-clamp-2">
              {toastNotification.body}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setToastNotification(null)}
            aria-label="Đóng thông báo"
            className="opacity-60 hover:opacity-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Local App Lock Overlay */}
      {isAppLocked && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mở khóa ứng dụng"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-2xl"
        >
          <form
            onSubmit={handleUnlockApp}
            className="w-full max-w-sm space-y-4 rounded-3xl border border-amber-400/25 bg-[#FCFBF7]/95 p-6 text-center shadow-2xl dark:bg-[#12110E]/95"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-400/35 bg-stone-950 text-amber-300 dark:bg-amber-400/15 dark:text-amber-300">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#F6F2E9]">
                Personal Notes đang khóa
              </h2>
              <p className="mt-1 text-[13px] text-stone-600 dark:text-[#B9B1A0]">
                Nhập mã PIN để tiếp tục truy cập dữ liệu cá nhân của Ngài.
              </p>
            </div>
            <input
              type="password"
              inputMode="numeric"
              autoFocus
              value={lockPinInput}
              onChange={(e) => {
                setLockPinInput(e.target.value);
                setLockError(null);
              }}
              placeholder="Nhập mã PIN..."
              className="w-full rounded-xl border border-stone-900/15 bg-white px-4 py-2.5 text-center font-mono text-[16px] tracking-widest text-stone-950 focus:outline-none focus:ring-2 focus:ring-amber-500/40 dark:border-amber-200/20 dark:bg-stone-900 dark:text-[#F6F2E9]"
            />
            {lockError && (
              <p className="text-[12.5px] text-rose-600 dark:text-rose-400">
                {lockError}
              </p>
            )}
            <button
              type="submit"
              disabled={!lockPinInput.trim()}
              className="w-full rounded-xl bg-stone-950 py-2.5 text-[13.5px] font-semibold text-amber-200 hover:bg-stone-800 disabled:opacity-50 cursor-pointer dark:bg-gradient-to-r dark:from-amber-400 dark:to-yellow-500 dark:text-stone-950"
            >
              Mở khóa
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

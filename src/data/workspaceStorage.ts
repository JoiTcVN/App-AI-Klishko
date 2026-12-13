import {
  AppSettings,
  BackupBundle,
  ChatConversation,
  MusicPreferences,
  Note,
  PlanItem,
  SettingsCategoryId,
  TaskItem,
  VisionBoard,
} from '../types/note';

export const TASKS_STORAGE_KEY = 'personal_notes_tasks_v1';
export const CHATS_STORAGE_KEY = 'personal_notes_ai_chats_v1';
export const MUSIC_PREFS_STORAGE_KEY = 'personal_notes_music_prefs_v1';
export const PLANS_STORAGE_KEY = 'personal_notes_plans_v1';
export const VISION_BOARDS_STORAGE_KEY = 'personal_notes_vision_boards_v1';
export const SETTINGS_STORAGE_KEY = 'personal_notes_settings_v1';

export const COVER_PRESETS = [
  {
    id: 'strategy',
    label: 'Workspace Prism',
    url: '/src/assets/images/planner_cover_strategy_1797099722627.jpg',
  },
  {
    id: 'horizon',
    label: 'Sapphire Horizon',
    url: '/src/assets/images/planner_cover_horizon_1797099722669.jpg',
  },
  {
    id: 'botanical',
    label: 'Calm Olive Desk',
    url: '/src/assets/images/planner_cover_botanical_1797099722353.jpg',
  },
] as const;

export const SEED_TASKS: TaskItem[] = [
  {
    id: 'task-seed-1',
    title: 'Tổng hợp ghi chú đọc sách Plato',
    description: 'Rút ra 3 câu hỏi trọng tâm từ ghi chú Symposium để chuẩn bị cho bài viết cuối tuần.',
    dueDate: '2026-12-14',
    priority: 'medium',
    status: 'in_progress',
    sourceNoteId: 'note-3',
    createdAt: '2026-12-10T09:00:00.000Z',
    updatedAt: '2026-12-12T08:00:00.000Z',
  },
  {
    id: 'task-seed-2',
    title: 'Hoàn thiện kế hoạch tập trung buổi sáng',
    description: 'Thiết lập thói quen viết 15 phút không mạng xã hội và đi bộ 45 phút.',
    dueDate: '2026-12-13',
    priority: 'high',
    status: 'pending',
    sourceNoteId: 'note-4',
    createdAt: '2026-12-11T10:00:00.000Z',
    updatedAt: '2026-12-11T10:00:00.000Z',
  },
];

export const DEFAULT_MUSIC_PREFS: MusicPreferences = {
  enabled: true,
  genre: 'ambient',
  volume: 0.45,
  muted: false,
  repeat: true,
  shuffle: false,
  minimized: true,
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  version: 1,
  updatedAt: new Date(0).toISOString(),
  profile: {
    displayName: 'Personal Workspace',
    roleTitle: '',
    email: '',
    bio: '',
    showGreetingBanner: true,
  },
  appearance: {
    themeMode: 'light',
    accentColor: 'gold',
    backgroundStyle: 'hellenic-classic',
    animateBackground: true,
    glassOpacity: 68,
    glassBlur: 'md',
    fontFamily: 'jakarta',
    fontSizeScale: 'md',
    sidebarLayout: 'expanded',
    sidebarPosition: 'left',
  },
  chatbot: {
    assistantEnabled: true,
    language: 'vi',
    responseStyle: 'balanced',
    allowNoteAccess: true,
    excludeArchivedNotes: false,
    excludeSensitiveTaggedNotes: true,
  },
  planner: {
    defaultView: 'month',
    weekStartsOn: 'monday',
    dateFormat: 'dd/MM/yyyy',
    defaultPriority: 'medium',
    deadlineReminderDays: 3,
    showCoverImages: true,
    defaultPlanDetailView: 'kanban',
    compactTaskCards: false,
  },
  music: {
    enabled: true,
    defaultVolume: 0.45,
    favoriteGenre: 'ambient',
    repeat: true,
    shuffle: false,
    rememberState: true,
    allowAutoPlay: false,
  },
  notifications: {
    upcomingTasks: true,
    overdueTasks: true,
    taskCompleted: true,
    aiStatusAlerts: true,
  },
  privacy: {
    shareNotesWithAi: true,
    maskSensitivePreview: false,
    appLockEnabled: false,
    appLockHash: null,
    appLockSalt: null,
    autoLockMinutes: 0,
  },
};

export function loadTasks(): TaskItem[] {
  if (typeof window === 'undefined') return SEED_TASKS;
  try {
    const raw = window.localStorage.getItem(TASKS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback safely
  }
  return SEED_TASKS;
}

export function saveTasks(tasks: TaskItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadConversations(): ChatConversation[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CHATS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback safely
  }
  return [];
}

export function saveConversations(conversations: ChatConversation[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CHATS_STORAGE_KEY, JSON.stringify(conversations));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadMusicPreferences(): MusicPreferences {
  if (typeof window === 'undefined') return DEFAULT_MUSIC_PREFS;
  try {
    const raw = window.localStorage.getItem(MUSIC_PREFS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MusicPreferences>;
      return {...DEFAULT_MUSIC_PREFS, ...parsed};
    }
  } catch {
    // Fallback safely
  }
  return DEFAULT_MUSIC_PREFS;
}

export function saveMusicPreferences(prefs: MusicPreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MUSIC_PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadPlans(): PlanItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(PLANS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback safely
  }
  return [];
}

export function savePlans(plans: PlanItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(plans));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadVisionBoards(): VisionBoard[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(VISION_BOARDS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Fallback safely
  }
  return [];
}

export function saveVisionBoards(boards: VisionBoard[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(VISION_BOARDS_STORAGE_KEY, JSON.stringify(boards));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadAppSettings(initialTheme?: 'light' | 'dark'): AppSettings {
  const base: AppSettings = {
    ...DEFAULT_APP_SETTINGS,
    appearance: {
      ...DEFAULT_APP_SETTINGS.appearance,
      themeMode: initialTheme ?? DEFAULT_APP_SETTINGS.appearance.themeMode,
    },
  };
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        version: parsed.version ?? base.version,
        updatedAt: parsed.updatedAt ?? base.updatedAt,
        profile: {...base.profile, ...(parsed.profile ?? {})},
        appearance: {...base.appearance, ...(parsed.appearance ?? {})},
        chatbot: {...base.chatbot, ...(parsed.chatbot ?? {})},
        planner: {...base.planner, ...(parsed.planner ?? {})},
        music: {...base.music, ...(parsed.music ?? {})},
        notifications: {...base.notifications, ...(parsed.notifications ?? {})},
        privacy: {...base.privacy, ...(parsed.privacy ?? {})},
      };
    }
  } catch {
    // Fallback safely
  }
  return base;
}

export function saveAppSettings(settings: AppSettings): {ok: boolean; error?: string} {
  if (typeof window === 'undefined') return {ok: true};
  try {
    const payload: AppSettings = {
      ...settings,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(payload));
    return {ok: true};
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Không thể lưu cài đặt: ${err.message}`
          : 'Không thể lưu cài đặt vào bộ nhớ trình duyệt.',
    };
  }
}

export function resetSettingsByScope(
  current: AppSettings,
  scope: 'all' | SettingsCategoryId,
): AppSettings {
  const now = new Date().toISOString();
  if (scope === 'all') {
    return {
      ...DEFAULT_APP_SETTINGS,
      // Keep security passcode hash unless user explicitly resets privacy
      privacy: {
        ...DEFAULT_APP_SETTINGS.privacy,
        appLockEnabled: current.privacy.appLockEnabled,
        appLockHash: current.privacy.appLockHash,
        appLockSalt: current.privacy.appLockSalt,
      },
      updatedAt: now,
    };
  }
  const next = {...current, updatedAt: now};
  if (scope === 'profile') next.profile = {...DEFAULT_APP_SETTINGS.profile};
  if (scope === 'appearance') next.appearance = {...DEFAULT_APP_SETTINGS.appearance};
  if (scope === 'chatbot') next.chatbot = {...DEFAULT_APP_SETTINGS.chatbot};
  if (scope === 'planner') next.planner = {...DEFAULT_APP_SETTINGS.planner};
  if (scope === 'music') next.music = {...DEFAULT_APP_SETTINGS.music};
  if (scope === 'notifications') next.notifications = {...DEFAULT_APP_SETTINGS.notifications};
  if (scope === 'privacy') {
    next.privacy = {
      ...DEFAULT_APP_SETTINGS.privacy,
      appLockEnabled: current.privacy.appLockEnabled,
      appLockHash: current.privacy.appLockHash,
      appLockSalt: current.privacy.appLockSalt,
    };
  }
  return next;
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvContent(headers: string[], rows: Array<Array<unknown>>): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((r) => r.map(escapeCsvCell).join(','));
  return `\uFEFF${[headerLine, ...bodyLines].join('\r\n')}`;
}

export function triggerFileDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], {type: mimeType});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function parseAndValidateBackupJson(rawText: string): {
  ok: true;
  bundle: BackupBundle;
  counts: {notes: number; tasks: number; plans: number; visionBoards: number; hasSettings: boolean};
} | {ok: false; error: string} {
  try {
    const parsed = JSON.parse(rawText) as Partial<BackupBundle>;
    if (!parsed || typeof parsed !== 'object') {
      return {ok: false, error: 'Tệp sao lưu không phải đối tượng JSON hợp lệ.'};
    }

    const notes = Array.isArray(parsed.notes)
      ? parsed.notes.filter(
          (n): n is Note =>
            Boolean(n && typeof n === 'object' && typeof n.id === 'string' && typeof n.content === 'string'),
        )
      : undefined;

    const tasks = Array.isArray(parsed.tasks)
      ? parsed.tasks.filter(
          (t): t is TaskItem =>
            Boolean(t && typeof t === 'object' && typeof t.id === 'string' && typeof t.title === 'string'),
        )
      : undefined;

    const plans = Array.isArray(parsed.plans)
      ? parsed.plans.filter(
          (p): p is PlanItem =>
            Boolean(p && typeof p === 'object' && typeof p.id === 'string' && typeof p.title === 'string'),
        )
      : undefined;

    const visionBoards = Array.isArray(parsed.visionBoards)
      ? parsed.visionBoards.filter(
          (v): v is VisionBoard =>
            Boolean(v && typeof v === 'object' && typeof v.id === 'string' && typeof v.title === 'string'),
        )
      : undefined;

    const hasSettings = Boolean(parsed.settings && typeof parsed.settings === 'object');

    if (!notes && !tasks && !plans && !visionBoards && !hasSettings) {
      return {
        ok: false,
        error: 'Không tìm thấy dữ liệu Ghi chú, Công việc, Planner hoặc Settings hợp lệ trong tệp.',
      };
    }

    const sanitizedSettings = parsed.settings
      ? {
          ...parsed.settings,
          privacy: parsed.settings.privacy
            ? {
                ...parsed.settings.privacy,
                // Never import passcode hashes from external backup files
                appLockEnabled: false,
                appLockHash: null,
                appLockSalt: null,
              }
            : undefined,
        }
      : undefined;

    return {
      ok: true,
      bundle: {
        app: 'Personal Notes',
        schemaVersion: Number(parsed.schemaVersion) || 1,
        exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
        notes,
        tasks,
        plans,
        visionBoards,
        settings: sanitizedSettings,
      },
      counts: {
        notes: notes?.length ?? 0,
        tasks: tasks?.length ?? 0,
        plans: plans?.length ?? 0,
        visionBoards: visionBoards?.length ?? 0,
        hasSettings,
      },
    };
  } catch {
    return {ok: false, error: 'Không thể đọc tệp JSON. Vui lòng kiểm tra định dạng bản sao lưu.'};
  }
}

export function estimateLocalStorageBytes(): number {
  if (typeof window === 'undefined') return 0;
  let total = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (!k) continue;
      const v = window.localStorage.getItem(k) ?? '';
      total += (k.length + v.length) * 2;
    }
  } catch {
    return 0;
  }
  return total;
}

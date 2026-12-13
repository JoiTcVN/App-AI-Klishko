import {User} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  DocumentData,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {loadInitialNotes, SEED_NOTES} from '../data/seedNotes';
import {
  DEFAULT_APP_SETTINGS,
  DEFAULT_MUSIC_PREFS,
  loadAppSettings,
  loadConversations,
  loadMusicPreferences,
  loadPlans,
  loadTasks,
  loadVisionBoards,
  SEED_TASKS,
} from '../data/workspaceStorage';
import {db, handleFirestoreError, OperationType} from '../firebase';
import {
  AiCitedNote,
  AppSettings,
  ChatConversation,
  ChatMessage,
  MusicGenre,
  MusicPreferences,
  Note,
  NoteFolder,
  NotebookAiConversation,
  NotebookAiMessage,
  NotebookRecord,
  NotebookSourceRecord,
  NotebookSourceState,
  NotebookSyncHistoryRecord,
  NotebookSyncStatus,
  PlanItem,
  PlanStatus,
  TaskItem,
  TaskPriority,
  TaskStatus,
  VisionBoard,
  VisionBoardCard,
} from '../types/note';

export interface UserAccountProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL: string;
  registeredAt: string;
  lastLoginAt: string;
}

const MIGRATED_UID_KEY = 'personal_notes_migrated_uid_v1';

const VALID_FOLDERS: NoteFolder[] = ['philosophy', 'journal', 'reading', 'ideas'];
const VALID_PRIORITIES: TaskPriority[] = ['low', 'medium', 'high', 'urgent'];
const VALID_TASK_STATUSES: TaskStatus[] = ['pending', 'in_progress', 'completed'];
const VALID_PLAN_STATUSES: PlanStatus[] = ['planning', 'active', 'completed', 'paused'];
const VALID_GENRES: MusicGenre[] = ['lofi', 'piano', 'ambient', 'rain', 'focus'];

export function sanitizeDocId(rawId: string, prefix = 'item'): string {
  const cleaned = String(rawId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 120);
  return cleaned || `${prefix}-${Date.now()}`;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object' && !(value instanceof Timestamp)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function toIsoString(val: unknown, fallback?: string): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (
    typeof val === 'object' &&
    val !== null &&
    'toDate' in val &&
    typeof (val as {toDate: () => Date}).toDate === 'function'
  ) {
    return (val as {toDate: () => Date}).toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) {
    return val;
  }
  return fallback ?? new Date().toISOString();
}

function clampString(val: unknown, maxLen: number): string {
  return String(val ?? '').slice(0, maxLen);
}

function normalizeNotePayload(note: Note, uid: string) {
  const folder: NoteFolder = VALID_FOLDERS.includes(note.folder)
    ? note.folder
    : 'philosophy';
  const tags = Array.isArray(note.tags)
    ? note.tags
        .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
        .map((t) => t.trim().slice(0, 64))
        .slice(0, 20)
    : [];
  return {
    id: sanitizeDocId(note.id, 'note'),
    uid,
    title: clampString(note.title, 300),
    content: clampString(note.content, 100000),
    folder,
    tags,
    pinned: Boolean(note.pinned),
    archived: Boolean(note.archived),
    trashed: Boolean(note.trashed),
  };
}

function normalizeTaskPayload(task: TaskItem, uid: string) {
  const priority: TaskPriority = VALID_PRIORITIES.includes(task.priority)
    ? task.priority
    : 'medium';
  const status: TaskStatus = VALID_TASK_STATUSES.includes(task.status)
    ? task.status
    : 'pending';

  const base: Record<string, unknown> = {
    id: sanitizeDocId(task.id, 'task'),
    uid,
    title: clampString(task.title, 300) || 'Công việc mới',
    description: clampString(task.description, 10000),
    dueDate: clampString(task.dueDate, 32),
    priority,
    status,
  };
  if (task.sourceNoteId) base.sourceNoteId = sanitizeDocId(task.sourceNoteId, 'note');
  if (task.planId) base.planId = sanitizeDocId(task.planId, 'plan');
  if (task.linkedNoteId) base.linkedNoteId = sanitizeDocId(task.linkedNoteId, 'note');
  if (Array.isArray(task.attachmentMediaIds) && task.attachmentMediaIds.length > 0) {
    base.attachmentMediaIds = task.attachmentMediaIds
      .filter((m): m is string => typeof m === 'string' && m.length > 0)
      .slice(0, 20);
  }
  return base;
}

function normalizePlanPayload(plan: PlanItem, uid: string) {
  const priority: TaskPriority = VALID_PRIORITIES.includes(plan.priority)
    ? plan.priority
    : 'medium';
  const status: PlanStatus = VALID_PLAN_STATUSES.includes(plan.status)
    ? plan.status
    : 'planning';

  const base: Record<string, unknown> = {
    id: sanitizeDocId(plan.id, 'plan'),
    uid,
    title: clampString(plan.title, 300) || 'Kế hoạch mới',
    description: clampString(plan.description, 10000),
    startDate: clampString(plan.startDate, 32),
    endDate: clampString(plan.endDate, 32),
    priority,
    status,
  };
  if (plan.coverMediaId) base.coverMediaId = clampString(plan.coverMediaId, 128);
  if (plan.coverPresetUrl) base.coverPresetUrl = clampString(plan.coverPresetUrl, 512);
  if (plan.imageSuggestion) base.imageSuggestion = clampString(plan.imageSuggestion, 500);
  if (plan.sourceNoteId) base.sourceNoteId = sanitizeDocId(plan.sourceNoteId, 'note');
  return base;
}

function normalizeVisionBoardPayload(board: VisionBoard, uid: string) {
  const cards: VisionBoardCard[] = Array.isArray(board.cards)
    ? board.cards.slice(0, 60).map((c) => stripUndefinedDeep(c))
    : [];
  return {
    id: sanitizeDocId(board.id, 'vb'),
    uid,
    title: clampString(board.title, 200) || 'Vision Board',
    description: clampString(board.description, 2000),
    cards,
  };
}

function normalizeConversationPayload(conv: ChatConversation, uid: string) {
  const messages: ChatMessage[] = Array.isArray(conv.messages)
    ? conv.messages.slice(-150).map((m) => {
        const {streaming: _streaming, ...rest} = m;
        return stripUndefinedDeep({
          ...rest,
          text: clampString(m.text, 25000),
        });
      })
    : [];
  return {
    id: sanitizeDocId(conv.id, 'conv'),
    uid,
    title: clampString(conv.title, 200) || 'Cuộc trò chuyện mới',
    messages,
  };
}

function normalizeSettingsDoc(settings: AppSettings, uid: string) {
  const sanitizedProfile = stripUndefinedDeep({
    displayName: clampString(settings.profile.displayName || 'Personal User', 120),
    roleTitle: clampString(settings.profile.roleTitle || '', 80),
    email: clampString(settings.profile.email || '', 200),
    bio: clampString(settings.profile.bio || '', 280),
    showGreetingBanner: Boolean(settings.profile.showGreetingBanner),
    ...(settings.profile.avatarMediaId
      ? {avatarMediaId: clampString(settings.profile.avatarMediaId, 128)}
      : {}),
  });

  const a = {...DEFAULT_APP_SETTINGS.appearance, ...settings.appearance};
  const c = {...DEFAULT_APP_SETTINGS.chatbot, ...settings.chatbot};
  const p = {...DEFAULT_APP_SETTINGS.planner, ...settings.planner};
  const m = {...DEFAULT_APP_SETTINGS.music, ...settings.music};
  const n = {...DEFAULT_APP_SETTINGS.notifications, ...settings.notifications};
  const pr = {...DEFAULT_APP_SETTINGS.privacy, ...settings.privacy};

  return {
    uid,
    version: Math.min(100, Math.max(1, Math.round(Number(settings.version) || 1))),
    profile: sanitizedProfile,
    appearance: stripUndefinedDeep({
      themeMode: a.themeMode,
      accentColor: a.accentColor,
      backgroundStyle: a.backgroundStyle,
      animateBackground: Boolean(a.animateBackground),
      glassOpacity: Number(a.glassOpacity) || DEFAULT_APP_SETTINGS.appearance.glassOpacity,
      glassBlur: a.glassBlur,
      fontFamily: a.fontFamily,
      fontSizeScale: a.fontSizeScale,
      sidebarLayout: a.sidebarLayout,
      sidebarPosition: a.sidebarPosition,
    }),
    chatbot: stripUndefinedDeep({
      assistantEnabled: Boolean(c.assistantEnabled),
      language: c.language,
      responseStyle: c.responseStyle,
      allowNoteAccess: Boolean(c.allowNoteAccess),
      excludeArchivedNotes: Boolean(c.excludeArchivedNotes),
      excludeSensitiveTaggedNotes: Boolean(c.excludeSensitiveTaggedNotes),
    }),
    planner: stripUndefinedDeep({
      defaultView: p.defaultView,
      weekStartsOn: p.weekStartsOn,
      dateFormat: p.dateFormat,
      defaultPriority: p.defaultPriority,
      deadlineReminderDays: p.deadlineReminderDays,
      showCoverImages: Boolean(p.showCoverImages),
      defaultPlanDetailView: p.defaultPlanDetailView,
      compactTaskCards: Boolean(p.compactTaskCards),
    }),
    music: stripUndefinedDeep({
      enabled: Boolean(m.enabled),
      defaultVolume: Number(m.defaultVolume) || DEFAULT_APP_SETTINGS.music.defaultVolume,
      favoriteGenre: m.favoriteGenre,
      repeat: Boolean(m.repeat),
      shuffle: Boolean(m.shuffle),
      rememberState: Boolean(m.rememberState),
      allowAutoPlay: Boolean(m.allowAutoPlay),
    }),
    notifications: stripUndefinedDeep({
      upcomingTasks: Boolean(n.upcomingTasks),
      overdueTasks: Boolean(n.overdueTasks),
      taskCompleted: Boolean(n.taskCompleted),
      aiStatusAlerts: Boolean(n.aiStatusAlerts),
    }),
    privacy: stripUndefinedDeep({
      shareNotesWithAi: Boolean(pr.shareNotesWithAi),
      maskSensitivePreview: Boolean(pr.maskSensitivePreview),
      appLockEnabled: Boolean(pr.appLockEnabled),
      appLockHash: pr.appLockHash ?? null,
      appLockSalt: pr.appLockSalt ?? null,
      autoLockMinutes: pr.autoLockMinutes,
    }),
  };
}

function normalizeMusicPrefsDoc(prefs: MusicPreferences, uid: string) {
  const genre: MusicGenre = VALID_GENRES.includes(prefs.genre) ? prefs.genre : 'ambient';
  const volume = Math.min(1, Math.max(0, Number(prefs.volume) || 0.45));
  return {
    uid,
    enabled: Boolean(prefs.enabled),
    genre,
    volume,
    muted: Boolean(prefs.muted),
    repeat: Boolean(prefs.repeat),
    shuffle: Boolean(prefs.shuffle),
    minimized: Boolean(prefs.minimized),
  };
}

function mapDocToNote(id: string, data: DocumentData): Note {
  const now = new Date().toISOString();
  return {
    id: typeof data.id === 'string' ? data.id : id,
    title: typeof data.title === 'string' ? data.title : '',
    content: typeof data.content === 'string' ? data.content : '',
    folder: VALID_FOLDERS.includes(data.folder) ? data.folder : 'philosophy',
    tags: Array.isArray(data.tags) ? data.tags.filter((t): t is string => typeof t === 'string') : [],
    pinned: Boolean(data.pinned),
    archived: Boolean(data.archived),
    trashed: Boolean(data.trashed),
    createdAt: toIsoString(data.createdAt, now),
    updatedAt: toIsoString(data.updatedAt, now),
  };
}

function mapDocToTask(id: string, data: DocumentData): TaskItem {
  const now = new Date().toISOString();
  return {
    id: typeof data.id === 'string' ? data.id : id,
    title: typeof data.title === 'string' ? data.title : '',
    description: typeof data.description === 'string' ? data.description : '',
    dueDate: typeof data.dueDate === 'string' ? data.dueDate : '',
    priority: VALID_PRIORITIES.includes(data.priority) ? data.priority : 'medium',
    status: VALID_TASK_STATUSES.includes(data.status) ? data.status : 'pending',
    sourceNoteId: typeof data.sourceNoteId === 'string' ? data.sourceNoteId : undefined,
    planId: typeof data.planId === 'string' ? data.planId : undefined,
    linkedNoteId: typeof data.linkedNoteId === 'string' ? data.linkedNoteId : undefined,
    attachmentMediaIds: Array.isArray(data.attachmentMediaIds)
      ? data.attachmentMediaIds.filter((x): x is string => typeof x === 'string')
      : undefined,
    createdAt: toIsoString(data.createdAt, now),
    updatedAt: toIsoString(data.updatedAt, now),
  };
}

function mapDocToPlan(id: string, data: DocumentData): PlanItem {
  const now = new Date().toISOString();
  return {
    id: typeof data.id === 'string' ? data.id : id,
    title: typeof data.title === 'string' ? data.title : '',
    description: typeof data.description === 'string' ? data.description : '',
    coverMediaId: typeof data.coverMediaId === 'string' ? data.coverMediaId : undefined,
    coverPresetUrl: typeof data.coverPresetUrl === 'string' ? data.coverPresetUrl : undefined,
    imageSuggestion: typeof data.imageSuggestion === 'string' ? data.imageSuggestion : undefined,
    sourceNoteId: typeof data.sourceNoteId === 'string' ? data.sourceNoteId : undefined,
    startDate: typeof data.startDate === 'string' ? data.startDate : '',
    endDate: typeof data.endDate === 'string' ? data.endDate : '',
    priority: VALID_PRIORITIES.includes(data.priority) ? data.priority : 'medium',
    status: VALID_PLAN_STATUSES.includes(data.status) ? data.status : 'planning',
    createdAt: toIsoString(data.createdAt, now),
    updatedAt: toIsoString(data.updatedAt, now),
  };
}

function mapDocToVisionBoard(id: string, data: DocumentData): VisionBoard {
  const now = new Date().toISOString();
  return {
    id: typeof data.id === 'string' ? data.id : id,
    title: typeof data.title === 'string' ? data.title : 'Vision Board',
    description: typeof data.description === 'string' ? data.description : '',
    cards: Array.isArray(data.cards) ? (data.cards as VisionBoardCard[]) : [],
    createdAt: toIsoString(data.createdAt, now),
    updatedAt: toIsoString(data.updatedAt, now),
  };
}

function mapDocToConversation(id: string, data: DocumentData): ChatConversation {
  const now = new Date().toISOString();
  return {
    id: typeof data.id === 'string' ? data.id : id,
    title: typeof data.title === 'string' ? data.title : 'Cuộc trò chuyện mới',
    messages: Array.isArray(data.messages) ? (data.messages as ChatMessage[]) : [],
    updatedAt: toIsoString(data.updatedAt, now),
  };
}

export async function ensureUserAccountInitialized(
  user: User,
  localThemeFallback?: 'light' | 'dark',
): Promise<{
  accountProfile: UserAccountProfile;
  settings: AppSettings;
  musicPrefs: MusicPreferences;
  seededIds: {
    notes: string[];
    tasks: string[];
    plans: string[];
    visionBoards: string[];
    conversations: string[];
  };
}> {
  const uid = user.uid;
  const rootPath = `users/${uid}`;
  const rootRef = doc(db, 'users', uid);
  const profileRef = doc(db, 'users', uid, 'private', 'profile');
  const settingsRef = doc(db, 'users', uid, 'private', 'settings');
  const musicRef = doc(db, 'users', uid, 'private', 'musicPrefs');

  const nowIso = new Date().toISOString();
  const googleDisplayName =
    clampString(user.displayName || user.email?.split('@')[0] || 'Personal User', 120);
  const googleEmail = clampString(user.email || '', 200);
  const googlePhotoURL = clampString(user.photoURL || '', 1024);
  const creationTime = clampString(user.metadata.creationTime || nowIso, 64);
  const lastSignInTime = clampString(user.metadata.lastSignInTime || nowIso, 64);

  let rootSnap;
  try {
    rootSnap = await getDoc(rootRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, rootPath);
  }

  if (!rootSnap.exists()) {
    try {
      await setDoc(rootRef, {
        uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, rootPath);
    }

    const accountProfile: UserAccountProfile = {
      uid,
      displayName: googleDisplayName,
      email: googleEmail,
      photoURL: googlePhotoURL,
      registeredAt: creationTime,
      lastLoginAt: lastSignInTime,
    };

    try {
      await setDoc(profileRef, {
        ...accountProfile,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${rootPath}/private/profile`);
    }

    // Only import pre-auth localStorage data for the very first user on this browser
    let migratedUid: string | null = null;
    try {
      migratedUid = window.localStorage.getItem(MIGRATED_UID_KEY);
    } catch {
      migratedUid = null;
    }

    const shouldImportLocalPreAuth = !migratedUid;
    const baseSettings = shouldImportLocalPreAuth
      ? loadAppSettings(localThemeFallback)
      : {
          ...DEFAULT_APP_SETTINGS,
          appearance: {
            ...DEFAULT_APP_SETTINGS.appearance,
            themeMode: localThemeFallback ?? DEFAULT_APP_SETTINGS.appearance.themeMode,
          },
        };

    const initialSettings: AppSettings = {
      ...baseSettings,
      updatedAt: nowIso,
      profile: {
        ...baseSettings.profile,
        displayName:
          baseSettings.profile.displayName &&
          baseSettings.profile.displayName !== 'Personal Workspace'
            ? baseSettings.profile.displayName
            : googleDisplayName,
        email: baseSettings.profile.email || googleEmail,
      },
    };

    const initialMusicPrefs: MusicPreferences = shouldImportLocalPreAuth
      ? loadMusicPreferences()
      : {...DEFAULT_MUSIC_PREFS};

    try {
      await setDoc(settingsRef, {
        ...normalizeSettingsDoc(initialSettings, uid),
        updatedAt: serverTimestamp(),
      });
      await setDoc(musicRef, {
        ...normalizeMusicPrefsDoc(initialMusicPrefs, uid),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `${rootPath}/private/settings`);
    }

    const initialNotes = shouldImportLocalPreAuth ? loadInitialNotes() : SEED_NOTES;
    const initialTasks = shouldImportLocalPreAuth ? loadTasks() : SEED_TASKS;
    const initialPlans = shouldImportLocalPreAuth ? loadPlans() : [];
    const initialBoards = shouldImportLocalPreAuth ? loadVisionBoards() : [];
    const initialConvs = shouldImportLocalPreAuth ? loadConversations() : [];

    const seededIds = {
      notes: [] as string[],
      tasks: [] as string[],
      plans: [] as string[],
      visionBoards: [] as string[],
      conversations: [] as string[],
    };

    // Commit initial collections in safe batches (< 400 writes per batch)
    const batch = writeBatch(db);
    let ops = 0;

    for (const note of initialNotes.slice(0, 100)) {
      const payload = normalizeNotePayload(note, uid);
      seededIds.notes.push(payload.id);
      batch.set(doc(db, 'users', uid, 'notes', payload.id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      ops += 1;
    }

    for (const task of initialTasks.slice(0, 100)) {
      const payload = normalizeTaskPayload(task, uid);
      seededIds.tasks.push(String(payload.id));
      batch.set(doc(db, 'users', uid, 'tasks', String(payload.id)), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      ops += 1;
    }

    for (const plan of initialPlans.slice(0, 50)) {
      const payload = normalizePlanPayload(plan, uid);
      seededIds.plans.push(String(payload.id));
      batch.set(doc(db, 'users', uid, 'plans', String(payload.id)), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      ops += 1;
    }

    for (const board of initialBoards.slice(0, 30)) {
      const payload = normalizeVisionBoardPayload(board, uid);
      seededIds.visionBoards.push(payload.id);
      batch.set(doc(db, 'users', uid, 'visionBoards', payload.id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      ops += 1;
    }

    for (const conv of initialConvs.slice(0, 30)) {
      const payload = normalizeConversationPayload(conv, uid);
      seededIds.conversations.push(payload.id);
      batch.set(doc(db, 'users', uid, 'conversations', payload.id), {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      ops += 1;
    }

    if (ops > 0) {
      try {
        await batch.commit();
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, `${rootPath}/initial-seed`);
      }
    }

    if (shouldImportLocalPreAuth) {
      try {
        window.localStorage.setItem(MIGRATED_UID_KEY, uid);
      } catch {
        // Ignore storage error
      }
    }

    return {
      accountProfile,
      settings: initialSettings,
      musicPrefs: initialMusicPrefs,
      seededIds,
    };
  }

  // Returning user: load private profile, settings, and music preferences
  try {
    const [profileSnap, settingsSnap, musicSnap] = await Promise.all([
      getDoc(profileRef),
      getDoc(settingsRef),
      getDoc(musicRef),
    ]);

    const existingProfileData = profileSnap.exists() ? profileSnap.data() : null;
    const accountProfile: UserAccountProfile = {
      uid,
      displayName: googleDisplayName || existingProfileData?.displayName || 'Personal User',
      email: googleEmail || existingProfileData?.email || '',
      photoURL: googlePhotoURL || existingProfileData?.photoURL || '',
      registeredAt:
        typeof existingProfileData?.registeredAt === 'string' &&
        existingProfileData.registeredAt
          ? existingProfileData.registeredAt
          : creationTime,
      lastLoginAt: lastSignInTime,
    };

    if (profileSnap.exists()) {
      await updateDoc(profileRef, {
        displayName: accountProfile.displayName,
        email: accountProfile.email,
        photoURL: accountProfile.photoURL,
        registeredAt: accountProfile.registeredAt,
        lastLoginAt: accountProfile.lastLoginAt,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(profileRef, {
        ...accountProfile,
        updatedAt: serverTimestamp(),
      });
    }

    let settings: AppSettings;
    if (settingsSnap.exists()) {
      const sData = settingsSnap.data();
      settings = {
        version: Number(sData.version) || 1,
        updatedAt: toIsoString(sData.updatedAt, nowIso),
        profile: {...DEFAULT_APP_SETTINGS.profile, ...(sData.profile ?? {})},
        appearance: {...DEFAULT_APP_SETTINGS.appearance, ...(sData.appearance ?? {})},
        chatbot: {...DEFAULT_APP_SETTINGS.chatbot, ...(sData.chatbot ?? {})},
        planner: {...DEFAULT_APP_SETTINGS.planner, ...(sData.planner ?? {})},
        music: {...DEFAULT_APP_SETTINGS.music, ...(sData.music ?? {})},
        notifications: {
          ...DEFAULT_APP_SETTINGS.notifications,
          ...(sData.notifications ?? {}),
        },
        privacy: {...DEFAULT_APP_SETTINGS.privacy, ...(sData.privacy ?? {})},
      };
    } else {
      settings = {
        ...DEFAULT_APP_SETTINGS,
        updatedAt: nowIso,
        profile: {
          ...DEFAULT_APP_SETTINGS.profile,
          displayName: googleDisplayName,
          email: googleEmail,
        },
      };
      await setDoc(settingsRef, {
        ...normalizeSettingsDoc(settings, uid),
        updatedAt: serverTimestamp(),
      });
    }

    let musicPrefs: MusicPreferences;
    if (musicSnap.exists()) {
      const mData = musicSnap.data();
      musicPrefs = {
        enabled: typeof mData.enabled === 'boolean' ? mData.enabled : DEFAULT_MUSIC_PREFS.enabled,
        genre: VALID_GENRES.includes(mData.genre) ? mData.genre : DEFAULT_MUSIC_PREFS.genre,
        volume: typeof mData.volume === 'number' ? mData.volume : DEFAULT_MUSIC_PREFS.volume,
        muted: Boolean(mData.muted),
        repeat: typeof mData.repeat === 'boolean' ? mData.repeat : DEFAULT_MUSIC_PREFS.repeat,
        shuffle: Boolean(mData.shuffle),
        minimized:
          typeof mData.minimized === 'boolean' ? mData.minimized : DEFAULT_MUSIC_PREFS.minimized,
      };
    } else {
      musicPrefs = {...DEFAULT_MUSIC_PREFS};
      await setDoc(musicRef, {
        ...normalizeMusicPrefsDoc(musicPrefs, uid),
        updatedAt: serverTimestamp(),
      });
    }

    return {
      accountProfile,
      settings,
      musicPrefs,
      seededIds: {
        notes: [],
        tasks: [],
        plans: [],
        visionBoards: [],
        conversations: [],
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `${rootPath}/private`);
  }
}

export async function saveUserSettingsToFirestore(
  uid: string,
  settings: AppSettings,
): Promise<void> {
  const path = `users/${uid}/private/settings`;
  const ref = doc(db, 'users', uid, 'private', 'settings');
  const payload = normalizeSettingsDoc(settings, uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const {uid: _uid, ...mutable} = payload;
      await updateDoc(ref, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveUserMusicPrefsToFirestore(
  uid: string,
  prefs: MusicPreferences,
): Promise<void> {
  const path = `users/${uid}/private/musicPrefs`;
  const ref = doc(db, 'users', uid, 'private', 'musicPrefs');
  const payload = normalizeMusicPrefsDoc(prefs, uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const {uid: _uid, ...mutable} = payload;
      await updateDoc(ref, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserNotes(
  uid: string,
  onData: (notes: Note[], ids: Set<string>) => void,
  onError: (err: Error) => void,
) {
  const path = `users/${uid}/notes`;
  const q = query(
    collection(db, 'users', uid, 'notes'),
    where('uid', '==', uid),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const ids = new Set<string>();
      const items = snapshot.docs.map((d) => {
        ids.add(d.id);
        return mapDocToNote(d.id, d.data());
      });
      onData(items, ids);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeUserTasks(
  uid: string,
  onData: (tasks: TaskItem[], ids: Set<string>) => void,
  onError: (err: Error) => void,
) {
  const path = `users/${uid}/tasks`;
  const q = query(
    collection(db, 'users', uid, 'tasks'),
    where('uid', '==', uid),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const ids = new Set<string>();
      const items = snapshot.docs.map((d) => {
        ids.add(d.id);
        return mapDocToTask(d.id, d.data());
      });
      onData(items, ids);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeUserPlans(
  uid: string,
  onData: (plans: PlanItem[], ids: Set<string>) => void,
  onError: (err: Error) => void,
) {
  const path = `users/${uid}/plans`;
  const q = query(
    collection(db, 'users', uid, 'plans'),
    where('uid', '==', uid),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const ids = new Set<string>();
      const items = snapshot.docs.map((d) => {
        ids.add(d.id);
        return mapDocToPlan(d.id, d.data());
      });
      onData(items, ids);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeUserVisionBoards(
  uid: string,
  onData: (boards: VisionBoard[], ids: Set<string>) => void,
  onError: (err: Error) => void,
) {
  const path = `users/${uid}/visionBoards`;
  const q = query(
    collection(db, 'users', uid, 'visionBoards'),
    where('uid', '==', uid),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const ids = new Set<string>();
      const items = snapshot.docs.map((d) => {
        ids.add(d.id);
        return mapDocToVisionBoard(d.id, d.data());
      });
      onData(items, ids);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeUserConversations(
  uid: string,
  onData: (conversations: ChatConversation[], ids: Set<string>) => void,
  onError: (err: Error) => void,
) {
  const path = `users/${uid}/conversations`;
  const q = query(
    collection(db, 'users', uid, 'conversations'),
    where('uid', '==', uid),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const ids = new Set<string>();
      const items = snapshot.docs.map((d) => {
        ids.add(d.id);
        return mapDocToConversation(d.id, d.data());
      });
      onData(items, ids);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function upsertUserNote(
  uid: string,
  note: Note,
  knownIds: Set<string>,
): Promise<void> {
  const payload = normalizeNotePayload(note, uid);
  const path = `users/${uid}/notes/${payload.id}`;
  const ref = doc(db, 'users', uid, 'notes', payload.id);
  try {
    let exists = knownIds.has(payload.id);
    if (!exists) {
      const snap = await getDoc(ref);
      exists = snap.exists();
    }
    if (exists) {
      const {id: _id, uid: _uid, ...mutable} = payload;
      await updateDoc(ref, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    knownIds.add(payload.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserNote(
  uid: string,
  noteId: string,
  knownIds: Set<string>,
): Promise<void> {
  const id = sanitizeDocId(noteId, 'note');
  const path = `users/${uid}/notes/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'notes', id));
    knownIds.delete(id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertUserTask(
  uid: string,
  task: TaskItem,
  knownIds: Set<string>,
): Promise<void> {
  const payload = normalizeTaskPayload(task, uid);
  const id = String(payload.id);
  const path = `users/${uid}/tasks/${id}`;
  const ref = doc(db, 'users', uid, 'tasks', id);
  try {
    let exists = knownIds.has(id);
    if (!exists) {
      const snap = await getDoc(ref);
      exists = snap.exists();
    }
    if (exists) {
      const {id: _id, uid: _uid, ...mutable} = payload;
      await updateDoc(ref, {
        ...mutable,
        ...(!task.sourceNoteId ? {sourceNoteId: deleteField()} : {}),
        ...(!task.planId ? {planId: deleteField()} : {}),
        ...(!task.linkedNoteId ? {linkedNoteId: deleteField()} : {}),
        ...(!task.attachmentMediaIds || task.attachmentMediaIds.length === 0
          ? {attachmentMediaIds: deleteField()}
          : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    knownIds.add(id);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserTasks(
  uid: string,
  taskIds: string[],
  knownIds: Set<string>,
): Promise<void> {
  if (taskIds.length === 0) return;
  const path = `users/${uid}/tasks`;
  try {
    const batch = writeBatch(db);
    taskIds.forEach((rawId) => {
      const id = sanitizeDocId(rawId, 'task');
      batch.delete(doc(db, 'users', uid, 'tasks', id));
      knownIds.delete(id);
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertUserPlan(
  uid: string,
  plan: PlanItem,
  knownIds: Set<string>,
): Promise<void> {
  const payload = normalizePlanPayload(plan, uid);
  const id = String(payload.id);
  const path = `users/${uid}/plans/${id}`;
  const ref = doc(db, 'users', uid, 'plans', id);
  try {
    let exists = knownIds.has(id);
    if (!exists) {
      const snap = await getDoc(ref);
      exists = snap.exists();
    }
    if (exists) {
      const {id: _id, uid: _uid, ...mutable} = payload;
      await updateDoc(ref, {
        ...mutable,
        ...(!plan.coverMediaId ? {coverMediaId: deleteField()} : {}),
        ...(!plan.coverPresetUrl ? {coverPresetUrl: deleteField()} : {}),
        ...(!plan.imageSuggestion ? {imageSuggestion: deleteField()} : {}),
        ...(!plan.sourceNoteId ? {sourceNoteId: deleteField()} : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    knownIds.add(id);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserPlan(
  uid: string,
  planId: string,
  knownIds: Set<string>,
): Promise<void> {
  const id = sanitizeDocId(planId, 'plan');
  const path = `users/${uid}/plans/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'plans', id));
    knownIds.delete(id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertUserVisionBoard(
  uid: string,
  board: VisionBoard,
  knownIds: Set<string>,
): Promise<void> {
  const payload = normalizeVisionBoardPayload(board, uid);
  const path = `users/${uid}/visionBoards/${payload.id}`;
  const ref = doc(db, 'users', uid, 'visionBoards', payload.id);
  try {
    let exists = knownIds.has(payload.id);
    if (!exists) {
      const snap = await getDoc(ref);
      exists = snap.exists();
    }
    if (exists) {
      const {id: _id, uid: _uid, ...mutable} = payload;
      await updateDoc(ref, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    knownIds.add(payload.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserVisionBoard(
  uid: string,
  boardId: string,
  knownIds: Set<string>,
): Promise<void> {
  const id = sanitizeDocId(boardId, 'vb');
  const path = `users/${uid}/visionBoards/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'visionBoards', id));
    knownIds.delete(id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function upsertUserConversation(
  uid: string,
  conv: ChatConversation,
  knownIds: Set<string>,
): Promise<void> {
  const payload = normalizeConversationPayload(conv, uid);
  const path = `users/${uid}/conversations/${payload.id}`;
  const ref = doc(db, 'users', uid, 'conversations', payload.id);
  try {
    let exists = knownIds.has(payload.id);
    if (!exists) {
      const snap = await getDoc(ref);
      exists = snap.exists();
    }
    if (exists) {
      const {id: _id, uid: _uid, ...mutable} = payload;
      await updateDoc(ref, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    knownIds.add(payload.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteUserConversation(
  uid: string,
  convId: string,
  knownIds: Set<string>,
): Promise<void> {
  const id = sanitizeDocId(convId, 'conv');
  const path = `users/${uid}/conversations/${id}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'conversations', id));
    knownIds.delete(id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function clearAllUserConversations(
  uid: string,
  knownIds: Set<string>,
): Promise<void> {
  const path = `users/${uid}/conversations`;
  try {
    const snap = await getDocs(
      query(collection(db, 'users', uid, 'conversations'), where('uid', '==', uid), limit(200)),
    );
    if (!snap.empty) {
      const batch = writeBatch(db);
      snap.docs.forEach((d) => {
        batch.delete(d.ref);
        knownIds.delete(d.id);
      });
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAllUserFirestoreData(uid: string): Promise<void> {
  const subcollections = [
    'notes',
    'tasks',
    'plans',
    'visionBoards',
    'conversations',
    'notebooks',
    'notebookSources',
    'syncHistory',
  ] as const;

  try {
    // Delete nested aiMessages before deleting parent aiConversations
    const aiConvSnap = await getDocs(
      query(collection(db, 'users', uid, 'aiConversations'), where('uid', '==', uid), limit(200)),
    );
    for (const convDoc of aiConvSnap.docs) {
      const msgSnap = await getDocs(
        query(
          collection(db, 'users', uid, 'aiConversations', convDoc.id, 'aiMessages'),
          where('uid', '==', uid),
          limit(200),
        ),
      );
      if (!msgSnap.empty) {
        const msgBatch = writeBatch(db);
        msgSnap.docs.forEach((m) => msgBatch.delete(m.ref));
        await msgBatch.commit();
      }
      await deleteDoc(convDoc.ref);
    }

    for (const sub of subcollections) {
      const snap = await getDocs(
        query(collection(db, 'users', uid, sub), where('uid', '==', uid), limit(200)),
      );
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
    }

    const privateBatch = writeBatch(db);
    privateBatch.delete(doc(db, 'users', uid, 'private', 'profile'));
    privateBatch.delete(doc(db, 'users', uid, 'private', 'settings'));
    privateBatch.delete(doc(db, 'users', uid, 'private', 'musicPrefs'));
    privateBatch.delete(doc(db, 'users', uid));
    await privateBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

// ---------------- Google NotebookLM Firestore Persistence ----------------

const VALID_SYNC_STATUSES: NotebookSyncStatus[] = [
  'idle',
  'syncing',
  'success',
  'partial',
  'failed',
];
const VALID_SOURCE_STATES: NotebookSourceState[] = [
  'PROCESSING',
  'ACTIVE',
  'FAILED',
  'DELETING',
  'UNKNOWN',
];

function mapDocToNotebook(id: string, data: DocumentData): NotebookRecord {
  const now = new Date().toISOString();
  return {
    id: typeof data.id === 'string' ? data.id : id,
    notebookId: typeof data.notebookId === 'string' ? data.notebookId : id,
    displayName: typeof data.displayName === 'string' ? data.displayName : 'NotebookLM',
    isDefault: Boolean(data.isDefault),
    autoSync: Boolean(data.autoSync),
    lastSyncStatus: VALID_SYNC_STATUSES.includes(data.lastSyncStatus)
      ? data.lastSyncStatus
      : 'idle',
    lastSyncError: typeof data.lastSyncError === 'string' ? data.lastSyncError : undefined,
    lastSyncedAt: typeof data.lastSyncedAt === 'string' ? data.lastSyncedAt : undefined,
    remoteCreateTime:
      typeof data.remoteCreateTime === 'string' ? data.remoteCreateTime : undefined,
    createdAt: toIsoString(data.createdAt, now),
    updatedAt: toIsoString(data.updatedAt, now),
  };
}

function mapDocToNotebookSource(id: string, data: DocumentData): NotebookSourceRecord {
  const now = new Date().toISOString();
  return {
    id: typeof data.id === 'string' ? data.id : id,
    notebookId: typeof data.notebookId === 'string' ? data.notebookId : '',
    sourceId: typeof data.sourceId === 'string' ? data.sourceId : '',
    noteId: typeof data.noteId === 'string' ? data.noteId : undefined,
    displayName: typeof data.displayName === 'string' ? data.displayName : 'Source',
    state: VALID_SOURCE_STATES.includes(data.state) ? data.state : 'UNKNOWN',
    contentHash: typeof data.contentHash === 'string' ? data.contentHash : undefined,
    originalUrl: typeof data.originalUrl === 'string' ? data.originalUrl : undefined,
    errorMessage: typeof data.errorMessage === 'string' ? data.errorMessage : undefined,
    remoteMissing: Boolean(data.remoteMissing),
    remoteCreateTime:
      typeof data.remoteCreateTime === 'string' ? data.remoteCreateTime : undefined,
    lastSyncedAt: typeof data.lastSyncedAt === 'string' ? data.lastSyncedAt : undefined,
    createdAt: toIsoString(data.createdAt, now),
    updatedAt: toIsoString(data.updatedAt, now),
  };
}

function mapDocToSyncHistory(id: string, data: DocumentData): NotebookSyncHistoryRecord {
  const now = new Date().toISOString();
  const direction =
    data.direction === 'app_to_notebook' ||
    data.direction === 'notebook_to_app' ||
    data.direction === 'bidirectional'
      ? data.direction
      : 'bidirectional';
  const status =
    data.status === 'queued' ||
    data.status === 'processing' ||
    data.status === 'success' ||
    data.status === 'failed'
      ? data.status
      : 'success';
  return {
    id: typeof data.id === 'string' ? data.id : id,
    notebookId: typeof data.notebookId === 'string' ? data.notebookId : '',
    noteId: typeof data.noteId === 'string' ? data.noteId : undefined,
    sourceId: typeof data.sourceId === 'string' ? data.sourceId : undefined,
    direction,
    action: typeof data.action === 'string' ? data.action : 'sync',
    status,
    message: typeof data.message === 'string' ? data.message : '',
    retryable: Boolean(data.retryable),
    createdAt: toIsoString(data.createdAt, now),
    updatedAt: toIsoString(data.updatedAt, now),
  };
}

function mapDocToAiNotebookConv(id: string, data: DocumentData): NotebookAiConversation {
  const now = new Date().toISOString();
  return {
    id: typeof data.id === 'string' ? data.id : id,
    title: typeof data.title === 'string' ? data.title : 'Hỏi đáp NotebookLM',
    mode: data.mode === 'summarize' ? 'summarize' : 'ask',
    notebookId: typeof data.notebookId === 'string' ? data.notebookId : undefined,
    folderFilter: typeof data.folderFilter === 'string' ? data.folderFilter : undefined,
    tagFilter: typeof data.tagFilter === 'string' ? data.tagFilter : undefined,
    createdAt: toIsoString(data.createdAt, now),
    updatedAt: toIsoString(data.updatedAt, now),
  };
}

function mapDocToAiNotebookMessage(id: string, data: DocumentData): NotebookAiMessage {
  const now = new Date().toISOString();
  return {
    id: typeof data.id === 'string' ? data.id : id,
    conversationId: typeof data.conversationId === 'string' ? data.conversationId : '',
    role: data.role === 'user' ? 'user' : 'assistant',
    content: typeof data.content === 'string' ? data.content : '',
    citedNotes: Array.isArray(data.citedNotes) ? (data.citedNotes as AiCitedNote[]) : [],
    modelUsed: typeof data.modelUsed === 'string' ? data.modelUsed : undefined,
    createdAt: toIsoString(data.createdAt, now),
    updatedAt: toIsoString(data.updatedAt, now),
  };
}

export function subscribeUserNotebooks(
  uid: string,
  onData: (notebooks: NotebookRecord[], ids: Set<string>) => void,
  onError: (err: Error) => void,
) {
  const path = `users/${uid}/notebooks`;
  const q = query(collection(db, 'users', uid, 'notebooks'), where('uid', '==', uid), limit(100));
  return onSnapshot(
    q,
    (snapshot) => {
      const ids = new Set<string>();
      const items = snapshot.docs.map((d) => {
        ids.add(d.id);
        return mapDocToNotebook(d.id, d.data());
      });
      onData(items, ids);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeUserNotebookSources(
  uid: string,
  onData: (sources: NotebookSourceRecord[], ids: Set<string>) => void,
  onError: (err: Error) => void,
) {
  const path = `users/${uid}/notebookSources`;
  const q = query(
    collection(db, 'users', uid, 'notebookSources'),
    where('uid', '==', uid),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const ids = new Set<string>();
      const items = snapshot.docs.map((d) => {
        ids.add(d.id);
        return mapDocToNotebookSource(d.id, d.data());
      });
      onData(items, ids);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeUserSyncHistory(
  uid: string,
  onData: (entries: NotebookSyncHistoryRecord[], ids: Set<string>) => void,
  onError: (err: Error) => void,
) {
  const path = `users/${uid}/syncHistory`;
  const q = query(
    collection(db, 'users', uid, 'syncHistory'),
    where('uid', '==', uid),
    limit(150),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const ids = new Set<string>();
      const items = snapshot.docs.map((d) => {
        ids.add(d.id);
        return mapDocToSyncHistory(d.id, d.data());
      });
      onData(items, ids);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeUserAiNotebookConversations(
  uid: string,
  onData: (conversations: NotebookAiConversation[], ids: Set<string>) => void,
  onError: (err: Error) => void,
) {
  const path = `users/${uid}/aiConversations`;
  const q = query(
    collection(db, 'users', uid, 'aiConversations'),
    where('uid', '==', uid),
    limit(100),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const ids = new Set<string>();
      const items = snapshot.docs.map((d) => {
        ids.add(d.id);
        return mapDocToAiNotebookConv(d.id, d.data());
      });
      onData(items, ids);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeUserAiNotebookMessages(
  uid: string,
  conversationId: string,
  onData: (messages: NotebookAiMessage[]) => void,
  onError: (err: Error) => void,
) {
  const safeConvId = sanitizeDocId(conversationId, 'aiconv');
  const path = `users/${uid}/aiConversations/${safeConvId}/aiMessages`;
  const q = query(
    collection(db, 'users', uid, 'aiConversations', safeConvId, 'aiMessages'),
    where('uid', '==', uid),
    limit(200),
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items = snapshot.docs
        .map((d) => mapDocToAiNotebookMessage(d.id, d.data()))
        .sort(
          (a, b) =>
            new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
        );
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function upsertUserNotebook(
  uid: string,
  nb: Omit<NotebookRecord, 'createdAt' | 'updatedAt'> & {id?: string},
  knownIds: Set<string>,
): Promise<void> {
  const docId = sanitizeDocId(nb.id || nb.notebookId, 'nb');
  const path = `users/${uid}/notebooks/${docId}`;
  const ref = doc(db, 'users', uid, 'notebooks', docId);
  const lastSyncStatus: NotebookSyncStatus = VALID_SYNC_STATUSES.includes(nb.lastSyncStatus)
    ? nb.lastSyncStatus
    : 'idle';

  const basePayload: Record<string, unknown> = {
    id: docId,
    uid,
    notebookId: clampString(nb.notebookId, 160),
    displayName: clampString(nb.displayName || 'NotebookLM', 300),
    isDefault: Boolean(nb.isDefault),
    autoSync: Boolean(nb.autoSync),
    lastSyncStatus,
  };
  if (nb.lastSyncError) basePayload.lastSyncError = clampString(nb.lastSyncError, 1000);
  if (nb.lastSyncedAt) basePayload.lastSyncedAt = clampString(nb.lastSyncedAt, 64);
  if (nb.remoteCreateTime) basePayload.remoteCreateTime = clampString(nb.remoteCreateTime, 64);

  try {
    let exists = knownIds.has(docId);
    if (!exists) {
      const snap = await getDoc(ref);
      exists = snap.exists();
    }
    if (exists) {
      const {id: _id, uid: _uid, notebookId: _nbId, ...mutable} = basePayload;
      await updateDoc(ref, {
        ...mutable,
        ...(!nb.lastSyncError ? {lastSyncError: deleteField()} : {}),
        ...(!nb.lastSyncedAt ? {lastSyncedAt: deleteField()} : {}),
        ...(!nb.remoteCreateTime ? {remoteCreateTime: deleteField()} : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...basePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    knownIds.add(docId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setDefaultUserNotebook(
  uid: string,
  targetNotebookId: string,
  allNotebooks: NotebookRecord[],
  knownIds: Set<string>,
): Promise<void> {
  const targetDocId = sanitizeDocId(targetNotebookId, 'nb');
  try {
    for (const nb of allNotebooks) {
      const shouldBeDefault = nb.id === targetDocId || nb.notebookId === targetNotebookId;
      if (nb.isDefault !== shouldBeDefault) {
        await upsertUserNotebook(uid, {...nb, isDefault: shouldBeDefault}, knownIds);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}/notebooks/${targetDocId}`);
  }
}

export async function upsertUserNotebookSource(
  uid: string,
  src: Omit<NotebookSourceRecord, 'createdAt' | 'updatedAt'>,
  knownIds: Set<string>,
): Promise<void> {
  const docId = sanitizeDocId(src.id, 'nsrc');
  const path = `users/${uid}/notebookSources/${docId}`;
  const ref = doc(db, 'users', uid, 'notebookSources', docId);
  const state: NotebookSourceState = VALID_SOURCE_STATES.includes(src.state)
    ? src.state
    : 'UNKNOWN';

  const basePayload: Record<string, unknown> = {
    id: docId,
    uid,
    notebookId: clampString(src.notebookId, 160),
    sourceId: clampString(src.sourceId, 160),
    displayName: clampString(src.displayName || 'Source', 300),
    state,
    remoteMissing: Boolean(src.remoteMissing),
  };
  if (src.noteId) basePayload.noteId = clampString(src.noteId, 128);
  if (src.contentHash) basePayload.contentHash = clampString(src.contentHash, 128);
  if (src.originalUrl) basePayload.originalUrl = clampString(src.originalUrl, 1024);
  if (src.errorMessage) basePayload.errorMessage = clampString(src.errorMessage, 1000);
  if (src.remoteCreateTime) basePayload.remoteCreateTime = clampString(src.remoteCreateTime, 64);
  if (src.lastSyncedAt) basePayload.lastSyncedAt = clampString(src.lastSyncedAt, 64);

  try {
    let exists = knownIds.has(docId);
    if (!exists) {
      const snap = await getDoc(ref);
      exists = snap.exists();
    }
    if (exists) {
      const {id: _id, uid: _uid, notebookId: _nbId, ...mutable} = basePayload;
      await updateDoc(ref, {
        ...mutable,
        ...(!src.noteId ? {noteId: deleteField()} : {}),
        ...(!src.contentHash ? {contentHash: deleteField()} : {}),
        ...(!src.originalUrl ? {originalUrl: deleteField()} : {}),
        ...(!src.errorMessage ? {errorMessage: deleteField()} : {}),
        ...(!src.remoteCreateTime ? {remoteCreateTime: deleteField()} : {}),
        ...(!src.lastSyncedAt ? {lastSyncedAt: deleteField()} : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...basePayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    knownIds.add(docId);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function appendUserSyncHistory(
  uid: string,
  entry: Omit<NotebookSyncHistoryRecord, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const docId = sanitizeDocId(entry.id || `sync-${Date.now()}`, 'sync');
  const path = `users/${uid}/syncHistory/${docId}`;
  const ref = doc(db, 'users', uid, 'syncHistory', docId);
  const payload: Record<string, unknown> = {
    id: docId,
    uid,
    notebookId: clampString(entry.notebookId || 'unknown', 160),
    direction: entry.direction,
    action: clampString(entry.action || 'sync', 80),
    status: entry.status,
    message: clampString(entry.message || '', 1000),
    retryable: Boolean(entry.retryable),
  };
  if (entry.noteId) payload.noteId = clampString(entry.noteId, 128);
  if (entry.sourceId) payload.sourceId = clampString(entry.sourceId, 160);

  try {
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function createUserAiNotebookConversation(
  uid: string,
  conv: Omit<NotebookAiConversation, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const docId = sanitizeDocId(conv.id, 'aiconv');
  const path = `users/${uid}/aiConversations/${docId}`;
  const ref = doc(db, 'users', uid, 'aiConversations', docId);
  const payload: Record<string, unknown> = {
    id: docId,
    uid,
    title: clampString(conv.title || 'Hỏi đáp NotebookLM', 240),
    mode: conv.mode === 'summarize' ? 'summarize' : 'ask',
  };
  if (conv.notebookId) payload.notebookId = clampString(conv.notebookId, 160);
  if (conv.folderFilter) payload.folderFilter = clampString(conv.folderFilter, 64);
  if (conv.tagFilter) payload.tagFilter = clampString(conv.tagFilter, 64);

  try {
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function appendUserAiNotebookMessage(
  uid: string,
  message: Omit<NotebookAiMessage, 'createdAt' | 'updatedAt'>,
): Promise<void> {
  const convId = sanitizeDocId(message.conversationId, 'aiconv');
  const msgId = sanitizeDocId(message.id, 'aimsg');
  const path = `users/${uid}/aiConversations/${convId}/aiMessages/${msgId}`;
  const ref = doc(db, 'users', uid, 'aiConversations', convId, 'aiMessages', msgId);

  const payload: Record<string, unknown> = {
    id: msgId,
    uid,
    conversationId: convId,
    role: message.role === 'user' ? 'user' : 'assistant',
    content: clampString(message.content, 40000),
    citedNotes: Array.isArray(message.citedNotes)
      ? message.citedNotes.slice(0, 30).map((c) => stripUndefinedDeep(c))
      : [],
  };
  if (message.modelUsed) payload.modelUsed = clampString(message.modelUsed, 100);

  try {
    await setDoc(ref, {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteUserAiNotebookConversation(
  uid: string,
  conversationId: string,
): Promise<void> {
  const convId = sanitizeDocId(conversationId, 'aiconv');
  const path = `users/${uid}/aiConversations/${convId}`;
  try {
    const msgSnap = await getDocs(
      query(
        collection(db, 'users', uid, 'aiConversations', convId, 'aiMessages'),
        where('uid', '==', uid),
        limit(200),
      ),
    );
    if (!msgSnap.empty) {
      const batch = writeBatch(db);
      msgSnap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
    await deleteDoc(doc(db, 'users', uid, 'aiConversations', convId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}


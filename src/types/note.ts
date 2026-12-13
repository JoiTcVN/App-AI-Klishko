export type NoteFolder = 'philosophy' | 'journal' | 'reading' | 'ideas';

export type NavFilter =
  | 'all'
  | 'pinned'
  | NoteFolder
  | 'archive'
  | 'trash';

export type AppSection =
  | 'notes'
  | 'tasks'
  | 'planner'
  | 'assistant'
  | 'notebooklm'
  | 'chess'
  | 'ai-manager'
  | 'settings';

export type SortOption = 'updated' | 'created' | 'title';
export type ViewMode = 'grid' | 'list';
export type ThemeMode = 'light' | 'dark';
export type ThemePreferenceMode = 'light' | 'dark' | 'system';
export type AssistAction = 'summarize' | 'refine' | 'takeaways' | 'tags';

export interface Note {
  id: string;
  title: string;
  content: string;
  folder: NoteFolder;
  tags: string[];
  pinned: boolean;
  archived: boolean;
  trashed: boolean;
  createdAt: string;
  updatedAt: string;
}

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent';
export type TaskStatus = 'pending' | 'in_progress' | 'completed';

export interface TaskItem {
  id: string;
  title: string;
  description: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  sourceNoteId?: string;
  planId?: string;
  attachmentMediaIds?: string[];
  linkedNoteId?: string;
  createdAt: string;
  updatedAt: string;
}

export type PlanStatus = 'planning' | 'active' | 'completed' | 'paused';
export type PlannerTimeframe = 'day' | 'week' | 'month';

export interface PlanItem {
  id: string;
  title: string;
  description: string;
  coverMediaId?: string;
  coverPresetUrl?: string;
  imageSuggestion?: string;
  startDate: string;
  endDate: string;
  priority: TaskPriority;
  status: PlanStatus;
  sourceNoteId?: string;
  createdAt: string;
  updatedAt: string;
}

export type VisionCardType = 'image' | 'quote' | 'goal';

export interface VisionBoardCard {
  id: string;
  type: VisionCardType;
  title: string;
  quoteText?: string;
  author?: string;
  mediaId?: string;
  presetUrl?: string;
}

export interface VisionBoard {
  id: string;
  title: string;
  description: string;
  cards: VisionBoardCard[];
  createdAt: string;
  updatedAt: string;
}

export interface PendingBulkConfirmation {
  actionType: 'none' | 'bulk_update_tasks' | 'bulk_delete_tasks' | 'bulk_delete_notes';
  summary: string;
  targetIds: string[];
  newStatus?: TaskStatus;
  resolved?: 'confirmed' | 'cancelled';
}

export type AiActionKind =
  | 'create_tasks'
  | 'update_tasks'
  | 'create_note'
  | 'update_note'
  | 'create_plan'
  | 'update_plan'
  | 'create_vision_goal'
  | 'open_settings';

export interface AiProposedTaskPayload {
  id?: string;
  title: string;
  description: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  planId?: string;
}

export interface AiProposedNotePayload {
  id?: string;
  title: string;
  content: string;
  folder: NoteFolder;
  tags: string[];
}

export interface AiProposedPlanPayload {
  id?: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  priority: TaskPriority;
  status?: PlanStatus;
  coverStyle?: string;
  imageSuggestion?: string;
  tasks?: Array<{
    title: string;
    description: string;
    dueDate: string;
    priority: TaskPriority;
  }>;
}

export interface AiProposedVisionGoalPayload {
  boardId?: string;
  boardTitle: string;
  goalTitle: string;
  description: string;
  steps: string[];
}

export interface AiProposedAction {
  id: string;
  kind: AiActionKind;
  title: string;
  summary?: string;
  status: 'pending' | 'confirmed' | 'cancelled';
  tasks?: AiProposedTaskPayload[];
  note?: AiProposedNotePayload;
  plan?: AiProposedPlanPayload;
  visionGoal?: AiProposedVisionGoalPayload;
  settingsCategory?: SettingsCategoryId;
  createdId?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  modelUsed?: string;
  fallbackUsed?: boolean;
  matchedNoteIds?: string[];
  createdTaskTitles?: string[];
  createdPlanTitle?: string;
  createdPlanId?: string;
  proposedActions?: AiProposedAction[];
  pendingConfirmation?: PendingBulkConfirmation;
  streaming?: boolean;
  stopped?: boolean;
  error?: boolean;
}

export interface ChatConversation {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export type MusicGenre = 'lofi' | 'piano' | 'ambient' | 'rain' | 'focus';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  genre: MusicGenre;
  durationSec: number;
  kind: 'asset' | 'uploaded';
  src?: string;
  objectUrl?: string;
  unavailableReason?: string;
}

export interface MusicPreferences {
  enabled: boolean;
  genre: MusicGenre;
  volume: number;
  muted: boolean;
  repeat: boolean;
  shuffle: boolean;
  minimized: boolean;
}

export type ErrorCategory = 'NONE' | '401' | '403' | '429' | '503' | '404' | '400' | 'NETWORK';

export interface SupportedModel {
  id: string;
  label: string;
  tier: 'free-friendly' | 'paid';
  description: string;
  supportsThinking: boolean;
  verified: 'unknown' | 'supported' | 'unavailable';
  lastCheckedAt: string | null;
  note?: string;
}

export interface ConnectionLogEntry {
  id: string;
  timestamp: string;
  source:
    | 'test_connection'
    | 'model_probe'
    | 'note_assist'
    | 'ai_assistant'
    | 'ai_planner'
    | 'notebook_ai'
    | 'chess_raven'
    | 'gemini_tts';
  model: string;
  fallbackUsed: boolean;
  ok: boolean;
  statusCode: number;
  errorCategory: ErrorCategory;
  latencyMs: number;
  retriesAttempted: number;
  message: string;
}

export interface QuotaStats {
  date: string;
  totalRequests: number;
  successCount: number;
  failureCount: number;
  errorsByCode: {
    '401': number;
    '403': number;
    '429': number;
    '503': number;
    other: number;
  };
  lastRequestAt: string | null;
}

export interface ApiManagerConfig {
  primaryModel: string;
  fallbackModel: string;
  dailyWarningLimit: number;
  max503Retries?: 0 | 1 | 2;
  fallbackOn503?: boolean;
  enforceDailyLimit?: boolean;
}

export interface ApiManagerStatusResponse {
  connected: boolean;
  maskedKey: string | null;
  secretEnvName: string;
  config: ApiManagerConfig;
  models: SupportedModel[];
  stats: QuotaStats;
  logs: ConnectionLogEntry[];
}

export type SettingsCategoryId =
  | 'account'
  | 'profile'
  | 'appearance'
  | 'ai-api'
  | 'chatbot'
  | 'voice'
  | 'planner'
  | 'music'
  | 'notifications'
  | 'backup'
  | 'privacy'
  | 'about';

export type AccentColorId = 'sapphire' | 'violet' | 'cyan' | 'gold' | 'emerald';
export type BackgroundStyleId = 'aurora-mesh' | 'deep-cosmos' | 'minimal-frost' | 'hellenic-classic';
export type FontFamilyOption = 'jakarta' | 'cormorant' | 'manrope' | 'system';
export type FontSizeScale = 'sm' | 'md' | 'lg';
export type SidebarLayoutMode = 'expanded' | 'compact';
export type DateFormatOption = 'dd/MM/yyyy' | 'yyyy-MM-dd' | 'MM/dd/yyyy';

export interface PersonalProfileSettings {
  displayName: string;
  roleTitle: string;
  email: string;
  bio: string;
  avatarMediaId?: string;
  showGreetingBanner: boolean;
}

export interface AppearanceSettings {
  themeMode: ThemePreferenceMode;
  accentColor: AccentColorId;
  backgroundStyle: BackgroundStyleId;
  animateBackground: boolean;
  glassOpacity: number; // 45..90 (%)
  glassBlur: 'sm' | 'md' | 'xl';
  fontFamily: FontFamilyOption;
  fontSizeScale: FontSizeScale;
  sidebarLayout: SidebarLayoutMode;
  sidebarPosition: 'left' | 'right';
}

export interface ChatbotSettings {
  assistantEnabled: boolean;
  language: 'vi' | 'en' | 'bilingual';
  responseStyle: 'concise' | 'balanced' | 'detailed' | 'executive';
  allowNoteAccess: boolean;
  excludeArchivedNotes: boolean;
  excludeSensitiveTaggedNotes: boolean;
}

export interface PlannerSettings {
  defaultView: PlannerTimeframe;
  weekStartsOn: 'monday' | 'sunday';
  dateFormat: DateFormatOption;
  defaultPriority: TaskPriority;
  deadlineReminderDays: 0 | 1 | 3 | 7;
  showCoverImages: boolean;
  defaultPlanDetailView: 'kanban' | 'gallery';
  compactTaskCards: boolean;
}

export interface MusicSettingsConfig {
  enabled: boolean;
  defaultVolume: number;
  favoriteGenre: MusicGenre;
  repeat: boolean;
  shuffle: boolean;
  rememberState: boolean;
  allowAutoPlay: boolean;
}

export interface NotificationSettings {
  upcomingTasks: boolean;
  overdueTasks: boolean;
  taskCompleted: boolean;
  aiStatusAlerts: boolean;
}

export interface PrivacySecuritySettings {
  shareNotesWithAi: boolean;
  maskSensitivePreview: boolean;
  appLockEnabled: boolean;
  appLockHash: string | null;
  appLockSalt: string | null;
  autoLockMinutes: 0 | 5 | 15 | 30;
}

export interface AppSettings {
  version: number;
  updatedAt: string;
  profile: PersonalProfileSettings;
  appearance: AppearanceSettings;
  chatbot: ChatbotSettings;
  planner: PlannerSettings;
  music: MusicSettingsConfig;
  notifications: NotificationSettings;
  privacy: PrivacySecuritySettings;
}

export interface BackupBundle {
  app: 'Personal Notes';
  schemaVersion: number;
  exportedAt: string;
  notes?: Note[];
  tasks?: TaskItem[];
  plans?: PlanItem[];
  visionBoards?: VisionBoard[];
  settings?: Partial<AppSettings>;
}

export interface AppFeedbackEntry {
  id: string;
  category: 'feature' | 'bug' | 'ui' | 'other';
  subject: string;
  message: string;
  submittedAt: string;
}

export interface NotebookConnectionStatus {
  oauthConfigured: boolean;
  missingVars: string[];
  redirectUri: string;
  connected: boolean;
  email: string | null;
  scopes: string[];
  tokenExpiresAt: string | null;
  hasRefreshToken: boolean;
  updatedAt: string | null;
}

export type NotebookSyncStatus = 'idle' | 'syncing' | 'success' | 'partial' | 'failed';
export type NotebookSourceState = 'PROCESSING' | 'ACTIVE' | 'FAILED' | 'DELETING' | 'UNKNOWN';

export interface NotebookRecord {
  id: string;
  notebookId: string;
  displayName: string;
  isDefault: boolean;
  autoSync: boolean;
  lastSyncStatus: NotebookSyncStatus;
  lastSyncError?: string;
  lastSyncedAt?: string;
  remoteCreateTime?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotebookSourceRecord {
  id: string;
  notebookId: string;
  sourceId: string;
  noteId?: string;
  displayName: string;
  state: NotebookSourceState;
  contentHash?: string;
  originalUrl?: string;
  errorMessage?: string;
  remoteMissing: boolean;
  remoteCreateTime?: string;
  lastSyncedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotebookSyncHistoryRecord {
  id: string;
  notebookId: string;
  noteId?: string;
  sourceId?: string;
  direction: 'app_to_notebook' | 'notebook_to_app' | 'bidirectional';
  action: string;
  status: 'queued' | 'processing' | 'success' | 'failed';
  message: string;
  retryable: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AiCitedNote {
  noteId: string;
  title: string;
  folder?: string;
  excerpt: string;
}

export interface NotebookAiMessage {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  citedNotes: AiCitedNote[];
  modelUsed?: string;
  createdAt: string;
  updatedAt: string;
}

export interface NotebookAiConversation {
  id: string;
  title: string;
  mode: 'ask' | 'summarize';
  notebookId?: string;
  folderFilter?: string;
  tagFilter?: string;
  createdAt: string;
  updatedAt: string;
}


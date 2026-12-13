import {useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  BookMarked,
  CheckCircle2,
  Clock,
  Edit3,
  ExternalLink,
  FilePlus2,
  FolderSync,
  Link2,
  Link2Off,
  Loader2,
  Menu,
  MessageSquarePlus,
  Moon,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Star,
  Sun,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  askNotesAi,
  createRemoteNotebook,
  disconnectGoogleOAuth,
  fetchRemoteNotebooks,
  fetchRemoteSources,
  getGoogleOAuthUrl,
  getNotebookAuthStatus,
  getRemoteSourceStatus,
  pushNoteToNotebook,
  renameRemoteNotebook,
  summarizeNotesAi,
  syncNotebookWithApp,
} from '../services/notebookClient';
import {
  AiCitedNote,
  AppSection,
  Note,
  NoteFolder,
  NotebookAiConversation,
  NotebookAiMessage,
  NotebookConnectionStatus,
  NotebookRecord,
  NotebookSourceRecord,
  NotebookSyncHistoryRecord,
  ThemeMode,
} from '../types/note';

type WorkspaceTab = 'notebooks' | 'sync' | 'summarize' | 'ask';

interface NotebookLmWorkspaceProps {
  uid: string;
  notes: Note[];
  notebooks: NotebookRecord[];
  notebookSources: NotebookSourceRecord[];
  syncHistory: NotebookSyncHistoryRecord[];
  aiConversations: NotebookAiConversation[];
  activeAiMessages: NotebookAiMessage[];
  activeAiConvId: string | null;
  onSelectAiConv: (convId: string | null) => void;
  onCreateAiConv: (input: {
    title: string;
    mode: 'ask' | 'summarize';
    notebookId?: string;
    folderFilter?: string;
    tagFilter?: string;
  }) => Promise<string>;
  onAppendAiMessage: (msg: Omit<NotebookAiMessage, 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteAiConv: (convId: string) => Promise<void>;
  onUpsertNotebook: (
    nb: Omit<NotebookRecord, 'createdAt' | 'updatedAt'> & {id?: string},
  ) => Promise<void>;
  onSetDefaultNotebook: (notebookId: string) => Promise<void>;
  onUpsertNotebookSource: (
    src: Omit<NotebookSourceRecord, 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onAppendSyncHistory: (
    entry: Omit<NotebookSyncHistoryRecord, 'createdAt' | 'updatedAt'>,
  ) => Promise<void>;
  onCreateNoteFromSummary: (payload: {
    title: string;
    content: string;
    folder: NoteFolder;
    tags: string[];
  }) => string;
  onOpenNoteById: (noteId: string) => void;
  onSelectSection: (section: AppSection) => void;
  onNotify: (toast: {title: string; body: string; tone: 'success' | 'error' | 'info'}) => void;
  onOpenMobileMenu: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

const STATE_BADGE_STYLES: Record<string, string> = {
  ACTIVE:
    'border-amber-600/35 bg-amber-500/15 text-amber-800 dark:text-amber-300',
  PROCESSING:
    'border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-300',
  FAILED: 'border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-300',
  DELETING: 'border-stone-500/30 bg-stone-500/12 text-stone-600 dark:text-stone-300',
  UNKNOWN: 'border-stone-500/30 bg-stone-500/12 text-stone-600 dark:text-stone-300',
};

export function NotebookLmWorkspace({
  notes,
  notebooks,
  notebookSources,
  syncHistory,
  aiConversations,
  activeAiMessages,
  activeAiConvId,
  onSelectAiConv,
  onCreateAiConv,
  onAppendAiMessage,
  onDeleteAiConv,
  onUpsertNotebook,
  onSetDefaultNotebook,
  onUpsertNotebookSource,
  onAppendSyncHistory,
  onCreateNoteFromSummary,
  onOpenNoteById,
  onNotify,
  onOpenMobileMenu,
  theme,
  onToggleTheme,
}: NotebookLmWorkspaceProps) {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('notebooks');
  const [authStatus, setAuthStatus] = useState<NotebookConnectionStatus | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [oauthBusy, setOauthBusy] = useState(false);

  const [selectedNotebookId, setSelectedNotebookId] = useState<string | null>(null);
  const [newNotebookName, setNewNotebookName] = useState('');
  const [creatingNotebook, setCreatingNotebook] = useState(false);
  const [refreshingNotebooks, setRefreshingNotebooks] = useState(false);

  const [renamingNotebookId, setRenamingNotebookId] = useState<string | null>(null);
  const [renameInput, setRenameInput] = useState('');
  const [renamingBusy, setRenamingBusy] = useState(false);

  const [refreshingSources, setRefreshingSources] = useState(false);
  const [checkingSourceId, setCheckingSourceId] = useState<string | null>(null);

  // Sync Center state
  const [syncDirection, setSyncDirection] = useState<
    'bidirectional' | 'app_to_notebook' | 'notebook_to_app'
  >('bidirectional');
  const [syncingNow, setSyncingNow] = useState(false);
  const [selectedNoteIdsForPush, setSelectedNoteIdsForPush] = useState<string[]>([]);
  const [pushingSelected, setPushingSelected] = useState(false);
  const [retryingHistoryId, setRetryingHistoryId] = useState<string | null>(null);

  // Summarize AI state
  const [summarizeScope, setSummarizeScope] = useState<'selected' | 'folder' | 'all'>('all');
  const [summarizeFolder, setSummarizeFolder] = useState<NoteFolder>('philosophy');
  const [summarizeStyle, setSummarizeStyle] = useState<'concise' | 'balanced' | 'detailed'>(
    'balanced',
  );
  const [summarizeTopic, setSummarizeTopic] = useState('');
  const [summarizeSelectedIds, setSummarizeSelectedIds] = useState<string[]>([]);
  const [summarizing, setSummarizing] = useState(false);
  const [summaryResult, setSummaryResult] = useState<{
    title: string;
    markdown: string;
    modelUsed: string;
    noteCountUsed: number;
    citedNotes: AiCitedNote[];
  } | null>(null);
  const [pushingSummary, setPushingSummary] = useState(false);

  // Ask AI state
  const [askQuestion, setAskQuestion] = useState('');
  const [askFolderFilter, setAskFolderFilter] = useState<string>('all');
  const [askTagFilter, setAskTagFilter] = useState<string>('all');
  const [asking, setAsking] = useState(false);
  const [askDisclaimer, setAskDisclaimer] = useState<string>(
    'Trả lời được tạo bởi Gemini API dựa trên dữ liệu ghi chú trong ứng dụng (API chính thức của Google NotebookLM hiện chưa cung cấp endpoint Q&A nội bộ).',
  );

  const activeNotes = useMemo(
    () => notes.filter((n) => !n.trashed && !n.archived),
    [notes],
  );

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    activeNotes.forEach((n) => n.tags.forEach((t) => set.add(t)));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [activeNotes]);

  const selectedNotebook = useMemo(() => {
    if (selectedNotebookId) {
      const found = notebooks.find(
        (n) => n.notebookId === selectedNotebookId || n.id === selectedNotebookId,
      );
      if (found) return found;
    }
    return notebooks.find((n) => n.isDefault) ?? notebooks[0] ?? null;
  }, [notebooks, selectedNotebookId]);

  useEffect(() => {
    if (!selectedNotebookId && selectedNotebook) {
      setSelectedNotebookId(selectedNotebook.notebookId);
    }
  }, [selectedNotebook, selectedNotebookId]);

  const sourcesForSelectedNotebook = useMemo(() => {
    if (!selectedNotebook) return [];
    return notebookSources
      .filter((s) => s.notebookId === selectedNotebook.notebookId)
      .sort(
        (a, b) =>
          new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
      );
  }, [notebookSources, selectedNotebook]);

  const loadAuthStatus = async () => {
    setAuthLoading(true);
    try {
      const status = await getNotebookAuthStatus();
      setAuthStatus(status);
    } catch (err) {
      onNotify({
        title: 'Không thể kiểm tra kết nối NotebookLM',
        body: err instanceof Error ? err.message : 'Lỗi không xác định.',
        tone: 'error',
      });
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    void loadAuthStatus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleRefreshRemoteNotebooks = async () => {
    setRefreshingNotebooks(true);
    try {
      const {notebooks: remoteList} = await fetchRemoteNotebooks();
      const hasDefault = notebooks.some((n) => n.isDefault);

      for (let i = 0; i < remoteList.length; i += 1) {
        const remote = remoteList[i];
        const existing = notebooks.find((n) => n.notebookId === remote.notebookId);
        await onUpsertNotebook({
          id: existing?.id || remote.notebookId,
          notebookId: remote.notebookId,
          displayName: remote.displayName,
          isDefault: existing ? existing.isDefault : !hasDefault && i === 0,
          autoSync: existing ? existing.autoSync : false,
          lastSyncStatus: existing?.lastSyncStatus ?? 'idle',
          lastSyncError: existing?.lastSyncError,
          lastSyncedAt: existing?.lastSyncedAt,
          remoteCreateTime: remote.createTime ?? existing?.remoteCreateTime,
        });
      }

      if (remoteList.length > 0 && !selectedNotebookId) {
        setSelectedNotebookId(remoteList[0].notebookId);
      }

      onNotify({
        title: 'Đã đồng bộ danh sách Notebook',
        body: `Tìm thấy ${remoteList.length} Notebook trên tài khoản Google NotebookLM.`,
        tone: 'success',
      });
    } catch (err) {
      onNotify({
        title: 'Không thể tải danh sách Notebook',
        body: err instanceof Error ? err.message : 'Vui lòng kiểm tra kết nối Google OAuth.',
        tone: 'error',
      });
    } finally {
      setRefreshingNotebooks(false);
    }
  };

  const handleConnectGoogleNotebook = async () => {
    setOauthBusy(true);
    try {
      const {authUrl} = await getGoogleOAuthUrl();
      const width = 560;
      const height = 680;
      const left = window.screenX + Math.max(0, (window.outerWidth - width) / 2);
      const top = window.screenY + Math.max(0, (window.outerHeight - height) / 2);
      const popup = window.open(
        authUrl,
        'notebook_oauth_popup',
        `width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`,
      );

      if (!popup) {
        setOauthBusy(false);
        onNotify({
          title: 'Trình duyệt đã chặn cửa sổ đăng nhập',
          body: 'Vui lòng cho phép pop-up cho trang web này rồi thử lại.',
          tone: 'error',
        });
        return;
      }

      let finished = false;
      const cleanup = () => {
        window.removeEventListener('message', onMessage);
        window.clearInterval(closeTimer);
      };

      const onMessage = (event: MessageEvent) => {
        if (event.origin !== window.location.origin) return;
        const payload = event.data as {
          type?: string;
          ok?: boolean;
          error?: string;
          email?: string;
        } | null;
        if (!payload || payload.type !== 'GOOGLE_NOTEBOOK_OAUTH_COMPLETE') return;
        finished = true;
        cleanup();
        setOauthBusy(false);

        if (payload.ok) {
          onNotify({
            title: 'Kết nối Google NotebookLM thành công',
            body: payload.email ? `Tài khoản: ${payload.email}` : 'Đã cấp quyền Notebook API.',
            tone: 'success',
          });
          void loadAuthStatus().then(() => handleRefreshRemoteNotebooks());
        } else {
          onNotify({
            title: 'Kết nối Google OAuth thất bại',
            body: payload.error || 'Quá trình cấp quyền đã bị hủy hoặc gặp lỗi.',
            tone: 'error',
          });
        }
      };

      window.addEventListener('message', onMessage);
      const closeTimer = window.setInterval(() => {
        if (popup.closed && !finished) {
          cleanup();
          setOauthBusy(false);
          void loadAuthStatus();
        }
      }, 500);
    } catch (err) {
      setOauthBusy(false);
      onNotify({
        title: 'Không thể khởi tạo Google OAuth',
        body: err instanceof Error ? err.message : 'Vui lòng kiểm tra cấu hình OAuth.',
        tone: 'error',
      });
    }
  };

  const handleDisconnectGoogle = async () => {
    setOauthBusy(true);
    try {
      await disconnectGoogleOAuth();
      await loadAuthStatus();
      onNotify({
        title: 'Đã ngắt kết nối Google NotebookLM',
        body: 'Token OAuth đã được xóa và thu hồi an toàn.',
        tone: 'info',
      });
    } catch (err) {
      onNotify({
        title: 'Lỗi khi ngắt kết nối',
        body: err instanceof Error ? err.message : 'Không thể ngắt kết nối.',
        tone: 'error',
      });
    } finally {
      setOauthBusy(false);
    }
  };

  const handleCreateNotebook = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newNotebookName.trim();
    if (!title) return;
    setCreatingNotebook(true);
    try {
      const {notebook} = await createRemoteNotebook(title);
      const shouldDefault = notebooks.length === 0;
      await onUpsertNotebook({
        id: notebook.notebookId,
        notebookId: notebook.notebookId,
        displayName: notebook.displayName,
        isDefault: shouldDefault,
        autoSync: false,
        lastSyncStatus: 'idle',
        remoteCreateTime: notebook.createTime ?? undefined,
      });
      await onAppendSyncHistory({
        id: `sync-create-${Date.now()}`,
        notebookId: notebook.notebookId,
        direction: 'app_to_notebook',
        action: 'create_notebook',
        status: 'success',
        message: `Đã tạo Notebook mới "${notebook.displayName}".`,
        retryable: false,
      });
      setNewNotebookName('');
      setSelectedNotebookId(notebook.notebookId);
      onNotify({
        title: 'Đã tạo Notebook mới',
        body: notebook.displayName,
        tone: 'success',
      });
    } catch (err) {
      onNotify({
        title: 'Tạo Notebook thất bại',
        body: err instanceof Error ? err.message : 'Không thể tạo Notebook trên Google NotebookLM.',
        tone: 'error',
      });
    } finally {
      setCreatingNotebook(false);
    }
  };

  const handleRenameSubmit = async (nb: NotebookRecord) => {
    const nextName = renameInput.trim();
    if (!nextName || nextName === nb.displayName) {
      setRenamingNotebookId(null);
      return;
    }
    setRenamingBusy(true);
    try {
      const {notebook} = await renameRemoteNotebook(nb.notebookId, nextName);
      await onUpsertNotebook({
        ...nb,
        displayName: notebook.displayName,
      });
      setRenamingNotebookId(null);
      onNotify({
        title: 'Đã đổi tên Notebook',
        body: notebook.displayName,
        tone: 'success',
      });
    } catch (err) {
      onNotify({
        title: 'Đổi tên Notebook thất bại',
        body: err instanceof Error ? err.message : 'Không thể cập nhật tên Notebook.',
        tone: 'error',
      });
    } finally {
      setRenamingBusy(false);
    }
  };

  const handleRefreshSources = async (nb: NotebookRecord) => {
    setRefreshingSources(true);
    try {
      const {sources} = await fetchRemoteSources(nb.notebookId);
      const nowIso = new Date().toISOString();

      for (const remote of sources) {
        const existing = notebookSources.find(
          (s) => s.notebookId === nb.notebookId && s.sourceId === remote.sourceId,
        );
        await onUpsertNotebookSource({
          id: existing?.id || `${nb.notebookId}_${remote.sourceId}`,
          notebookId: nb.notebookId,
          sourceId: remote.sourceId,
          noteId: existing?.noteId,
          displayName: remote.displayName,
          state: remote.state,
          contentHash: existing?.contentHash,
          originalUrl: remote.originalUrl ?? undefined,
          errorMessage: remote.errorMessage ?? undefined,
          remoteMissing: false,
          remoteCreateTime: remote.createTime ?? undefined,
          lastSyncedAt: nowIso,
        });
      }

      const remoteIds = new Set(sources.map((s) => s.sourceId));
      for (const localSrc of sourcesForSelectedNotebook) {
        if (localSrc.sourceId && !remoteIds.has(localSrc.sourceId) && !localSrc.remoteMissing) {
          await onUpsertNotebookSource({
            ...localSrc,
            remoteMissing: true,
            lastSyncedAt: nowIso,
          });
        }
      }

      onNotify({
        title: 'Đã cập nhật danh sách nguồn',
        body: `${sources.length} nguồn trong "${nb.displayName}".`,
        tone: 'success',
      });
    } catch (err) {
      onNotify({
        title: 'Lỗi tải danh sách nguồn',
        body: err instanceof Error ? err.message : 'Không thể tải nguồn từ NotebookLM.',
        tone: 'error',
      });
    } finally {
      setRefreshingSources(false);
    }
  };

  const handleCheckSourceStatus = async (src: NotebookSourceRecord) => {
    setCheckingSourceId(src.id);
    try {
      const {source} = await getRemoteSourceStatus(src.notebookId, src.sourceId);
      await onUpsertNotebookSource({
        ...src,
        displayName: source.displayName,
        state: source.state,
        originalUrl: source.originalUrl ?? src.originalUrl,
        errorMessage: source.errorMessage ?? undefined,
        remoteMissing: false,
        lastSyncedAt: new Date().toISOString(),
      });
    } catch (err) {
      onNotify({
        title: 'Không thể kiểm tra trạng thái nguồn',
        body: err instanceof Error ? err.message : 'Lỗi kết nối API.',
        tone: 'error',
      });
    } finally {
      setCheckingSourceId(null);
    }
  };

  const handleRunSync = async () => {
    if (!selectedNotebook) {
      onNotify({
        title: 'Chưa chọn Notebook',
        body: 'Vui lòng tạo hoặc chọn một Notebook trước khi đồng bộ.',
        tone: 'error',
      });
      return;
    }

    setSyncingNow(true);
    try {
      await onUpsertNotebook({
        ...selectedNotebook,
        lastSyncStatus: 'syncing',
        lastSyncError: undefined,
      });

      const mappings = notebookSources
        .filter((s) => s.notebookId === selectedNotebook.notebookId)
        .map((s) => ({
          id: s.id,
          noteId: s.noteId,
          sourceId: s.sourceId,
          contentHash: s.contentHash,
          displayName: s.displayName,
        }));

      const notesPayload = activeNotes
        .filter((n) => n.title.trim() || n.content.trim())
        .slice(0, 30)
        .map((n) => ({
          id: n.id,
          title: n.title,
          content: n.content,
          folder: n.folder,
          tags: n.tags,
          updatedAt: n.updatedAt,
        }));

      const result = await syncNotebookWithApp({
        notebookId: selectedNotebook.notebookId,
        direction: syncDirection,
        notes: notesPayload,
        existingMappings: mappings,
      });

      for (const mapped of result.upsertedMappings) {
        const existing = notebookSources.find(
          (s) =>
            s.notebookId === mapped.notebookId &&
            ((mapped.noteId && s.noteId === mapped.noteId) || s.sourceId === mapped.sourceId),
        );
        const docId =
          existing?.id || `${mapped.notebookId}_${mapped.noteId || mapped.sourceId}`;
        await onUpsertNotebookSource({
          id: docId,
          notebookId: mapped.notebookId,
          sourceId: mapped.sourceId,
          noteId: mapped.noteId,
          displayName: mapped.displayName,
          state: mapped.state,
          contentHash: mapped.contentHash,
          originalUrl: mapped.originalUrl ?? undefined,
          errorMessage: mapped.errorMessage ?? undefined,
          remoteMissing: mapped.remoteMissing,
          remoteCreateTime: mapped.remoteCreateTime ?? undefined,
          lastSyncedAt: mapped.lastSyncedAt,
        });
      }

      for (const missingId of result.missingMappingIds) {
        const existing = notebookSources.find((s) => s.id === missingId);
        if (existing) {
          await onUpsertNotebookSource({
            ...existing,
            remoteMissing: true,
            lastSyncedAt: new Date().toISOString(),
          });
        }
      }

      for (const entry of result.historyEntries) {
        await onAppendSyncHistory({
          id: entry.id,
          notebookId: entry.notebookId,
          noteId: entry.noteId,
          sourceId: entry.sourceId,
          direction: entry.direction,
          action: entry.action,
          status: entry.status,
          message: entry.message,
          retryable: entry.retryable,
        });
      }

      const finalStatus =
        result.failedCount > 0 && result.pushedCount === 0
          ? 'failed'
          : result.failedCount > 0
            ? 'partial'
            : 'success';

      await onUpsertNotebook({
        ...selectedNotebook,
        displayName: result.notebook.displayName,
        lastSyncStatus: finalStatus,
        lastSyncedAt: new Date().toISOString(),
        lastSyncError:
          result.failedCount > 0 ? `${result.failedCount} ghi chú gặp lỗi khi đồng bộ.` : undefined,
      });

      onNotify({
        title: 'Đồng bộ NotebookLM hoàn tất',
        body: `Đẩy ${result.pushedCount} ghi chú (bỏ qua ${result.skippedCount} không đổi, lỗi ${result.failedCount}) · ${result.remoteSources.length} nguồn trên remote.`,
        tone: result.failedCount > 0 ? 'info' : 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Đồng bộ thất bại.';
      await onUpsertNotebook({
        ...selectedNotebook,
        lastSyncStatus: 'failed',
        lastSyncError: msg,
      });
      await onAppendSyncHistory({
        id: `sync-err-${Date.now()}`,
        notebookId: selectedNotebook.notebookId,
        direction: syncDirection,
        action: 'sync_notebook',
        status: 'failed',
        message: msg,
        retryable: true,
      });
      onNotify({
        title: 'Đồng bộ thất bại',
        body: msg,
        tone: 'error',
      });
    } finally {
      setSyncingNow(false);
    }
  };

  const handlePushSelectedNotes = async () => {
    if (!selectedNotebook || selectedNoteIdsForPush.length === 0) return;
    setPushingSelected(true);
    let okCount = 0;
    let skipCount = 0;
    let errCount = 0;

    try {
      for (const noteId of selectedNoteIdsForPush) {
        const note = activeNotes.find((n) => n.id === noteId);
        if (!note || (!note.title.trim() && !note.content.trim())) continue;

        const existingMap = notebookSources.find(
          (s) => s.notebookId === selectedNotebook.notebookId && s.noteId === note.id,
        );

        try {
          const res = await pushNoteToNotebook({
            notebookId: selectedNotebook.notebookId,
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

          if (res.skippedUnchanged) {
            skipCount += 1;
          } else {
            okCount += 1;
            await onUpsertNotebookSource({
              id: existingMap?.id || `${selectedNotebook.notebookId}_${note.id}`,
              notebookId: selectedNotebook.notebookId,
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
            });
          }

          await onAppendSyncHistory({
            id: res.historyEntry.id,
            notebookId: res.historyEntry.notebookId,
            noteId: res.historyEntry.noteId,
            sourceId: res.historyEntry.sourceId,
            direction: res.historyEntry.direction,
            action: res.historyEntry.action,
            status: res.historyEntry.status,
            message: res.historyEntry.message,
            retryable: res.historyEntry.retryable,
          });
        } catch (err) {
          errCount += 1;
          await onAppendSyncHistory({
            id: `sync-push-err-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            notebookId: selectedNotebook.notebookId,
            noteId: note.id,
            direction: 'app_to_notebook',
            action: 'push_note',
            status: 'failed',
            message: err instanceof Error ? err.message : 'Lỗi đẩy ghi chú.',
            retryable: true,
          });
        }
      }

      setSelectedNoteIdsForPush([]);
      onNotify({
        title: 'Hoàn tất gửi ghi chú đã chọn',
        body: `Thành công: ${okCount} · Bỏ qua không đổi: ${skipCount} · Lỗi: ${errCount}`,
        tone: errCount > 0 ? 'info' : 'success',
      });
    } finally {
      setPushingSelected(false);
    }
  };

  const handleRetryHistoryItem = async (item: NotebookSyncHistoryRecord) => {
    if (!item.noteId) {
      await handleRunSync();
      return;
    }
    const note = activeNotes.find((n) => n.id === item.noteId);
    if (!note) {
      onNotify({
        title: 'Không tìm thấy ghi chú gốc',
        body: 'Ghi chú có thể đã bị xóa hoặc chuyển vào thùng rác.',
        tone: 'error',
      });
      return;
    }

    setRetryingHistoryId(item.id);
    try {
      const existingMap = notebookSources.find(
        (s) => s.notebookId === item.notebookId && s.noteId === note.id,
      );
      const res = await pushNoteToNotebook({
        notebookId: item.notebookId,
        note: {
          id: note.id,
          title: note.title,
          content: note.content,
          folder: note.folder,
          tags: note.tags,
          updatedAt: note.updatedAt,
        },
        isVersionedEdit: Boolean(existingMap),
      });

      await onUpsertNotebookSource({
        id: existingMap?.id || `${item.notebookId}_${note.id}`,
        notebookId: item.notebookId,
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
      });
      await onAppendSyncHistory({
        id: res.historyEntry.id,
        notebookId: res.historyEntry.notebookId,
        noteId: res.historyEntry.noteId,
        sourceId: res.historyEntry.sourceId,
        direction: res.historyEntry.direction,
        action: 'retry_push_note',
        status: res.historyEntry.status,
        message: res.historyEntry.message,
        retryable: res.historyEntry.retryable,
      });
      onNotify({
        title: 'Thử lại thành công',
        body: `Đã gửi "${note.title || 'Ghi chú'}" lên NotebookLM.`,
        tone: 'success',
      });
    } catch (err) {
      onNotify({
        title: 'Thử lại thất bại',
        body: err instanceof Error ? err.message : 'Lỗi khi đẩy lại ghi chú.',
        tone: 'error',
      });
    } finally {
      setRetryingHistoryId(null);
    }
  };

  const handleSummarize = async () => {
    const scoped =
      summarizeScope === 'selected'
        ? activeNotes.filter((n) => summarizeSelectedIds.includes(n.id))
        : summarizeScope === 'folder'
          ? activeNotes.filter((n) => n.folder === summarizeFolder)
          : activeNotes;

    if (scoped.length === 0) {
      onNotify({
        title: 'Chưa có ghi chú để tóm tắt',
        body: 'Hãy chọn ít nhất 1 ghi chú hoặc chuyển phạm vi tóm tắt.',
        tone: 'error',
      });
      return;
    }

    setSummarizing(true);
    try {
      const res = await summarizeNotesAi({
        notes: scoped.map((n) => ({
          id: n.id,
          title: n.title,
          content: n.content,
          folder: n.folder,
          tags: n.tags,
          pinned: n.pinned,
          updatedAt: n.updatedAt,
        })),
        notebookName: selectedNotebook?.displayName,
        topic: summarizeTopic.trim() || undefined,
        style: summarizeStyle,
        language: 'vi',
      });
      setSummaryResult({
        title: res.suggestedTitle,
        markdown: res.summaryMarkdown,
        modelUsed: res.modelUsed,
        noteCountUsed: res.noteCountUsed,
        citedNotes: res.citedNotes,
      });
    } catch (err) {
      onNotify({
        title: 'Tóm tắt bằng Gemini thất bại',
        body: err instanceof Error ? err.message : 'Không thể gọi Gemini API.',
        tone: 'error',
      });
    } finally {
      setSummarizing(false);
    }
  };

  const handleSaveSummaryAsNote = () => {
    if (!summaryResult) return;
    const newId = onCreateNoteFromSummary({
      title: summaryResult.title,
      content: summaryResult.markdown,
      folder: 'ideas',
      tags: ['notebooklm', 'ai-summary'],
    });
    onNotify({
      title: 'Đã lưu bản tóm tắt thành ghi chú',
      body: summaryResult.title,
      tone: 'success',
    });
    onOpenNoteById(newId);
  };

  const handlePushSummaryToNotebook = async () => {
    if (!summaryResult || !selectedNotebook) return;
    setPushingSummary(true);
    try {
      const summaryId = `summary-${Date.now()}`;
      const res = await pushNoteToNotebook({
        notebookId: selectedNotebook.notebookId,
        note: {
          id: summaryId,
          title: summaryResult.title,
          content: summaryResult.markdown,
          folder: 'ideas',
          tags: ['notebooklm', 'ai-summary'],
          updatedAt: new Date().toISOString(),
        },
      });
      await onUpsertNotebookSource({
        id: `${selectedNotebook.notebookId}_${res.source.sourceId || summaryId}`,
        notebookId: selectedNotebook.notebookId,
        sourceId: res.source.sourceId,
        displayName: res.source.displayName,
        state: res.source.state,
        contentHash: res.contentHash,
        originalUrl: res.source.originalUrl ?? undefined,
        remoteMissing: false,
        remoteCreateTime: res.source.createTime ?? undefined,
        lastSyncedAt: new Date().toISOString(),
      });
      await onAppendSyncHistory({
        id: res.historyEntry.id,
        notebookId: res.historyEntry.notebookId,
        sourceId: res.historyEntry.sourceId,
        direction: 'app_to_notebook',
        action: 'push_ai_summary',
        status: res.historyEntry.status,
        message: `Đã gửi bản tóm tắt "${summaryResult.title}" lên NotebookLM.`,
        retryable: res.historyEntry.retryable,
      });
      onNotify({
        title: 'Đã gửi bản tóm tắt lên NotebookLM',
        body: `Notebook: ${selectedNotebook.displayName}`,
        tone: 'success',
      });
    } catch (err) {
      onNotify({
        title: 'Không thể gửi bản tóm tắt',
        body: err instanceof Error ? err.message : 'Vui lòng kết nối Google NotebookLM trước.',
        tone: 'error',
      });
    } finally {
      setPushingSummary(false);
    }
  };

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = askQuestion.trim();
    if (!q || asking) return;

    setAsking(true);
    setAskQuestion('');
    try {
      let convId = activeAiConvId;
      if (!convId) {
        convId = await onCreateAiConv({
          title: q.slice(0, 80),
          mode: 'ask',
          notebookId: selectedNotebook?.notebookId,
          folderFilter: askFolderFilter,
          tagFilter: askTagFilter,
        });
      }

      const userMsgId = `aimsg-u-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      await onAppendAiMessage({
        id: userMsgId,
        conversationId: convId,
        role: 'user',
        content: q,
        citedNotes: [],
      });

      const historyPayload = activeAiMessages.slice(-10).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await askNotesAi({
        question: q,
        history: historyPayload,
        notes: activeNotes.map((n) => ({
          id: n.id,
          title: n.title,
          content: n.content,
          folder: n.folder,
          tags: n.tags,
          pinned: n.pinned,
          updatedAt: n.updatedAt,
        })),
        notebookName: selectedNotebook?.displayName,
        folderFilter: askFolderFilter,
        tagFilter: askTagFilter,
        language: 'vi',
      });

      setAskDisclaimer(res.disclaimer);

      const assistantMsgId = `aimsg-a-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      await onAppendAiMessage({
        id: assistantMsgId,
        conversationId: convId,
        role: 'assistant',
        content: res.answerMarkdown,
        citedNotes: res.citations,
        modelUsed: res.modelUsed,
      });
    } catch (err) {
      onNotify({
        title: 'Hỏi AI thất bại',
        body: err instanceof Error ? err.message : 'Không thể nhận phản hồi từ Gemini.',
        tone: 'error',
      });
    } finally {
      setAsking(false);
    }
  };

  const connected = Boolean(authStatus?.connected);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-900/10 bg-white/60 px-4 py-3 backdrop-blur-xl dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Mở menu"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-700 hover:bg-stone-900/5 lg:hidden dark:text-stone-200 dark:hover:bg-white/10"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-stone-900 text-amber-300 dark:bg-amber-400/15 dark:text-amber-300 border border-amber-500/20">
            <BookMarked className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-stone-950 dark:text-[#F6F2E9] truncate">
              Google NotebookLM
            </h2>
            <p className="text-[12.5px] text-stone-600 dark:text-[#A9A190] truncate">
              Đồng bộ ghi chú hai chiều &amp; Tổng hợp tri thức bằng Gemini AI
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12px] font-semibold ${
              authLoading
                ? 'border-stone-300 bg-white/60 text-stone-600 dark:border-white/15 dark:bg-white/5 dark:text-stone-300'
                : connected
                  ? 'border-amber-600/40 bg-amber-500/12 text-amber-900 dark:text-amber-300'
                  : 'border-stone-500/35 bg-stone-500/10 text-stone-700 dark:text-stone-300'
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                authLoading ? 'bg-stone-400' : connected ? 'bg-amber-500' : 'bg-stone-500'
              }`}
            />
            {authLoading ? 'Đang kiểm tra...' : connected ? 'Connected' : 'Disconnected'}
          </span>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Chuyển chế độ sáng tối"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-900/10 bg-white/70 text-stone-700 hover:bg-white cursor-pointer dark:border-amber-200/15 dark:bg-white/[0.06] dark:text-amber-200"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Section 1: Google OAuth Connection Card */}
      <section className="rounded-3xl border border-stone-900/10 bg-white/65 p-5 backdrop-blur-xl dark:border-amber-200/15 dark:bg-[#161410]/70 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif text-lg font-bold text-stone-950 dark:text-[#F6F2E9]">
                Kết nối tài khoản Google NotebookLM
              </h3>
              {connected && authStatus?.email && (
                <span className="font-mono text-[12px] rounded-lg border border-stone-900/10 bg-white/80 px-2.5 py-0.5 text-stone-700 dark:border-white/10 dark:bg-white/5 dark:text-amber-200">
                  {authStatus.email}
                </span>
              )}
            </div>
            <p className="text-[13px] text-stone-600 dark:text-[#A9A190]">
              Phạm vi OAuth 2.0:{' '}
              <code className="font-mono text-[12px]">
                https://www.googleapis.com/auth/notebook
              </code>
              {authStatus?.tokenExpiresAt && connected
                ? ` · Token gia hạn tự động qua Refresh Token`
                : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {connected ? (
              <>
                <button
                  type="button"
                  onClick={handleRefreshRemoteNotebooks}
                  disabled={refreshingNotebooks}
                  className="inline-flex items-center gap-2 rounded-xl border border-stone-900/15 bg-white/80 px-3.5 py-2 text-[13px] font-semibold text-stone-800 hover:bg-white disabled:opacity-50 cursor-pointer dark:border-amber-200/20 dark:bg-white/[0.06] dark:text-[#F6F2E9]"
                >
                  {refreshingNotebooks ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  <span>Làm mới Notebooks</span>
                </button>
                <button
                  type="button"
                  onClick={handleDisconnectGoogle}
                  disabled={oauthBusy}
                  className="inline-flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-[13px] font-semibold text-rose-700 hover:bg-rose-500/20 disabled:opacity-50 cursor-pointer dark:text-rose-300"
                >
                  <Link2Off className="h-4 w-4" />
                  <span>Ngắt kết nối</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleConnectGoogleNotebook}
                disabled={oauthBusy || authStatus?.oauthConfigured === false}
                className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-[13px] font-semibold text-[#FAF8F3] shadow-sm hover:bg-stone-800 disabled:opacity-50 cursor-pointer dark:bg-amber-400 dark:text-stone-950 dark:hover:bg-amber-300"
              >
                {oauthBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Link2 className="h-4 w-4" />
                )}
                <span>Kết nối Google NotebookLM</span>
              </button>
            )}
          </div>
        </div>

        {authStatus && !authStatus.oauthConfigured && (
          <div className="rounded-2xl border border-amber-500/35 bg-amber-50/85 p-4 text-[13px] text-amber-950 dark:border-amber-400/30 dark:bg-amber-950/30 dark:text-amber-100 space-y-1.5">
            <div className="flex items-center gap-2 font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Chưa hoàn tất cấu hình OAuth phía máy chủ</span>
            </div>
            <p>
              Thiếu biến môi trường:{' '}
              <span className="font-mono font-semibold">
                {authStatus.missingVars.join(', ')}
              </span>
              . Authorized Redirect URI cần khai báo trong Google Cloud Console:
            </p>
            <div className="rounded-lg bg-white/80 px-3 py-1.5 font-mono text-[12px] text-stone-900 dark:bg-black/40 dark:text-amber-200 select-all break-all">
              {authStatus.redirectUri}
            </div>
          </div>
        )}
      </section>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-stone-900/10 bg-white/55 p-1.5 backdrop-blur-xl dark:border-amber-200/15 dark:bg-[#161410]/65">
        {(
          [
            {id: 'notebooks', label: 'Quản lý Notebook', icon: BookMarked},
            {id: 'sync', label: 'Trung tâm Đồng bộ', icon: ArrowLeftRight},
            {id: 'summarize', label: 'Tóm tắt AI (Gemini)', icon: Sparkles},
            {id: 'ask', label: 'Hỏi AI theo ghi chú', icon: MessageSquarePlus},
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-1 min-w-[150px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-[13px] font-semibold transition-all cursor-pointer ${
                active
                  ? 'bg-stone-900 text-[#FAF8F3] shadow-sm dark:bg-amber-400 dark:text-stone-950'
                  : 'text-stone-700 hover:bg-stone-900/5 dark:text-[#C9C2B2] dark:hover:bg-white/5'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: NOTEBOOKS & SOURCES */}
      {activeTab === 'notebooks' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Notebooks List + Create */}
          <div className="lg:col-span-5 space-y-4 rounded-3xl border border-stone-900/10 bg-white/65 p-5 backdrop-blur-xl dark:border-amber-200/15 dark:bg-[#161410]/70">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-lg font-bold text-stone-950 dark:text-[#F6F2E9]">
                Danh sách Notebook ({notebooks.length})
              </h3>
            </div>

            <form onSubmit={handleCreateNotebook} className="flex gap-2">
              <input
                type="text"
                value={newNotebookName}
                onChange={(e) => setNewNotebookName(e.target.value)}
                placeholder="Tên Notebook mới..."
                disabled={!connected || creatingNotebook}
                className="min-w-0 flex-1 rounded-xl border border-stone-900/15 bg-white/80 px-3.5 py-2 text-[13px] text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-600/35 disabled:opacity-50 dark:border-amber-200/15 dark:bg-black/30 dark:text-[#F6F2E9]"
              />
              <button
                type="submit"
                disabled={!connected || !newNotebookName.trim() || creatingNotebook}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-[13px] font-semibold text-[#FAF8F3] hover:bg-stone-800 disabled:opacity-50 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
              >
                {creatingNotebook ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                <span>Tạo</span>
              </button>
            </form>

            {notebooks.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-900/15 p-6 text-center text-[13px] text-stone-500 dark:border-amber-200/15 dark:text-[#9A9281]">
                {connected
                  ? 'Chưa có Notebook nào. Hãy tạo Notebook mới hoặc bấm "Làm mới Notebooks".'
                  : 'Hãy kết nối tài khoản Google NotebookLM ở phía trên để quản lý Notebook.'}
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                {notebooks.map((nb) => {
                  const isSelected = selectedNotebook?.notebookId === nb.notebookId;
                  const isRenaming = renamingNotebookId === nb.notebookId;
                  return (
                    <div
                      key={nb.id}
                      onClick={() => setSelectedNotebookId(nb.notebookId)}
                      className={`rounded-2xl border p-3.5 transition-all cursor-pointer ${
                        isSelected
                          ? 'border-amber-600/45 bg-amber-50/75 shadow-sm dark:border-amber-400/45 dark:bg-amber-400/10'
                          : 'border-stone-900/10 bg-white/60 hover:bg-white/90 dark:border-white/10 dark:bg-white/[0.03] dark:hover:bg-white/[0.06]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        {isRenaming ? (
                          <div
                            className="flex flex-1 items-center gap-2"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="text"
                              value={renameInput}
                              onChange={(e) => setRenameInput(e.target.value)}
                              autoFocus
                              className="min-w-0 flex-1 rounded-lg border border-stone-900/20 bg-white px-2.5 py-1 text-[13px] dark:border-white/20 dark:bg-black/40"
                            />
                            <button
                              type="button"
                              onClick={() => handleRenameSubmit(nb)}
                              disabled={renamingBusy}
                              className="rounded-lg bg-stone-900 px-2.5 py-1 text-[12px] font-semibold text-white dark:bg-amber-400 dark:text-stone-950"
                            >
                              Lưu
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingNotebookId(null)}
                              className="rounded-lg px-2 py-1 text-[12px] text-stone-500"
                            >
                              Hủy
                            </button>
                          </div>
                        ) : (
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-2">
                              <span className="truncate font-semibold text-[14px] text-stone-950 dark:text-[#F6F2E9]">
                                {nb.displayName}
                              </span>
                              {nb.isDefault && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-1.5 py-0.5 text-[10.5px] font-semibold text-amber-800 dark:text-amber-300">
                                  <Star className="h-3 w-3 fill-current" /> Mặc định
                                </span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-stone-500 dark:text-[#9A9281]">
                              <span className="font-mono">{nb.notebookId.slice(0, 14)}</span>
                              <span>·</span>
                              <span>
                                {nb.lastSyncedAt
                                  ? `Sync: ${new Date(nb.lastSyncedAt).toLocaleString('vi-VN')}`
                                  : 'Chưa đồng bộ'}
                              </span>
                            </div>
                          </div>
                        )}

                        {!isRenaming && (
                          <div
                            className="flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              title="Đổi tên Notebook"
                              onClick={() => {
                                setRenamingNotebookId(nb.notebookId);
                                setRenameInput(nb.displayName);
                              }}
                              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-900/5 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-white/10"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            {!nb.isDefault && (
                              <button
                                type="button"
                                title="Đặt làm Notebook mặc định"
                                onClick={() => onSetDefaultNotebook(nb.notebookId)}
                                className="rounded-lg p-1.5 text-stone-500 hover:bg-amber-500/10 hover:text-amber-700 dark:text-stone-400 dark:hover:text-amber-300"
                              >
                                <Star className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      <div
                        className="mt-3 flex items-center justify-between border-t border-stone-900/5 pt-2.5 text-[12px] dark:border-white/5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <label className="flex items-center gap-2 cursor-pointer text-stone-700 dark:text-[#C9C2B2]">
                          <input
                            type="checkbox"
                            checked={nb.autoSync}
                            onChange={(e) =>
                              void onUpsertNotebook({
                                ...nb,
                                autoSync: e.target.checked,
                              })
                            }
                            className="h-4 w-4 rounded accent-amber-600"
                          />
                          <span>Tự động đồng bộ khi lưu ghi chú</span>
                        </label>
                        <span className="font-mono text-[11px] uppercase text-stone-500 dark:text-amber-300/80">
                          {nb.lastSyncStatus}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Selected Notebook Sources Panel */}
          <div className="lg:col-span-7 space-y-4 rounded-3xl border border-stone-900/10 bg-white/65 p-5 backdrop-blur-xl dark:border-amber-200/15 dark:bg-[#161410]/70">
            {selectedNotebook ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-serif text-lg font-bold text-stone-950 dark:text-[#F6F2E9] truncate">
                      Nguồn (Sources) trong "{selectedNotebook.displayName}"
                    </h3>
                    <p className="text-[12.5px] text-stone-500 dark:text-[#9A9281]">
                      Hiển thị trạng thái PROCESSING / ACTIVE / FAILED và liên kết ghi chú trong ứng dụng.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRefreshSources(selectedNotebook)}
                    disabled={!connected || refreshingSources}
                    className="inline-flex items-center gap-2 rounded-xl border border-stone-900/15 bg-white/80 px-3.5 py-2 text-[12.5px] font-semibold text-stone-800 hover:bg-white disabled:opacity-50 cursor-pointer dark:border-amber-200/20 dark:bg-white/[0.06] dark:text-[#F6F2E9]"
                  >
                    {refreshingSources ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <RefreshCw className="h-4 w-4" />
                    )}
                    <span>Tải Sources từ NotebookLM</span>
                  </button>
                </div>

                {sourcesForSelectedNotebook.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-stone-900/15 p-8 text-center text-[13px] text-stone-500 dark:border-amber-200/15 dark:text-[#9A9281]">
                    Chưa có nguồn nào được lưu trong Notebook này. Hãy bấm &ldquo;Tải Sources từ NotebookLM&rdquo; hoặc qua tab Đồng bộ để đẩy ghi chú lên.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[460px] overflow-y-auto pr-1">
                    {sourcesForSelectedNotebook.map((src) => {
                      const badgeCls =
                        STATE_BADGE_STYLES[src.state] ?? STATE_BADGE_STYLES.UNKNOWN;
                      return (
                        <div
                          key={src.id}
                          className="rounded-2xl border border-stone-900/10 bg-white/75 p-3.5 dark:border-white/10 dark:bg-white/[0.03]"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-[13.5px] text-stone-950 dark:text-[#F6F2E9] break-words">
                                  {src.displayName}
                                </span>
                                <span
                                  className={`rounded-md border px-2 py-0.5 font-mono text-[10.5px] font-semibold ${badgeCls}`}
                                >
                                  {src.state}
                                </span>
                                {src.remoteMissing && (
                                  <span className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 text-[10.5px] font-semibold text-rose-700 dark:text-rose-300">
                                    Không còn trên remote
                                  </span>
                                )}
                              </div>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-[11.5px] text-stone-500 dark:text-[#9A9281]">
                                <span className="font-mono">
                                  ID: {src.sourceId.slice(0, 16)}
                                </span>
                                {src.remoteCreateTime && (
                                  <span>
                                    · Tạo:{' '}
                                    {new Date(src.remoteCreateTime).toLocaleString('vi-VN')}
                                  </span>
                                )}
                                {src.lastSyncedAt && (
                                  <span>
                                    · Sync:{' '}
                                    {new Date(src.lastSyncedAt).toLocaleString('vi-VN')}
                                  </span>
                                )}
                              </div>
                              {src.errorMessage && (
                                <p className="mt-1 text-[12px] text-rose-600 dark:text-rose-300">
                                  {src.errorMessage}
                                </p>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5">
                              {src.noteId && (
                                <button
                                  type="button"
                                  onClick={() => onOpenNoteById(src.noteId!)}
                                  className="rounded-lg border border-stone-900/15 bg-white px-2.5 py-1 text-[12px] font-medium text-stone-800 hover:bg-stone-50 cursor-pointer dark:border-white/15 dark:bg-white/5 dark:text-amber-200"
                                >
                                  Mở ghi chú
                                </button>
                              )}
                              {src.originalUrl && (
                                <a
                                  href={src.originalUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-stone-900/15 bg-white px-2.5 py-1 text-[12px] font-medium text-stone-700 hover:bg-stone-50 dark:border-white/15 dark:bg-white/5 dark:text-stone-200"
                                >
                                  <ExternalLink className="h-3 w-3" />
                                  Link
                                </a>
                              )}
                              {src.sourceId && (
                                <button
                                  type="button"
                                  onClick={() => handleCheckSourceStatus(src)}
                                  disabled={!connected || checkingSourceId === src.id}
                                  title="Kiểm tra lại trạng thái PROCESSING/ACTIVE/FAILED"
                                  className="rounded-lg border border-stone-900/15 bg-white p-1.5 text-stone-600 hover:bg-stone-50 disabled:opacity-50 cursor-pointer dark:border-white/15 dark:bg-white/5 dark:text-stone-300"
                                >
                                  {checkingSourceId === src.id ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : (
                                    <RefreshCw className="h-3.5 w-3.5" />
                                  )}
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="p-8 text-center text-[13.5px] text-stone-500 dark:text-[#9A9281]">
                Chọn một Notebook bên trái để xem danh sách nguồn (Sources).
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SYNC CENTER */}
      {activeTab === 'sync' && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-stone-900/10 bg-white/65 p-5 backdrop-blur-xl dark:border-amber-200/15 dark:bg-[#161410]/70 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="font-serif text-lg font-bold text-stone-950 dark:text-[#F6F2E9]">
                  Đồng bộ hai chiều với Google NotebookLM
                </h3>
                <p className="text-[13px] text-stone-600 dark:text-[#A9A190]">
                  Đẩy ghi chú mới/sửa sang NotebookLM dưới dạng Markdown (tự động bỏ qua nếu không đổi) &amp; đồng bộ metadata Sources về ứng dụng.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={syncDirection}
                  onChange={(e) =>
                    setSyncDirection(
                      e.target.value as
                        | 'bidirectional'
                        | 'app_to_notebook'
                        | 'notebook_to_app',
                    )
                  }
                  aria-label="Hướng đồng bộ"
                  className="rounded-xl border border-stone-900/15 bg-white/85 px-3 py-2 text-[13px] font-medium text-stone-800 dark:border-amber-200/20 dark:bg-black/40 dark:text-[#F6F2E9]"
                >
                  <option value="bidirectional">2 chiều (App ↔ NotebookLM)</option>
                  <option value="app_to_notebook">Chỉ đẩy App → NotebookLM</option>
                  <option value="notebook_to_app">Chỉ lấy Metadata NotebookLM → App</option>
                </select>

                <button
                  type="button"
                  onClick={handleRunSync}
                  disabled={!connected || !selectedNotebook || syncingNow}
                  className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2 text-[13px] font-semibold text-[#FAF8F3] hover:bg-stone-800 disabled:opacity-50 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
                >
                  {syncingNow ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <FolderSync className="h-4 w-4" />
                  )}
                  <span>{syncingNow ? 'Đang đồng bộ...' : 'Sync Now'}</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-stone-900/10 bg-stone-50/80 p-3.5 text-[12.5px] text-stone-700 dark:border-white/10 dark:bg-white/[0.03] dark:text-[#C9C2B2]">
              Lưu ý API chính thức: Google Notebook API v1 chỉ trả về metadata của Source (`displayName`, `state`, `originalUrl`, `createTime`) mà không cung cấp endpoint tải toàn văn source hoặc xóa/sửa trực tiếp source cũ, nên quá trình đồng bộ về App chỉ cập nhật metadata và bảo toàn nguyên vẹn ghi chú local.
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Manual Select & Push Notes */}
            <div className="rounded-3xl border border-stone-900/10 bg-white/65 p-5 backdrop-blur-xl dark:border-amber-200/15 dark:bg-[#161410]/70 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-serif text-base font-bold text-stone-950 dark:text-[#F6F2E9]">
                  Chọn ghi chú đẩy thủ công ({selectedNoteIdsForPush.length})
                </h4>
                <button
                  type="button"
                  onClick={handlePushSelectedNotes}
                  disabled={
                    !connected ||
                    !selectedNotebook ||
                    selectedNoteIdsForPush.length === 0 ||
                    pushingSelected
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-[12.5px] font-semibold text-white hover:bg-stone-800 disabled:opacity-50 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
                >
                  {pushingSelected ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UploadCloud className="h-3.5 w-3.5" />
                  )}
                  <span>Gửi tới NotebookLM</span>
                </button>
              </div>

              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {activeNotes.map((note) => {
                  const checked = selectedNoteIdsForPush.includes(note.id);
                  const mapped = selectedNotebook
                    ? notebookSources.find(
                        (s) =>
                          s.notebookId === selectedNotebook.notebookId &&
                          s.noteId === note.id,
                      )
                    : undefined;
                  return (
                    <label
                      key={note.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-stone-900/10 bg-white/75 px-3 py-2.5 cursor-pointer hover:bg-white dark:border-white/10 dark:bg-white/[0.03]"
                    >
                      <span className="flex min-w-0 items-center gap-2.5">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setSelectedNoteIdsForPush((prev) =>
                              e.target.checked
                                ? [...prev, note.id]
                                : prev.filter((id) => id !== note.id),
                            );
                          }}
                          className="h-4 w-4 rounded accent-amber-600"
                        />
                        <span className="truncate text-[13px] font-medium text-stone-900 dark:text-[#F6F2E9]">
                          {note.title || '(Không tiêu đề)'}
                        </span>
                      </span>
                      {mapped && (
                        <span
                          className={`shrink-0 rounded-md border px-2 py-0.5 font-mono text-[10.5px] ${
                            STATE_BADGE_STYLES[mapped.state] ?? STATE_BADGE_STYLES.UNKNOWN
                          }`}
                        >
                          {mapped.state}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Sync History */}
            <div className="rounded-3xl border border-stone-900/10 bg-white/65 p-5 backdrop-blur-xl dark:border-amber-200/15 dark:bg-[#161410]/70 space-y-4">
              <h4 className="font-serif text-base font-bold text-stone-950 dark:text-[#F6F2E9]">
                Lịch sử đồng bộ ({syncHistory.length})
              </h4>

              {syncHistory.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-900/15 p-6 text-center text-[13px] text-stone-500 dark:border-amber-200/15 dark:text-[#9A9281]">
                  Chưa có nhật ký đồng bộ nào.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[340px] overflow-y-auto pr-1">
                  {syncHistory.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-stone-900/10 bg-white/75 p-3 text-[12.5px] dark:border-white/10 dark:bg-white/[0.03]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 font-semibold">
                          {item.status === 'success' ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                          ) : item.status === 'failed' ? (
                            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                          ) : (
                            <Clock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                          )}
                          <span className="text-stone-900 dark:text-[#F6F2E9]">
                            {item.action}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-stone-400">
                          {new Date(item.createdAt).toLocaleTimeString('vi-VN')}
                        </span>
                      </div>
                      <p className="mt-1 text-stone-600 dark:text-[#C9C2B2]">
                        {item.message}
                      </p>
                      {item.status === 'failed' && item.retryable && (
                        <button
                          type="button"
                          onClick={() => handleRetryHistoryItem(item)}
                          disabled={!connected || retryingHistoryId === item.id}
                          className="mt-2 inline-flex items-center gap-1 rounded-lg border border-amber-600/30 bg-amber-500/10 px-2.5 py-1 text-[11.5px] font-semibold text-amber-800 hover:bg-amber-500/20 disabled:opacity-50 cursor-pointer dark:text-amber-300"
                        >
                          {retryingHistoryId === item.id ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3 w-3" />
                          )}
                          <span>Thử lại</span>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: GEMINI SUMMARIZE */}
      {activeTab === 'summarize' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-3xl border border-stone-900/10 bg-white/65 p-5 backdrop-blur-xl dark:border-amber-200/15 dark:bg-[#161410]/70 space-y-4">
            <h3 className="font-serif text-lg font-bold text-stone-950 dark:text-[#F6F2E9]">
              Cấu hình Tóm tắt (Gemini API)
            </h3>

            <div className="space-y-3 text-[13px]">
              <div>
                <label className="block font-semibold mb-1 text-stone-800 dark:text-[#EAE4D7]">
                  Phạm vi ghi chú
                </label>
                <select
                  value={summarizeScope}
                  onChange={(e) =>
                    setSummarizeScope(e.target.value as 'selected' | 'folder' | 'all')
                  }
                  className="w-full rounded-xl border border-stone-900/15 bg-white/85 px-3 py-2 dark:border-amber-200/20 dark:bg-black/40"
                >
                  <option value="all">Tất cả ghi chú đang hoạt động ({activeNotes.length})</option>
                  <option value="folder">Theo thư mục</option>
                  <option value="selected">Chọn thủ công từng ghi chú</option>
                </select>
              </div>

              {summarizeScope === 'folder' && (
                <div>
                  <label className="block font-semibold mb-1 text-stone-800 dark:text-[#EAE4D7]">
                    Thư mục nguồn
                  </label>
                  <select
                    value={summarizeFolder}
                    onChange={(e) => setSummarizeFolder(e.target.value as NoteFolder)}
                    className="w-full rounded-xl border border-stone-900/15 bg-white/85 px-3 py-2 dark:border-amber-200/20 dark:bg-black/40"
                  >
                    <option value="philosophy">Triết học &amp; Suy ngẫm</option>
                    <option value="journal">Nhật ký cá nhân</option>
                    <option value="reading">Đọc sách &amp; Trích dẫn</option>
                    <option value="ideas">Ý tưởng sáng tạo</option>
                  </select>
                </div>
              )}

              {summarizeScope === 'selected' && (
                <div className="space-y-1.5 max-h-44 overflow-y-auto rounded-xl border border-stone-900/10 bg-white/60 p-2.5 dark:border-white/10 dark:bg-black/25">
                  {activeNotes.map((n) => (
                    <label
                      key={n.id}
                      className="flex items-center gap-2 py-1 text-[12.5px] cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={summarizeSelectedIds.includes(n.id)}
                        onChange={(e) => {
                          setSummarizeSelectedIds((prev) =>
                            e.target.checked
                              ? [...prev, n.id]
                              : prev.filter((id) => id !== n.id),
                          );
                        }}
                        className="h-4 w-4 rounded accent-amber-600"
                      />
                      <span className="truncate">{n.title || '(Không tiêu đề)'}</span>
                    </label>
                  ))}
                </div>
              )}

              <div>
                <label className="block font-semibold mb-1 text-stone-800 dark:text-[#EAE4D7]">
                  Phong cách tóm tắt
                </label>
                <select
                  value={summarizeStyle}
                  onChange={(e) =>
                    setSummarizeStyle(e.target.value as 'concise' | 'balanced' | 'detailed')
                  }
                  className="w-full rounded-xl border border-stone-900/15 bg-white/85 px-3 py-2 dark:border-amber-200/20 dark:bg-black/40"
                >
                  <option value="concise">Cô đọng (150–250 từ)</option>
                  <option value="balanced">Cân bằng &amp; Mạch lạc</option>
                  <option value="detailed">Phân tích sâu &amp; Liên kết ý</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-stone-800 dark:text-[#EAE4D7]">
                  Chủ đề trọng tâm (tùy chọn)
                </label>
                <input
                  type="text"
                  value={summarizeTopic}
                  onChange={(e) => setSummarizeTopic(e.target.value)}
                  placeholder="Ví dụ: Tổng hợp bài học triết học & thói quen"
                  className="w-full rounded-xl border border-stone-900/15 bg-white/85 px-3 py-2 dark:border-amber-200/20 dark:bg-black/40"
                />
              </div>

              <button
                type="button"
                onClick={handleSummarize}
                disabled={summarizing}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-[13px] font-semibold text-[#FAF8F3] hover:bg-stone-800 disabled:opacity-50 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
              >
                {summarizing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                <span>{summarizing ? 'Gemini đang tổng hợp...' : 'Tóm tắt với Gemini'}</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-3xl border border-stone-900/10 bg-white/65 p-5 backdrop-blur-xl dark:border-amber-200/15 dark:bg-[#161410]/70 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-serif text-lg font-bold text-stone-950 dark:text-[#F6F2E9]">
                Kết quả tóm tắt
              </h3>
              {summaryResult && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSaveSummaryAsNote}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-900/15 bg-white/85 px-3 py-1.5 text-[12.5px] font-semibold text-stone-800 hover:bg-white cursor-pointer dark:border-amber-200/20 dark:bg-white/[0.06] dark:text-[#F6F2E9]"
                  >
                    <FilePlus2 className="h-3.5 w-3.5" />
                    <span>Lưu thành ghi chú mới</span>
                  </button>
                  <button
                    type="button"
                    onClick={handlePushSummaryToNotebook}
                    disabled={!connected || !selectedNotebook || pushingSummary}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3 py-1.5 text-[12.5px] font-semibold text-white hover:bg-stone-800 disabled:opacity-50 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
                  >
                    {pushingSummary ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <UploadCloud className="h-3.5 w-3.5" />
                    )}
                    <span>Đẩy lên NotebookLM</span>
                  </button>
                </div>
              )}
            </div>

            {summaryResult ? (
              <div className="space-y-4">
                <div className="text-[12px] font-mono text-stone-500 dark:text-amber-300/80">
                  Tổng hợp từ {summaryResult.noteCountUsed} ghi chú · Model: {summaryResult.modelUsed}
                </div>
                <div className="whitespace-pre-wrap rounded-2xl border border-stone-900/10 bg-white/80 p-4 text-[13.5px] leading-relaxed text-stone-900 dark:border-white/10 dark:bg-black/30 dark:text-[#F4F1EA] max-h-[420px] overflow-y-auto">
                  {summaryResult.markdown}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-stone-900/15 p-10 text-center text-[13px] text-stone-500 dark:border-amber-200/15 dark:text-[#9A9281]">
                Chọn phạm vi ghi chú bên trái và bấm &ldquo;Tóm tắt với Gemini&rdquo; để tạo bản tổng hợp, sau đó bạn có thể lưu thành ghi chú hoặc đẩy trực tiếp lên Google NotebookLM.
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ASK AI (GROUNDED IN NOTES) */}
      {activeTab === 'ask' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Conversation History Sidebar */}
          <div className="lg:col-span-4 rounded-3xl border border-stone-900/10 bg-white/65 p-4 backdrop-blur-xl dark:border-amber-200/15 dark:bg-[#161410]/70 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-base font-bold text-stone-950 dark:text-[#F6F2E9]">
                Lịch sử Hỏi đáp ({aiConversations.length})
              </h3>
              <button
                type="button"
                onClick={() => onSelectAiConv(null)}
                className="inline-flex items-center gap-1 rounded-xl bg-stone-900 px-2.5 py-1.5 text-[12px] font-semibold text-white hover:bg-stone-800 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Phiên mới</span>
              </button>
            </div>

            <div className="space-y-2 text-[12.5px]">
              <select
                value={askFolderFilter}
                onChange={(e) => setAskFolderFilter(e.target.value)}
                aria-label="Lọc theo thư mục"
                className="w-full rounded-xl border border-stone-900/15 bg-white/85 px-3 py-1.5 dark:border-amber-200/20 dark:bg-black/40"
              >
                <option value="all">Mọi thư mục ({activeNotes.length})</option>
                <option value="philosophy">Triết học &amp; Suy ngẫm</option>
                <option value="journal">Nhật ký cá nhân</option>
                <option value="reading">Đọc sách &amp; Trích dẫn</option>
                <option value="ideas">Ý tưởng sáng tạo</option>
              </select>

              <select
                value={askTagFilter}
                onChange={(e) => setAskTagFilter(e.target.value)}
                aria-label="Lọc theo thẻ"
                className="w-full rounded-xl border border-stone-900/15 bg-white/85 px-3 py-1.5 dark:border-amber-200/20 dark:bg-black/40"
              >
                <option value="all">Mọi thẻ (Tags)</option>
                {availableTags.map((t) => (
                  <option key={t} value={t}>
                    #{t}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1">
              {aiConversations.map((conv) => (
                <div
                  key={conv.id}
                  onClick={() => onSelectAiConv(conv.id)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-[12.5px] cursor-pointer ${
                    activeAiConvId === conv.id
                      ? 'border-amber-600/40 bg-amber-50/80 font-semibold dark:border-amber-400/40 dark:bg-amber-400/10'
                      : 'border-stone-900/10 bg-white/60 hover:bg-white dark:border-white/10 dark:bg-white/[0.03]'
                  }`}
                >
                  <span className="truncate">{conv.title}</span>
                  <button
                    type="button"
                    aria-label="Xóa phiên hỏi đáp"
                    onClick={(e) => {
                      e.stopPropagation();
                      void onDeleteAiConv(conv.id);
                    }}
                    className="rounded p-1 text-stone-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Chat Thread */}
          <div className="lg:col-span-8 flex flex-col rounded-3xl border border-stone-900/10 bg-white/65 p-5 backdrop-blur-xl dark:border-amber-200/15 dark:bg-[#161410]/70 space-y-4">
            <div className="rounded-xl border border-amber-500/25 bg-amber-50/75 px-3.5 py-2 text-[12px] text-amber-900 dark:border-amber-400/20 dark:bg-amber-950/30 dark:text-amber-200">
              {askDisclaimer}
            </div>

            <div className="flex-1 space-y-3 min-h-[280px] max-h-[420px] overflow-y-auto pr-1">
              {activeAiMessages.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-stone-900/15 p-8 text-center text-[13px] text-stone-500 dark:border-amber-200/15 dark:text-[#9A9281]">
                  Hãy đặt câu hỏi dựa trên kho ghi chú của bạn (ví dụ: &ldquo;Tổng hợp các nguyên lý sống trong thư mục Triết học&rdquo; hoặc &ldquo;Tôi đã ghi chú gì về thói quen đọc sách?&rdquo;).
                </div>
              ) : (
                activeAiMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-2xl p-3.5 text-[13.5px] ${
                      msg.role === 'user'
                        ? 'ml-auto max-w-[85%] bg-stone-900 text-[#FAF8F3] dark:bg-amber-400/20 dark:text-amber-100 border border-amber-300/20'
                        : 'mr-auto max-w-[95%] border border-stone-900/10 bg-white/85 text-stone-900 dark:border-white/10 dark:bg-black/35 dark:text-[#F4F1EA]'
                    }`}
                  >
                    <div className="whitespace-pre-wrap leading-relaxed">{msg.content}</div>
                    {msg.role === 'assistant' && msg.citedNotes.length > 0 && (
                      <div className="mt-3 border-t border-stone-900/10 pt-2 dark:border-white/10">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500 dark:text-amber-300/80 mb-1.5">
                          Ghi chú trích dẫn
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {msg.citedNotes.map((cite) => (
                            <button
                              key={cite.noteId}
                              type="button"
                              onClick={() => onOpenNoteById(cite.noteId)}
                              className="rounded-lg border border-stone-900/15 bg-white px-2.5 py-1 text-[11.5px] font-medium text-stone-800 hover:bg-amber-50 cursor-pointer dark:border-amber-200/20 dark:bg-white/5 dark:text-amber-200"
                            >
                              {cite.title}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAskQuestion} className="flex gap-2">
              <input
                type="text"
                value={askQuestion}
                onChange={(e) => setAskQuestion(e.target.value)}
                placeholder="Đặt câu hỏi dựa trên ghi chú của bạn..."
                disabled={asking}
                className="min-w-0 flex-1 rounded-xl border border-stone-900/15 bg-white/90 px-4 py-2.5 text-[13.5px] text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-600/35 dark:border-amber-200/20 dark:bg-black/40 dark:text-[#F6F2E9]"
              />
              <button
                type="submit"
                disabled={!askQuestion.trim() || asking}
                className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-[13px] font-semibold text-[#FAF8F3] hover:bg-stone-800 disabled:opacity-50 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
              >
                {asking ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>Hỏi AI</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

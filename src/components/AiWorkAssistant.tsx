import {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertTriangle,
  Bot,
  CalendarRange,
  Check,
  CheckCircle2,
  Compass,
  Copy,
  FileText,
  ListTodo,
  Loader2,
  Menu,
  MessageSquarePlus,
  Mic,
  MicOff,
  Moon,
  Pause,
  Play,
  Radio,
  Send,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Square,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {useSpeechSynthesis} from '../hooks/useSpeechSynthesis';
import {useVoiceInput, VoiceInputEngine} from '../hooks/useVoiceInput';
import {
  AiProposedAction,
  AiProposedTaskPayload,
  ChatConversation,
  ChatbotSettings,
  ChatMessage,
  Note,
  NoteFolder,
  PendingBulkConfirmation,
  PlanItem,
  SettingsCategoryId,
  TaskItem,
  TaskPriority,
  TaskStatus,
  ThemeMode,
  VisionBoard,
} from '../types/note';

interface AiWorkAssistantProps {
  notes: Note[];
  tasks: TaskItem[];
  plans: PlanItem[];
  visionBoards: VisionBoard[];
  conversations: ChatConversation[];
  activeConversationId: string | null;
  onSelectConversation: (id: string) => void;
  onCreateConversation: () => string;
  onDeleteConversation: (id: string) => void;
  onClearAllConversations: () => void;
  onUpdateConversationMessages: (id: string, messages: ChatMessage[], title?: string) => void;
  onCreateTasksFromAi: (
    items: Array<{
      title: string;
      description: string;
      dueDate: string;
      priority: TaskPriority;
      status: TaskStatus;
    }>,
  ) => void;
  onUpdateTasksFromAi: (
    items: Array<{
      id?: string;
      title: string;
      description: string;
      dueDate: string;
      priority: TaskPriority;
      status: TaskStatus;
    }>,
  ) => void;
  onCreateNoteFromAi: (payload: {
    title: string;
    content: string;
    folder: NoteFolder;
    tags: string[];
  }) => string;
  onUpdateNoteFromAi: (payload: {
    id?: string;
    title: string;
    content: string;
    folder: NoteFolder;
    tags: string[];
  }) => string | undefined;
  onCreatePlanFromAi: (planPayload: {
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
  }) => string;
  onUpdatePlanFromAi: (payload: {
    id?: string;
    title: string;
    description: string;
    startDate: string;
    endDate: string;
    priority: TaskPriority;
    status?: PlanItem['status'];
  }) => string | undefined;
  onCreateVisionGoalFromAi: (payload: {
    boardId?: string;
    boardTitle: string;
    goalTitle: string;
    description: string;
    steps: string[];
  }) => string;
  onExecuteBulkConfirmation: (confirmation: PendingBulkConfirmation) => void;
  onOpenNoteById: (noteId: string) => void;
  onOpenTaskManager: () => void;
  onOpenPlanner: (planId?: string) => void;
  onPersistBeforeAiCall: () => void;
  pendingQuickPrompt?: string | null;
  onConsumeQuickPrompt?: () => void;
  onOpenMobileMenu: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  chatbotSettings?: ChatbotSettings;
  shareNotesWithAi?: boolean;
  userDisplayName?: string;
  userPhotoURL?: string;
  onOpenSettings?: (category?: SettingsCategoryId) => void;
  onNotifyAiError?: (message: string) => void;
}

const QUICK_PROMPTS = [
  {
    label: 'Tạo việc thông minh',
    prompt: 'Klishko hãy tạo giúp tôi công việc học lập trình C vào thứ hai, ưu tiên cao.',
  },
  {
    label: 'Phân tích & tóm tắt ghi chú',
    prompt: 'Klishko hãy đọc, tóm tắt các ghi chú gần đây của tôi và đề xuất việc cần ưu tiên tuần này.',
  },
  {
    label: 'Lập kế hoạch & lộ trình',
    prompt: 'Klishko hãy giúp tôi lập một kế hoạch học tập và làm việc cho 7 ngày tới trong Visual Planner.',
  },
  {
    label: 'Đặt mục tiêu Vision Board',
    prompt: 'Klishko hãy đề xuất một mục tiêu trọng tâm tháng này kèm các bước thực hiện để đưa vào Vision Board.',
  },
];

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Thấp',
  medium: 'Trung bình',
  high: 'Cao',
  urgent: 'Khẩn cấp',
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  pending: 'Pending (Chờ làm)',
  in_progress: 'In Progress (Đang làm)',
  completed: 'Completed (Hoàn thành)',
};

const FOLDER_LABELS: Record<NoteFolder, string> = {
  philosophy: 'Triết học',
  journal: 'Nhật ký',
  reading: 'Đọc sách',
  ideas: 'Ý tưởng',
};

const SETTINGS_LABELS: Record<SettingsCategoryId, string> = {
  account: 'Tài khoản & Google',
  profile: 'Hồ sơ cá nhân',
  appearance: 'Giao diện & Theme',
  'ai-api': 'AI & Gemini API',
  chatbot: 'Cài đặt Chatbot',
  voice: 'Klishko Voice Settings',
  planner: 'Cài đặt Planner',
  music: 'Nhạc nền',
  notifications: 'Thông báo',
  backup: 'Dữ liệu & Sao lưu',
  privacy: 'Bảo mật & Riêng tư',
  about: 'Giới thiệu & Phản hồi',
};

export function AiWorkAssistant({
  notes,
  tasks,
  plans,
  visionBoards,
  conversations,
  activeConversationId,
  onSelectConversation,
  onCreateConversation,
  onDeleteConversation,
  onClearAllConversations,
  onUpdateConversationMessages,
  onCreateTasksFromAi,
  onUpdateTasksFromAi,
  onCreateNoteFromAi,
  onUpdateNoteFromAi,
  onCreatePlanFromAi,
  onUpdatePlanFromAi,
  onCreateVisionGoalFromAi,
  onExecuteBulkConfirmation,
  onOpenNoteById,
  onOpenTaskManager,
  onOpenPlanner,
  onPersistBeforeAiCall,
  pendingQuickPrompt,
  onConsumeQuickPrompt,
  onOpenMobileMenu,
  theme,
  onToggleTheme,
  chatbotSettings,
  shareNotesWithAi = true,
  userDisplayName = 'Ngài',
  userPhotoURL,
  onOpenSettings,
  onNotifyAiError,
}: AiWorkAssistantProps) {
  const assistantEnabled = chatbotSettings?.assistantEnabled ?? true;
  const effectiveAllowNotes =
    shareNotesWithAi !== false && (chatbotSettings?.allowNoteAccess ?? true);
  const excludeArchivedNotes = chatbotSettings?.excludeArchivedNotes ?? false;
  const excludeSensitiveTaggedNotes =
    chatbotSettings?.excludeSensitiveTaggedNotes ?? true;

  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState<ChatMessage | null>(null);
  const [confirmDeleteChatId, setConfirmDeleteChatId] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [showVoicePanel, setShowVoicePanel] = useState(false);
  const [voiceChatActive, setVoiceChatActive] = useState(false);
  const [autoSendVoice, setAutoSendVoice] = useState(true);
  const [handsFreeLoop, setHandsFreeLoop] = useState(false);
  const [showHistoryMobile, setShowHistoryMobile] = useState(false);
  const [editingActionTask, setEditingActionTask] = useState<{
    messageId: string;
    actionId: string;
    taskIndex: number;
    draft: AiProposedTaskPayload;
  } | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const activeStreamTargetRef = useRef<{
    convId: string;
    baseMessages: ChatMessage[];
    replyText: string;
    modelUsed?: string;
    fallbackUsed?: boolean;
  } | null>(null);
  const lastSubmittedRef = useRef<{key: string; time: number} | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const handleSendRef = useRef<(overrideText?: string) => void>(() => {});
  const prevTtsStatusRef = useRef<string>('idle');
  const voiceChatTurnWaitingTtsRef = useRef(false);

  const tts = useSpeechSynthesis();
  const voice = useVoiceInput({
    language: tts.prefs.languageCode.startsWith('ru') ? 'ru-RU' : 'vi-VN',
    onFinalTranscript: (transcript) => {
      const cleaned = transcript.trim();
      if (!cleaned) return;
      if (voiceChatActive || autoSendVoice) {
        if (voiceChatActive) {
          voiceChatTurnWaitingTtsRef.current = true;
        }
        handleSendRef.current(cleaned);
      } else {
        setInput((prev) => (prev.trim() ? `${prev.trim()} ${cleaned}` : cleaned));
        textareaRef.current?.focus();
      }
    },
  });

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId],
  );

  const displayedMessages = useMemo(() => {
    const base = activeConversation?.messages ?? [];
    return streamingMessage ? [...base, streamingMessage] : base;
  }, [activeConversation?.messages, streamingMessage]);

  useEffect(() => {
    if (pendingQuickPrompt && !isSending) {
      setInput(pendingQuickPrompt);
      onConsumeQuickPrompt?.();
    }
  }, [pendingQuickPrompt, isSending, onConsumeQuickPrompt]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [displayedMessages.length, streamingMessage?.text, isSending]);

  // Auto-resize composer textarea cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 144)}px`;
  }, [input]);

  // Cancel any active stream on unmount
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  // Natural barge-in: stop AI voice playback if user starts speaking
  useEffect(() => {
    if (voice.status === 'listening' && tts.status !== 'idle') {
      tts.stop();
    }
  }, [voice.status, tts]);

  // Hands-free Voice Chat loop: re-open mic after Klishko finishes speaking a voice-chat turn
  useEffect(() => {
    const prevStatus = prevTtsStatusRef.current;
    prevTtsStatusRef.current = tts.status;
    if (
      voiceChatActive &&
      handsFreeLoop &&
      voiceChatTurnWaitingTtsRef.current &&
      (prevStatus === 'speaking' || prevStatus === 'loading') &&
      tts.status === 'idle' &&
      !isSending &&
      voice.status === 'idle'
    ) {
      voiceChatTurnWaitingTtsRef.current = false;
      const timer = window.setTimeout(() => {
        voice.startListening();
      }, 450);
      return () => window.clearTimeout(timer);
    }
  }, [voiceChatActive, handsFreeLoop, tts.status, isSending, voice]);

  // Only pass notes the user is allowed to access per Privacy + Chatbot permissions
  const accessibleNotes = useMemo(() => {
    if (!effectiveAllowNotes) return [];
    const sensitiveTagSet = new Set(['private', 'secret', 'riêng tư', 'mật']);
    return notes.filter((n) => {
      if (n.trashed) return false;
      if (excludeArchivedNotes && n.archived) return false;
      if (
        excludeSensitiveTaggedNotes &&
        n.tags.some((t) => sensitiveTagSet.has(t.trim().toLowerCase()))
      ) {
        return false;
      }
      return true;
    });
  }, [notes, effectiveAllowNotes, excludeArchivedNotes, excludeSensitiveTaggedNotes]);

  const handleCopyMessage = async (msgId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(msgId);
      window.setTimeout(() => {
        setCopiedMsgId((prev) => (prev === msgId ? null : prev));
      }, 2000);
    } catch {
      // Ignore clipboard permission failure
    }
  };

  const handleStopStreaming = () => {
    const controller = abortControllerRef.current;
    if (!controller) return;
    controller.abort();
    abortControllerRef.current = null;

    const currentStream = activeStreamTargetRef.current;
    if (currentStream) {
      const partialText = currentStream.replyText.trim();
      if (partialText) {
        const stoppedMsg: ChatMessage = {
          id: `msg-${Date.now()}-a`,
          role: 'assistant',
          text: partialText,
          timestamp: new Date().toISOString(),
          modelUsed: currentStream.modelUsed,
          fallbackUsed: currentStream.fallbackUsed,
          stopped: true,
        };
        onUpdateConversationMessages(currentStream.convId, [
          ...currentStream.baseMessages,
          stoppedMsg,
        ]);
      }
      activeStreamTargetRef.current = null;
    }
    setStreamingMessage(null);
    setIsSending(false);
  };

  const handleSendMessage = async (overrideText?: string) => {
    if (!assistantEnabled) return;
    const text = (overrideText ?? input).trim();
    if (!text || isSending) return;

    const nowMs = Date.now();
    const dedupKey = `${activeConversationId ?? 'new'}::${text}`;
    if (
      lastSubmittedRef.current &&
      lastSubmittedRef.current.key === dedupKey &&
      nowMs - lastSubmittedRef.current.time < 1500
    ) {
      return;
    }
    lastSubmittedRef.current = {key: dedupKey, time: nowMs};

    onPersistBeforeAiCall();

    const targetConvId = activeConversationId ?? onCreateConversation();
    const existingMessages =
      conversations.find((c) => c.id === targetConvId)?.messages ?? [];

    const userMsg: ChatMessage = {
      id: `msg-${Date.now()}-u`,
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...existingMessages, userMsg];
    const autoTitle =
      existingMessages.length === 0
        ? text.slice(0, 44) + (text.length > 44 ? '…' : '')
        : undefined;

    onUpdateConversationMessages(targetConvId, nextMessages, autoTitle);
    if (!overrideText) setInput('');

    const tempStreamId = `msg-${Date.now()}-stream`;
    setIsSending(true);
    setStreamingMessage({
      id: tempStreamId,
      role: 'assistant',
      text: '',
      timestamp: new Date().toISOString(),
      streaming: true,
    });

    const controller = new AbortController();
    abortControllerRef.current = controller;
    activeStreamTargetRef.current = {
      convId: targetConvId,
      baseMessages: nextMessages,
      replyText: '',
    };

    try {
      const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const res = await fetch('/api/ai-assistant/chat/stream', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        signal: controller.signal,
        body: JSON.stringify({
          requestId,
          message: text,
          history: existingMessages.slice(-12).map((m) => ({
            role: m.role,
            text: m.text,
          })),
          notes: accessibleNotes.map((n) => ({
            id: n.id,
            title: n.title,
            content: n.content,
            folder: n.folder,
            tags: n.tags,
            pinned: n.pinned,
            updatedAt: n.updatedAt,
          })),
          tasks: tasks.map((t) => ({
            id: t.id,
            title: t.title,
            description: t.description,
            dueDate: t.dueDate,
            priority: t.priority,
            status: t.status,
          })),
          plans: plans.map((p) => ({
            id: p.id,
            title: p.title,
            description: p.description,
            startDate: p.startDate,
            endDate: p.endDate,
            priority: p.priority,
            status: p.status,
          })),
          visionBoards: visionBoards.map((vb) => ({
            id: vb.id,
            title: vb.title,
            description: vb.description,
            goals: vb.cards.slice(0, 10).map((c) => ({
              title: c.title,
              author: c.author,
              quoteText: c.quoteText?.slice(0, 150),
            })),
          })),
          assistantConfig: {
            language: chatbotSettings?.language ?? 'vi',
            responseStyle: chatbotSettings?.responseStyle ?? 'balanced',
            allowNoteAccess: effectiveAllowNotes,
          },
        }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('text/event-stream') || !res.body) {
        let errorMsg =
          'Klishko Assistant hiện không khả dụng, thưa Ngài. Vui lòng kiểm tra AI API Manager.';
        try {
          const errJson = (await res.json()) as {error?: string};
          if (errJson.error) errorMsg = errJson.error;
        } catch {
          // Use default fallback message
        }
        onNotifyAiError?.(errorMsg);
        const errMsg: ChatMessage = {
          id: `msg-${Date.now()}-err`,
          role: 'assistant',
          text: errorMsg,
          timestamp: new Date().toISOString(),
          error: true,
        };
        onUpdateConversationMessages(targetConvId, [...nextMessages, errMsg]);
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let sseBuffer = '';
      let streamCompleted = false;

      const processSseBlock = (block: string) => {
        const lines = block.split('\n');
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue;
          const jsonStr = line.slice(6).trim();
          if (!jsonStr) continue;
          let evt: Record<string, unknown>;
          try {
            evt = JSON.parse(jsonStr) as Record<string, unknown>;
          } catch {
            continue;
          }

          if (evt.type === 'meta') {
            const modelUsed =
              typeof evt.modelUsed === 'string' ? evt.modelUsed : undefined;
            const fallbackUsed = Boolean(evt.fallbackUsed);
            if (activeStreamTargetRef.current) {
              activeStreamTargetRef.current.modelUsed = modelUsed;
              activeStreamTargetRef.current.fallbackUsed = fallbackUsed;
            }
            setStreamingMessage((prev) =>
              prev ? {...prev, modelUsed, fallbackUsed} : prev,
            );
          } else if (evt.type === 'delta' && typeof evt.text === 'string') {
            if (activeStreamTargetRef.current) {
              activeStreamTargetRef.current.replyText += evt.text;
            }
            setStreamingMessage((prev) =>
              prev ? {...prev, text: prev.text + evt.text} : prev,
            );
          } else if (evt.type === 'error') {
            streamCompleted = true;
            const errText =
              typeof evt.error === 'string'
                ? evt.error
                : 'Không thể nhận phản hồi từ Klishko Assistant, thưa Ngài.';
            onNotifyAiError?.(errText);
            const errMsg: ChatMessage = {
              id: `msg-${Date.now()}-err`,
              role: 'assistant',
              text: errText,
              timestamp: new Date().toISOString(),
              error: true,
            };
            onUpdateConversationMessages(targetConvId, [...nextMessages, errMsg]);
          } else if (evt.type === 'done') {
            streamCompleted = true;
            const finalText =
              typeof evt.reply === 'string' && evt.reply.trim()
                ? evt.reply.trim()
                : activeStreamTargetRef.current?.replyText.trim() ||
                  'Dạ thưa Ngài, Klishko đã xử lý yêu cầu của Sir.';

            const rawProposed = Array.isArray(evt.proposedActions)
              ? (evt.proposedActions as AiProposedAction[])
              : undefined;
            const pendingConf = evt.pendingConfirmation as
              | PendingBulkConfirmation
              | undefined;
            const normalizedConfirmation =
              pendingConf &&
              pendingConf.actionType &&
              pendingConf.actionType !== 'none' &&
              Array.isArray(pendingConf.targetIds) &&
              pendingConf.targetIds.length > 0
                ? pendingConf
                : undefined;

            const assistantMsg: ChatMessage = {
              id: `msg-${Date.now()}-a`,
              role: 'assistant',
              text: finalText,
              timestamp: new Date().toISOString(),
              modelUsed:
                typeof evt.modelUsed === 'string'
                  ? evt.modelUsed
                  : activeStreamTargetRef.current?.modelUsed,
              fallbackUsed: Boolean(
                evt.fallbackUsed ?? activeStreamTargetRef.current?.fallbackUsed,
              ),
              matchedNoteIds: Array.isArray(evt.matchedNoteIds)
                ? (evt.matchedNoteIds as string[])
                : [],
              ...(rawProposed && rawProposed.length > 0
                ? {proposedActions: rawProposed}
                : {}),
              ...(normalizedConfirmation
                ? {pendingConfirmation: normalizedConfirmation}
                : {}),
            };

            onUpdateConversationMessages(targetConvId, [...nextMessages, assistantMsg]);
            // Trigger auto-TTS ONLY for newly generated AI responses in this session
            tts.speakNewReplyIfEnabled(assistantMsg.id, assistantMsg.text);
          }
        }
      };

      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, {stream: true});
        let boundary = sseBuffer.indexOf('\n\n');
        while (boundary !== -1) {
          const block = sseBuffer.slice(0, boundary);
          sseBuffer = sseBuffer.slice(boundary + 2);
          processSseBlock(block);
          boundary = sseBuffer.indexOf('\n\n');
        }
      }

      if (sseBuffer.trim()) {
        processSseBlock(sseBuffer);
      }

      if (!streamCompleted && !controller.signal.aborted) {
        const fallbackText =
          activeStreamTargetRef.current?.replyText.trim() || '';
        if (fallbackText) {
          const fallbackMsg: ChatMessage = {
            id: `msg-${Date.now()}-a`,
            role: 'assistant',
            text: fallbackText,
            timestamp: new Date().toISOString(),
            modelUsed: activeStreamTargetRef.current?.modelUsed,
            fallbackUsed: activeStreamTargetRef.current?.fallbackUsed,
          };
          onUpdateConversationMessages(targetConvId, [...nextMessages, fallbackMsg]);
          tts.speakNewReplyIfEnabled(fallbackMsg.id, fallbackMsg.text);
        }
      }
    } catch (err) {
      if ((err as {name?: string})?.name === 'AbortError') {
        return;
      }
      const offlineMsg = 'Mất kết nối tới máy chủ Gemini. Vui lòng thử lại sau.';
      onNotifyAiError?.(offlineMsg);
      const errMsg: ChatMessage = {
        id: `msg-${Date.now()}-err`,
        role: 'assistant',
        text: offlineMsg,
        timestamp: new Date().toISOString(),
        error: true,
      };
      onUpdateConversationMessages(targetConvId, [...nextMessages, errMsg]);
    } finally {
      abortControllerRef.current = null;
      activeStreamTargetRef.current = null;
      setStreamingMessage(null);
      setIsSending(false);
    }
  };

  handleSendRef.current = (overrideText?: string) => {
    void handleSendMessage(overrideText);
  };

  const toggleVoiceChatMode = () => {
    if (voiceChatActive) {
      setVoiceChatActive(false);
      setHandsFreeLoop(false);
      voiceChatTurnWaitingTtsRef.current = false;
      voice.cancelListening();
      return;
    }
    setVoiceChatActive(true);
    tts.updatePrefs({
      enabled: true,
      autoSpeak: true,
      muted: false,
    });
    if (voice.voiceSupported && voice.status === 'idle' && !isSending) {
      voice.startListening();
    }
  };

  const resolveProposedAction = (
    messageId: string,
    actionId: string,
    decision: 'confirmed' | 'cancelled',
  ) => {
    if (!activeConversation) return;
    const msg = activeConversation.messages.find((m) => m.id === messageId);
    const action = msg?.proposedActions?.find((a) => a.id === actionId);
    if (!action || action.status !== 'pending') return;

    let createdId: string | undefined;

    if (decision === 'confirmed') {
      if (action.kind === 'create_tasks' && action.tasks?.length) {
        onCreateTasksFromAi(
          action.tasks.map((t) => ({
            title: t.title,
            description: t.description,
            dueDate: t.dueDate,
            priority: t.priority,
            status: t.status,
          })),
        );
      } else if (action.kind === 'update_tasks' && action.tasks?.length) {
        onUpdateTasksFromAi(action.tasks);
      } else if (action.kind === 'create_note' && action.note) {
        createdId = onCreateNoteFromAi(action.note);
      } else if (action.kind === 'update_note' && action.note) {
        createdId = onUpdateNoteFromAi(action.note) ?? action.note.id;
      } else if (action.kind === 'create_plan' && action.plan) {
        createdId = onCreatePlanFromAi({
          title: action.plan.title,
          description: action.plan.description,
          startDate: action.plan.startDate,
          endDate: action.plan.endDate,
          priority: action.plan.priority,
          coverStyle: action.plan.coverStyle ?? 'strategy',
          imageSuggestion: action.plan.imageSuggestion ?? '',
          tasks: action.plan.tasks ?? [],
        });
      } else if (action.kind === 'update_plan' && action.plan) {
        createdId = onUpdatePlanFromAi(action.plan) ?? action.plan.id;
      } else if (action.kind === 'create_vision_goal' && action.visionGoal) {
        createdId = onCreateVisionGoalFromAi(action.visionGoal);
      } else if (action.kind === 'open_settings' && action.settingsCategory) {
        onOpenSettings?.(action.settingsCategory);
      }
    }

    const updatedMessages = activeConversation.messages.map((m) =>
      m.id === messageId && m.proposedActions
        ? {
            ...m,
            proposedActions: m.proposedActions.map((a) =>
              a.id === actionId
                ? {
                    ...a,
                    status: decision,
                    ...(createdId ? {createdId} : {}),
                  }
                : a,
            ),
          }
        : m,
    );
    onUpdateConversationMessages(activeConversation.id, updatedMessages);
  };

  const saveEditedActionTask = () => {
    if (!activeConversation || !editingActionTask) return;
    const {messageId, actionId, taskIndex, draft} = editingActionTask;
    const updatedMessages = activeConversation.messages.map((m) =>
      m.id === messageId && m.proposedActions
        ? {
            ...m,
            proposedActions: m.proposedActions.map((a) =>
              a.id === actionId && a.tasks
                ? {
                    ...a,
                    tasks: a.tasks.map((t, idx) => (idx === taskIndex ? draft : t)),
                  }
                : a,
            ),
          }
        : m,
    );
    onUpdateConversationMessages(activeConversation.id, updatedMessages);
    setEditingActionTask(null);
  };

  const resolveConfirmation = (
    messageId: string,
    decision: 'confirmed' | 'cancelled',
  ) => {
    if (!activeConversation) return;
    const targetMsg = activeConversation.messages.find((m) => m.id === messageId);
    if (!targetMsg?.pendingConfirmation || targetMsg.pendingConfirmation.resolved) {
      return;
    }

    if (decision === 'confirmed') {
      onExecuteBulkConfirmation(targetMsg.pendingConfirmation);
    }

    const updatedMessages = activeConversation.messages.map((m) =>
      m.id === messageId && m.pendingConfirmation
        ? {
            ...m,
            pendingConfirmation: {
              ...m.pendingConfirmation,
              resolved: decision,
            },
          }
        : m,
    );
    onUpdateConversationMessages(activeConversation.id, updatedMessages);
  };

  return (
    <div className="mx-auto flex h-[calc(100vh-5.5rem)] max-w-6xl flex-col gap-3 pb-16">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Mở menu"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-900/12 bg-white/75 text-stone-900 backdrop-blur-md lg:hidden dark:border-amber-200/15 dark:bg-[#161410]/70 dark:text-[#F6F2E9]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div>
            <h2 className="font-serif text-3xl font-bold tracking-tight text-stone-950 dark:text-[#FAF8F3]">
              Klishko Assistant
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-stone-600 dark:text-stone-400 tabular-nums">
              <span>
                {effectiveAllowNotes
                  ? `${accessibleNotes.length} ghi chú`
                  : 'Chế độ riêng tư'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{tasks.length} công việc</span>
              <span aria-hidden="true">·</span>
              <span>{plans.length} kế hoạch</span>
              <span aria-hidden="true">·</span>
              <span>{visionBoards.length} vision board</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHistoryMobile((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-900/12 bg-white/75 px-3 py-2 text-[12.5px] font-medium text-stone-900 backdrop-blur-md lg:hidden cursor-pointer dark:border-amber-200/15 dark:bg-[#161410]/70 dark:text-[#F6F2E9]"
          >
            <span>Lịch sử ({conversations.length})</span>
          </button>

          <button
            type="button"
            onClick={onOpenTaskManager}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-900/12 bg-white/75 px-3.5 py-2 text-[13px] font-medium text-stone-900 backdrop-blur-md hover:bg-white cursor-pointer whitespace-nowrap shrink-0 dark:border-amber-200/15 dark:bg-[#161410]/70 dark:text-[#F6F2E9] dark:hover:bg-[#201C16]"
          >
            <ListTodo className="h-4 w-4 text-amber-700 dark:text-amber-300" />
            <span>Task Manager</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (isSending) handleStopStreaming();
              onCreateConversation();
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-950 px-3.5 py-2 text-[13px] font-semibold text-[#FAF8F3] hover:bg-stone-800 cursor-pointer whitespace-nowrap shrink-0 dark:bg-gradient-to-r dark:from-amber-400 dark:to-yellow-500 dark:text-stone-950"
          >
            <MessageSquarePlus className="h-4 w-4" />
            <span>Hội thoại mới</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Đổi giao diện Sáng/Tối"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-900/12 bg-white/75 text-stone-900 backdrop-blur-md lg:hidden dark:border-amber-200/15 dark:bg-[#161410]/70 dark:text-amber-300"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Text-to-Speech Voice Control Strip (Klishko Gemini TTS / VieNeu-TTS / Web Speech API) */}
      {assistantEnabled && (
        <div className="rounded-2xl border border-stone-900/12 bg-white/75 px-3.5 py-2.5 backdrop-blur-md shrink-0 dark:border-amber-200/15 dark:bg-[#161410]/70">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={tts.toggleMute}
                aria-label={tts.prefs.muted ? 'Bật âm thanh đọc' : 'Tắt âm thanh nhanh'}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  tts.prefs.muted
                    ? 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                    : 'border-stone-900/12 bg-white/85 text-stone-900 hover:bg-white dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]'
                }`}
              >
                {tts.prefs.muted ? (
                  <VolumeX className="h-3.5 w-3.5" />
                ) : (
                  <Volume2 className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" />
                )}
                <span>{tts.prefs.muted ? 'Đã tắt tiếng' : 'Âm thanh: Bật'}</span>
              </button>

              <button
                type="button"
                disabled={!tts.speechSupported || !tts.prefs.enabled}
                onClick={() => tts.updatePrefs({autoSpeak: !tts.prefs.autoSpeak})}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                  tts.prefs.autoSpeak && tts.prefs.enabled
                    ? 'border-amber-500/45 bg-amber-500/15 text-amber-950 dark:border-amber-400/45 dark:bg-amber-400/15 dark:text-amber-200'
                    : 'border-stone-900/12 bg-white/80 text-stone-700 hover:bg-white dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    tts.prefs.autoSpeak && tts.prefs.enabled
                      ? 'bg-amber-500 dark:bg-amber-400'
                      : 'bg-stone-400 dark:bg-stone-600'
                  }`}
                />
                <span>AUTO SPEAK: {tts.prefs.autoSpeak ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                disabled={!voice.voiceSupported}
                onClick={toggleVoiceChatMode}
                title={
                  voice.voiceSupported
                    ? 'Bật/tắt chế độ Voice Chat nói chuyện trực tiếp với Klishko'
                    : 'Trình duyệt không hỗ trợ micro cho Voice Chat'
                }
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                  voiceChatActive
                    ? 'border-amber-500 bg-stone-950 text-amber-300 shadow-sm dark:border-amber-400 dark:bg-amber-400 dark:text-stone-950'
                    : 'border-stone-900/12 bg-white/80 text-stone-800 hover:bg-white dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]'
                }`}
              >
                <Radio className={`h-3.5 w-3.5 ${voiceChatActive ? 'animate-pulse' : 'text-amber-700 dark:text-amber-300'}`} />
                <span>{voiceChatActive ? 'Voice Chat: Đang bật' : 'Voice Chat'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowVoicePanel((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-900/12 bg-white/80 px-3 py-1.5 text-[12.5px] font-medium text-stone-800 hover:bg-white cursor-pointer whitespace-nowrap dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" />
                <span>
                  {tts.prefs.engine === 'gemini'
                    ? `Klishko · ${tts.resolvedGeminiVoice.name}`
                    : tts.prefs.engine === 'vieneu'
                      ? `VieNeu-TTS · ${tts.resolvedVieNeuVoice.name}`
                      : 'Giọng trình duyệt'}{' '}
                  ({tts.prefs.rate.toFixed(2)}x)
                </span>
              </button>

              {onOpenSettings && (
                <button
                  type="button"
                  onClick={() => onOpenSettings('voice')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-900/12 bg-white/80 px-3 py-1.5 text-[12px] font-medium text-stone-800 hover:bg-white cursor-pointer whitespace-nowrap dark:border-amber-200/15 dark:bg-[#201C16] dark:text-amber-200"
                >
                  <Settings className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" />
                  <span>Voice Settings</span>
                </button>
              )}
            </div>

            {/* Active Playback Bar */}
            {tts.status !== 'idle' && (
              <div className="flex items-center gap-1.5">
                {tts.status === 'loading' ? (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500/15 px-2.5 py-1 text-[12px] font-semibold text-amber-900 dark:text-amber-200">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Đang tạo giọng AI...</span>
                  </span>
                ) : tts.status === 'speaking' ? (
                  <button
                    type="button"
                    onClick={tts.pause}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-[12px] font-semibold text-amber-900 hover:bg-amber-500/25 cursor-pointer dark:text-amber-200"
                  >
                    <Pause className="h-3.5 w-3.5" />
                    <span>Tạm dừng</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={tts.resume}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2.5 py-1 text-[12px] font-semibold text-amber-950 hover:bg-amber-500/25 cursor-pointer dark:text-amber-200"
                  >
                    <Play className="h-3.5 w-3.5" />
                    <span>Tiếp tục</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={tts.stop}
                  className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2.5 py-1 text-[12px] font-semibold text-rose-800 hover:bg-rose-500/25 cursor-pointer dark:text-rose-200"
                >
                  <Square className="h-3 w-3" />
                  <span>Dừng đọc</span>
                </button>
              </div>
            )}
          </div>

          {!tts.speechSupported && (
            <div className="mt-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[12px] text-amber-950 dark:text-amber-200">
              Kính thưa Ngài, trình duyệt hiện tại không hỗ trợ phát âm thanh Text-to-Speech. Ngài vẫn có thể trò chuyện với Klishko bằng văn bản bình thường.
            </div>
          )}

          {tts.ttsNotice && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-amber-600/30 bg-amber-500/10 px-3 py-1.5 text-[12px] text-amber-950 dark:text-amber-200">
              <span>{tts.ttsNotice}</span>
              <button
                type="button"
                onClick={tts.clearTtsNotice}
                aria-label="Đóng thông báo giọng đọc"
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {voice.error && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-[12px] text-rose-900 dark:text-rose-200">
              <span>{voice.error}</span>
              <button
                type="button"
                onClick={voice.clearError}
                aria-label="Đóng thông báo micro"
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {(voiceChatActive || voice.status !== 'idle') && (
            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-amber-500/35 bg-stone-950/95 px-3.5 py-2.5 text-[#FAF8F3] dark:border-amber-400/35 dark:bg-[#0F0E0B]">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <button
                  type="button"
                  disabled={isSending || voice.status === 'transcribing'}
                  onClick={() => {
                    if (voice.status === 'listening') {
                      voice.stopListening();
                    } else if (voice.status === 'idle') {
                      voice.startListening();
                    }
                  }}
                  aria-label={
                    voice.status === 'listening'
                      ? 'Dừng ghi âm và gửi'
                      : 'Bắt đầu nói với Klishko'
                  }
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-all cursor-pointer disabled:opacity-50 ${
                    voice.status === 'listening'
                      ? 'bg-rose-600 text-white shadow-[0_0_0_4px_rgba(225,29,72,0.25)]'
                      : voice.status === 'transcribing'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-amber-400 text-stone-950 hover:bg-amber-300'
                  }`}
                >
                  {voice.status === 'transcribing' ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : voice.status === 'listening' ? (
                    <Square className="h-3.5 w-3.5 fill-current" />
                  ) : (
                    <Mic className="h-4 w-4" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold text-amber-300">
                    <span>
                      {voice.status === 'listening'
                        ? `Đang nghe Ngài nói (${String(Math.floor(voice.recordingSeconds / 60)).padStart(2, '0')}:${String(voice.recordingSeconds % 60).padStart(2, '0')})`
                        : voice.status === 'transcribing'
                          ? 'Đang chuyển giọng nói sang văn bản (Gemini)...'
                          : isSending
                            ? 'Klishko đang suy nghĩ và trả lời...'
                            : tts.status === 'speaking' || tts.status === 'loading'
                              ? 'Klishko đang đọc câu trả lời...'
                              : 'Voice Chat sẵn sàng — nhấn Micro để nói'}
                    </span>

                    {voice.status === 'listening' && (
                      <span className="inline-flex items-end gap-0.5 h-3.5" aria-hidden="true">
                        {[0.5, 0.9, 0.7, 1.0, 0.6].map((scale, idx) => (
                          <span
                            key={idx}
                            className="w-1 rounded-full bg-amber-400 transition-all duration-100"
                            style={{
                              height: `${Math.max(25, Math.min(100, Math.round((voice.audioLevel || 0.35) * scale * 100)))}%`,
                            }}
                          />
                        ))}
                      </span>
                    )}
                  </div>

                  <p className="mt-0.5 truncate text-[12px] text-stone-300">
                    {voice.interimTranscript
                      ? `"${voice.interimTranscript}"`
                      : voice.engine === 'gemini'
                        ? 'Chế độ Gemini Audio STT: nhấn Dừng khi nói xong để gửi.'
                        : 'Chế độ nhận diện trực tiếp (vi-VN): nói tự nhiên rồi nhấn Dừng để gửi.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Chế độ nhận diện giọng nói"
                  value={voice.engine}
                  disabled={voice.status !== 'idle'}
                  onChange={(e) => voice.setEngine(e.target.value as VoiceInputEngine)}
                  className="rounded-lg border border-amber-300/25 bg-stone-900 px-2 py-1 text-[11.5px] text-amber-200 disabled:opacity-60"
                >
                  {voice.browserSttSupported && (
                    <option value="browser">Mic trực tiếp (Nhanh)</option>
                  )}
                  {voice.mediaRecorderSupported && (
                    <option value="gemini">Gemini Audio STT (Chuẩn dấu)</option>
                  )}
                </select>

                <label className="inline-flex items-center gap-1.5 text-[11.5px] text-stone-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSendVoice}
                    onChange={(e) => setAutoSendVoice(e.target.checked)}
                    className="h-3.5 w-3.5 accent-amber-400 cursor-pointer"
                  />
                  <span>Tự gửi</span>
                </label>

                {voiceChatActive && (
                  <label className="inline-flex items-center gap-1.5 text-[11.5px] text-stone-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={handsFreeLoop}
                      onChange={(e) => setHandsFreeLoop(e.target.checked)}
                      className="h-3.5 w-3.5 accent-amber-400 cursor-pointer"
                    />
                    <span>Nói liên tục</span>
                  </label>
                )}

                {voice.status === 'listening' && (
                  <button
                    type="button"
                    onClick={voice.cancelListening}
                    className="rounded-lg border border-stone-600 px-2.5 py-1 text-[11.5px] text-stone-300 hover:bg-stone-800 cursor-pointer"
                  >
                    Hủy
                  </button>
                )}

                {voiceChatActive && (
                  <button
                    type="button"
                    onClick={toggleVoiceChatMode}
                    className="rounded-lg border border-amber-300/30 px-2.5 py-1 text-[11.5px] font-medium text-amber-200 hover:bg-white/10 cursor-pointer"
                  >
                    Thoát Voice Chat
                  </button>
                )}
              </div>
            </div>
          )}

          {showVoicePanel && tts.speechSupported && (
            <div className="mt-2.5 grid grid-cols-1 gap-3 border-t border-stone-900/10 pt-2.5 sm:grid-cols-2 lg:grid-cols-4 dark:border-amber-200/10">
              <div>
                <label
                  htmlFor="tts-engine-select"
                  className="block text-[11.5px] font-semibold text-stone-600 dark:text-stone-300"
                >
                  Bộ giọng nói AI
                </label>
                <select
                  id="tts-engine-select"
                  value={tts.prefs.engine}
                  onChange={(e) => {
                    tts.stop();
                    tts.updatePrefs({
                      engine: e.target.value as 'gemini' | 'vieneu' | 'browser',
                    });
                  }}
                  className="mt-1 w-full rounded-lg border border-stone-900/12 bg-white/95 px-2.5 py-1.5 text-[12.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
                >
                  <option value="gemini">Klishko Gemini TTS (vi-VN · ru)</option>
                  <option value="vieneu">VieNeu-TTS (AI Tiếng Việt)</option>
                  <option value="browser" disabled={!tts.browserSpeechSupported}>
                    Trình duyệt (Web Speech API)
                  </option>
                </select>
              </div>

              <div>
                {tts.prefs.engine === 'gemini' ? (
                  <>
                    <label
                      htmlFor="tts-gemini-voice-select"
                      className="block text-[11.5px] font-semibold text-stone-600 dark:text-stone-300"
                    >
                      Giọng đọc Gemini TTS
                    </label>
                    <select
                      id="tts-gemini-voice-select"
                      value={tts.resolvedGeminiVoice.voiceId}
                      onChange={(e) => {
                        tts.stop();
                        tts.updatePrefs({geminiVoiceId: e.target.value});
                      }}
                      className="mt-1 w-full rounded-lg border border-stone-900/12 bg-white/95 px-2.5 py-1.5 text-[12.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
                    >
                      {tts.geminiVoices.map((v) => (
                        <option key={v.voiceId} value={v.voiceId}>
                          {v.name} — {v.gender === 'male' ? 'Nam' : 'Nữ'} ({v.coreDescriptor})
                        </option>
                      ))}
                    </select>
                  </>
                ) : tts.prefs.engine === 'vieneu' ? (
                  <>
                    <label
                      htmlFor="tts-vieneu-voice-select"
                      className="block text-[11.5px] font-semibold text-stone-600 dark:text-stone-300"
                    >
                      Giọng đọc VieNeu-TTS
                    </label>
                    <select
                      id="tts-vieneu-voice-select"
                      value={tts.resolvedVieNeuVoice.id}
                      onChange={(e) => {
                        tts.stop();
                        tts.updatePrefs({vieneuVoice: e.target.value});
                      }}
                      className="mt-1 w-full rounded-lg border border-stone-900/12 bg-white/95 px-2.5 py-1.5 text-[12.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
                    >
                      {tts.vieneuVoices.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.name} — {v.style}
                        </option>
                      ))}
                    </select>
                  </>
                ) : (
                  <>
                    <label
                      htmlFor="tts-voice-select"
                      className="block text-[11.5px] font-semibold text-stone-600 dark:text-stone-300"
                    >
                      Giọng đọc {tts.hasVietnameseVoice ? '(Ưu tiên Tiếng Việt)' : '(Hệ thống)'}
                    </label>
                    <select
                      id="tts-voice-select"
                      value={tts.resolvedVoice?.voiceURI ?? tts.prefs.voiceURI}
                      onChange={(e) => {
                        tts.stop();
                        tts.updatePrefs({voiceURI: e.target.value});
                      }}
                      className="mt-1 w-full rounded-lg border border-stone-900/12 bg-white/95 px-2.5 py-1.5 text-[12.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
                    >
                      {tts.voices.length === 0 ? (
                        <option value="">Mặc định trình duyệt (vi-VN)</option>
                      ) : (
                        tts.voices.map((v) => (
                          <option key={v.voiceURI} value={v.voiceURI}>
                            {v.name} ({v.lang})
                          </option>
                        ))
                      )}
                    </select>
                  </>
                )}
              </div>

              <div>
                <label
                  htmlFor="tts-rate-range"
                  className="flex items-center justify-between text-[11.5px] font-semibold text-stone-600 dark:text-stone-300"
                >
                  <span>Speaking Speed</span>
                  <span className="font-mono tabular-nums">{tts.prefs.rate.toFixed(2)}x</span>
                </label>
                <input
                  id="tts-rate-range"
                  type="range"
                  min={0.75}
                  max={1.25}
                  step={0.05}
                  value={Math.min(1.25, Math.max(0.75, tts.prefs.rate))}
                  onChange={(e) => tts.updatePrefs({rate: Number(e.target.value)})}
                  className="mt-2 w-full accent-amber-600 dark:accent-amber-400 cursor-pointer"
                />
              </div>

              <div>
                <label
                  htmlFor="tts-volume-range"
                  className="flex items-center justify-between text-[11.5px] font-semibold text-stone-600 dark:text-stone-300"
                >
                  <span>Âm lượng giọng đọc</span>
                  <span className="font-mono tabular-nums">
                    {Math.round(tts.prefs.volume * 100)}%
                  </span>
                </label>
                <input
                  id="tts-volume-range"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={tts.prefs.volume}
                  onChange={(e) => tts.updatePrefs({volume: Number(e.target.value)})}
                  className="mt-2 w-full accent-amber-600 dark:accent-amber-400 cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {!assistantEnabled ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-stone-900/12 bg-white/75 p-8 text-center backdrop-blur-md dark:border-amber-200/15 dark:bg-[#161410]/70 space-y-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-500/15 text-amber-800 dark:bg-amber-400/15 dark:text-amber-300">
            <Bot className="h-6 w-6" />
          </div>
          <div className="max-w-md space-y-1.5">
            <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
              Klishko Assistant đang tạm tắt
            </h3>
            <p className="text-[13.5px] text-stone-600 dark:text-stone-300">
              Ngài đã tắt Klishko Assistant trong mục Chatbot Settings. Dữ liệu hội thoại cũ của Ngài vẫn được lưu nguyên vẹn.
            </p>
          </div>
          {onOpenSettings && (
            <button
              type="button"
              onClick={() => onOpenSettings('chatbot')}
              className="rounded-xl bg-stone-950 px-4 py-2.5 text-[13px] font-semibold text-[#FAF8F3] hover:bg-stone-800 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
            >
              Bật lại trong Settings
            </button>
          )}
        </div>
      ) : (
        /* Main Split Chat Workspace */
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 lg:grid-cols-[270px_1fr]">
          {/* Conversation History Panel */}
          <aside
            className={`${
              showHistoryMobile ? 'flex max-h-60' : 'hidden lg:flex'
            } min-h-0 flex-col rounded-2xl border border-stone-900/12 bg-white/70 p-3 backdrop-blur-md dark:border-amber-200/15 dark:bg-[#161410]/70`}
          >
            <div className="mb-2 flex items-center justify-between gap-2 px-1.5">
              <span className="text-[12px] font-semibold text-stone-600 tabular-nums dark:text-stone-300">
                Lịch sử ({conversations.length})
              </span>
              {conversations.length > 0 && !confirmClearAll && (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="text-[11.5px] font-medium text-rose-600 hover:underline cursor-pointer dark:text-rose-300"
                >
                  Xóa tất cả
                </button>
              )}
            </div>

            {confirmClearAll && (
              <div className="mb-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-[12px] text-amber-950 dark:text-amber-100 space-y-2">
                <p className="font-medium">
                  Ngài chắc chắn muốn xóa toàn bộ {conversations.length} cuộc trò chuyện?
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      tts.stop();
                      onClearAllConversations();
                      setConfirmClearAll(false);
                    }}
                    className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    Xác nhận xóa
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="rounded-lg border border-stone-900/15 px-2.5 py-1 text-[11px] cursor-pointer dark:border-amber-200/20"
                  >
                    Hủy
                  </button>
                </div>
              </div>
            )}

            <div className="flex-1 space-y-1 overflow-y-auto pr-1">
              {conversations.length === 0 ? (
                <p className="px-2 py-4 text-[12.5px] text-stone-500 dark:text-stone-400">
                  Bắt đầu đặt câu hỏi để lưu lịch sử trò chuyện theo tài khoản Google của Ngài.
                </p>
              ) : (
                conversations.map((conv) => {
                  const active = conv.id === activeConversation?.id;
                  return (
                    <div
                      key={conv.id}
                      className={`group flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-[13px] transition-colors ${
                        active
                          ? 'bg-stone-950 text-[#FAF8F3] dark:bg-amber-400/15 dark:text-amber-200 dark:border dark:border-amber-300/30'
                          : 'text-stone-700 hover:bg-stone-900/5 dark:text-stone-300 dark:hover:bg-white/5'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          tts.stop();
                          onSelectConversation(conv.id);
                          setShowHistoryMobile(false);
                        }}
                        className="min-w-0 flex-1 text-left cursor-pointer"
                      >
                        <div className="truncate font-medium">{conv.title}</div>
                        <div
                          className={`text-[11px] tabular-nums ${
                            active
                              ? 'text-[#FAF8F3]/75 dark:text-amber-200/75'
                              : 'text-stone-400 dark:text-stone-500'
                          }`}
                        >
                          {conv.messages.length} tin nhắn
                        </div>
                      </button>

                      {confirmDeleteChatId === conv.id ? (
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteConversation(conv.id);
                              setConfirmDeleteChatId(null);
                            }}
                            className="rounded px-1.5 py-0.5 text-[11px] font-semibold bg-rose-600 text-white cursor-pointer"
                          >
                            Xóa
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteChatId(null)}
                            className="rounded px-1.5 py-0.5 text-[11px] opacity-75 cursor-pointer"
                          >
                            Hủy
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteChatId(conv.id)}
                          aria-label={`Xóa hội thoại ${conv.title}`}
                          className="opacity-70 lg:opacity-0 group-hover:opacity-100 text-stone-400 hover:text-rose-500 transition-opacity cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </aside>

          {/* Chat Stream & Composer */}
          <section className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-stone-900/12 bg-white/75 backdrop-blur-md shadow-[0_8px_32px_rgba(12,10,9,0.06)] dark:border-amber-200/15 dark:bg-[#161410]/70">
            {/* Messages */}
            <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6">
              {displayedMessages.length === 0 ? (
                <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center space-y-5 text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500/25 via-amber-400/20 to-yellow-500/25 text-amber-800 dark:text-amber-300 border border-amber-500/25">
                    <Bot className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
                      Kính chào Ngài {userDisplayName} — Klishko Assistant luôn sẵn sàng phục vụ Sir.
                    </h3>
                    <p className="mt-1.5 text-[13.5px] leading-relaxed text-stone-600 dark:text-stone-300">
                      Klishko hân hạnh hỗ trợ Ngài về học tập, công việc, lập kế hoạch, tóm tắt ghi chú, tạo nhiệm vụ thông minh hoặc đọc phản hồi thành tiếng.
                    </p>
                  </div>

                  <div className="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {QUICK_PROMPTS.map((q) => (
                      <button
                        key={q.label}
                        type="button"
                        onClick={() => handleSendMessage(q.prompt)}
                        className="rounded-xl border border-stone-900/12 bg-white/85 p-3.5 text-left text-[13px] transition-all hover:-translate-y-0.5 hover:bg-white cursor-pointer dark:border-amber-200/15 dark:bg-[#201C16] dark:hover:bg-[#29231B]"
                      >
                        <div className="font-semibold text-stone-950 dark:text-amber-200">
                          {q.label}
                        </div>
                        <div className="mt-1 text-[12px] text-stone-500 dark:text-stone-400 line-clamp-2">
                          {q.prompt}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                displayedMessages.map((msg) => {
                  const isUser = msg.role === 'user';
                  const matchedNotes = (msg.matchedNoteIds ?? [])
                    .map((id) => accessibleNotes.find((n) => n.id === id))
                    .filter((n): n is Note => Boolean(n));
                  const isThisLoading =
                    tts.activeMessageId === msg.id && tts.status === 'loading';
                  const isThisSpeaking =
                    tts.activeMessageId === msg.id && tts.status === 'speaking';
                  const isThisPaused =
                    tts.activeMessageId === msg.id && tts.status === 'paused';

                  return (
                    <div
                      key={msg.id}
                      className={`flex items-start gap-2.5 ${
                        isUser ? 'justify-end' : 'justify-start'
                      }`}
                    >
                      {!isUser && (
                        <div
                          aria-hidden="true"
                          className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-600 to-yellow-500 text-stone-950 shadow-sm dark:from-amber-400 dark:to-yellow-500 dark:text-stone-950"
                        >
                          <Bot className="h-4 w-4" />
                        </div>
                      )}

                      <div
                        className={`max-w-[86%] sm:max-w-[78%] space-y-3 rounded-2xl px-4 py-3 text-[14px] leading-relaxed ${
                          isUser
                            ? 'bg-stone-950 text-[#FAF8F3] dark:bg-gradient-to-r dark:from-amber-400 dark:to-yellow-500 dark:text-stone-950'
                            : msg.error
                              ? 'border border-rose-500/30 bg-rose-500/10 text-rose-900 dark:text-rose-200'
                              : 'border border-stone-900/12 bg-white/90 text-stone-900 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]'
                        }`}
                      >
                        {msg.error && (
                          <div className="flex items-center gap-1.5 text-[12px] font-semibold">
                            <ShieldAlert className="h-4 w-4" />
                            <span>Klishko Assistant tạm thời không khả dụng</span>
                          </div>
                        )}

                        {msg.streaming && !msg.text ? (
                          <div className="inline-flex items-center gap-2 text-[13px] text-stone-600 dark:text-amber-200">
                            <Loader2 className="h-4 w-4 animate-spin text-amber-600 dark:text-amber-300" />
                            <span>Klishko đang phân tích và chuẩn bị phản hồi cho Ngài...</span>
                          </div>
                        ) : (
                          <div className="whitespace-pre-line">
                            {msg.text}
                            {msg.streaming && (
                              <span
                                aria-hidden="true"
                                className="ml-1 inline-block h-4 w-1.5 animate-pulse bg-amber-600 align-middle dark:bg-amber-300"
                              />
                            )}
                          </div>
                        )}

                        {/* Matched Notes Links */}
                        {matchedNotes.length > 0 && (
                          <div className="space-y-1.5 border-t border-stone-900/10 pt-2 dark:border-amber-200/10">
                            <div className="text-[11.5px] font-semibold text-stone-500 dark:text-stone-400">
                              Ghi chú liên quan:
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {matchedNotes.map((n) => (
                                <button
                                  key={n.id}
                                  type="button"
                                  onClick={() => onOpenNoteById(n.id)}
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-900/12 bg-stone-900/[0.04] px-2.5 py-1 text-[12px] font-medium text-stone-900 hover:bg-stone-900/10 cursor-pointer dark:border-amber-200/20 dark:bg-white/5 dark:text-amber-200"
                                >
                                  <FileText className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" />
                                  <span>{n.title || 'Không tiêu đề'}</span>
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Smart Data Input & Action Preview Cards (require confirmation!) */}
                        {msg.proposedActions && msg.proposedActions.length > 0 && (
                          <div className="space-y-2.5 pt-1">
                            {msg.proposedActions.map((action) => (
                              <div
                                key={action.id}
                                className="rounded-xl border border-stone-900/12 bg-[#FAF8F3]/95 p-3.5 text-[13px] text-stone-900 dark:border-amber-200/20 dark:bg-[#161410]/85 dark:text-[#F6F2E9] space-y-2.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="font-semibold text-stone-950 dark:text-amber-200">
                                    {action.title}
                                  </div>
                                  <span className="text-[11.5px] font-medium text-stone-500 dark:text-stone-400">
                                    {action.status === 'confirmed'
                                      ? 'Đã xác nhận'
                                      : action.status === 'cancelled'
                                        ? 'Đã hủy'
                                        : 'Xem trước · Chờ Ngài xác nhận'}
                                  </span>
                                </div>

                                {action.summary && (
                                  <p className="text-[12.5px] text-stone-600 dark:text-stone-300">
                                    {action.summary}
                                  </p>
                                )}

                                {/* Task Preview */}
                                {(action.kind === 'create_tasks' ||
                                  action.kind === 'update_tasks') &&
                                  action.tasks && (
                                    <div className="space-y-2">
                                      {action.tasks.map((t, tIdx) => {
                                        const isEditingThis =
                                          editingActionTask?.messageId === msg.id &&
                                          editingActionTask.actionId === action.id &&
                                          editingActionTask.taskIndex === tIdx;

                                        if (isEditingThis && editingActionTask) {
                                          return (
                                            <div
                                              key={tIdx}
                                              className="space-y-2 rounded-lg border border-amber-500/35 bg-white p-2.5 dark:bg-[#201C16]"
                                            >
                                              <input
                                                type="text"
                                                value={editingActionTask.draft.title}
                                                onChange={(e) =>
                                                  setEditingActionTask({
                                                    ...editingActionTask,
                                                    draft: {
                                                      ...editingActionTask.draft,
                                                      title: e.target.value,
                                                    },
                                                  })
                                                }
                                                className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-[12.5px] dark:border-amber-200/15 dark:bg-[#161410]"
                                                placeholder="Tên công việc"
                                              />
                                              <input
                                                type="text"
                                                value={editingActionTask.draft.description}
                                                onChange={(e) =>
                                                  setEditingActionTask({
                                                    ...editingActionTask,
                                                    draft: {
                                                      ...editingActionTask.draft,
                                                      description: e.target.value,
                                                    },
                                                  })
                                                }
                                                className="w-full rounded-lg border border-stone-300 px-2.5 py-1.5 text-[12px] dark:border-amber-200/15 dark:bg-[#161410]"
                                                placeholder="Mô tả"
                                              />
                                              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                                                <input
                                                  type="date"
                                                  value={editingActionTask.draft.dueDate}
                                                  onChange={(e) =>
                                                    setEditingActionTask({
                                                      ...editingActionTask,
                                                      draft: {
                                                        ...editingActionTask.draft,
                                                        dueDate: e.target.value,
                                                      },
                                                    })
                                                  }
                                                  className="rounded-lg border border-stone-300 px-2 py-1 text-[12px] dark:border-amber-200/15 dark:bg-[#161410]"
                                                />
                                                <select
                                                  value={editingActionTask.draft.priority}
                                                  onChange={(e) =>
                                                    setEditingActionTask({
                                                      ...editingActionTask,
                                                      draft: {
                                                        ...editingActionTask.draft,
                                                        priority: e.target.value as TaskPriority,
                                                      },
                                                    })
                                                  }
                                                  className="rounded-lg border border-stone-300 px-2 py-1 text-[12px] dark:border-amber-200/15 dark:bg-[#161410]"
                                                >
                                                  <option value="low">Ưu tiên: Thấp</option>
                                                  <option value="medium">Ưu tiên: Trung bình</option>
                                                  <option value="high">Ưu tiên: Cao</option>
                                                  <option value="urgent">Ưu tiên: Khẩn cấp</option>
                                                </select>
                                                <select
                                                  value={editingActionTask.draft.status}
                                                  onChange={(e) =>
                                                    setEditingActionTask({
                                                      ...editingActionTask,
                                                      draft: {
                                                        ...editingActionTask.draft,
                                                        status: e.target.value as TaskStatus,
                                                      },
                                                    })
                                                  }
                                                  className="rounded-lg border border-stone-300 px-2 py-1 text-[12px] dark:border-amber-200/15 dark:bg-[#161410]"
                                                >
                                                  <option value="pending">Pending</option>
                                                  <option value="in_progress">In Progress</option>
                                                  <option value="completed">Completed</option>
                                                </select>
                                              </div>
                                              <div className="flex items-center gap-2">
                                                <button
                                                  type="button"
                                                  onClick={saveEditedActionTask}
                                                  className="rounded-lg bg-stone-950 px-2.5 py-1 text-[11.5px] font-semibold text-[#FAF8F3] cursor-pointer dark:bg-amber-400 dark:text-stone-950"
                                                >
                                                  Lưu chỉnh sửa
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => setEditingActionTask(null)}
                                                  className="rounded-lg border border-stone-300 px-2.5 py-1 text-[11.5px] cursor-pointer dark:border-amber-200/15"
                                                >
                                                  Đóng
                                                </button>
                                              </div>
                                            </div>
                                          );
                                        }

                                        return (
                                          <div
                                            key={tIdx}
                                            className="rounded-lg border border-stone-900/12 bg-white/90 p-2.5 text-[12.5px] dark:border-amber-200/15 dark:bg-[#201C16] space-y-1"
                                          >
                                            <div className="flex items-start justify-between gap-2">
                                              <div className="font-semibold text-stone-950 dark:text-[#F6F2E9]">
                                                {t.title}
                                              </div>
                                              {action.status === 'pending' && (
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setEditingActionTask({
                                                      messageId: msg.id,
                                                      actionId: action.id,
                                                      taskIndex: tIdx,
                                                      draft: {...t},
                                                    })
                                                  }
                                                  className="text-[11.5px] font-medium text-amber-800 hover:underline cursor-pointer dark:text-amber-300 shrink-0"
                                                >
                                                  Chỉnh sửa
                                                </button>
                                              )}
                                            </div>
                                            {t.description && (
                                              <div className="text-stone-600 dark:text-stone-300">
                                                {t.description}
                                              </div>
                                            )}
                                            <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-stone-500 tabular-nums dark:text-stone-400">
                                              <span>
                                                Ngày: {t.dueDate || 'Chưa đặt'}
                                              </span>
                                              <span aria-hidden="true">·</span>
                                              <span>Ưu tiên: {PRIORITY_LABELS[t.priority]}</span>
                                              <span aria-hidden="true">·</span>
                                              <span>Trạng thái: {STATUS_LABELS[t.status]}</span>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  )}

                                {/* Note Preview */}
                                {(action.kind === 'create_note' ||
                                  action.kind === 'update_note') &&
                                  action.note && (
                                    <div className="rounded-lg border border-stone-900/12 bg-white/90 p-2.5 text-[12.5px] dark:border-amber-200/15 dark:bg-[#201C16] space-y-1">
                                      <div className="font-semibold text-stone-950 dark:text-[#F6F2E9]">
                                        {action.note.title}
                                      </div>
                                      <div className="text-[11.5px] text-stone-500 dark:text-stone-400">
                                        Thư mục: {FOLDER_LABELS[action.note.folder]}
                                        {action.note.tags.length > 0
                                          ? ` · Thẻ: ${action.note.tags.join(', ')}`
                                          : ''}
                                      </div>
                                      <div className="max-h-28 overflow-y-auto whitespace-pre-line text-stone-600 dark:text-stone-300">
                                        {action.note.content}
                                      </div>
                                    </div>
                                  )}

                                {/* Plan Preview */}
                                {(action.kind === 'create_plan' ||
                                  action.kind === 'update_plan') &&
                                  action.plan && (
                                    <div className="rounded-lg border border-stone-900/12 bg-white/90 p-2.5 text-[12.5px] dark:border-amber-200/15 dark:bg-[#201C16] space-y-1.5">
                                      <div className="font-semibold text-stone-950 dark:text-[#F6F2E9]">
                                        {action.plan.title}
                                      </div>
                                      <div className="text-[11.5px] text-stone-500 tabular-nums dark:text-stone-400">
                                        {action.plan.startDate} → {action.plan.endDate} · Ưu tiên:{' '}
                                        {PRIORITY_LABELS[action.plan.priority]}
                                      </div>
                                      {action.plan.description && (
                                        <p className="text-stone-600 dark:text-stone-300">
                                          {action.plan.description}
                                        </p>
                                      )}
                                      {action.plan.tasks && action.plan.tasks.length > 0 && (
                                        <ul className="list-disc list-inside space-y-0.5 text-[12px] text-stone-600 dark:text-stone-300">
                                          {action.plan.tasks.map((pt, i) => (
                                            <li key={i}>
                                              {pt.title} ({pt.dueDate || 'Chưa đặt hạn'})
                                            </li>
                                          ))}
                                        </ul>
                                      )}
                                    </div>
                                  )}

                                {/* Vision Board Goal Preview */}
                                {action.kind === 'create_vision_goal' &&
                                  action.visionGoal && (
                                    <div className="rounded-lg border border-stone-900/12 bg-white/90 p-2.5 text-[12.5px] dark:border-amber-200/15 dark:bg-[#201C16] space-y-1.5">
                                      <div className="text-[11.5px] text-stone-500 dark:text-stone-400">
                                        Vision Board: {action.visionGoal.boardTitle}
                                      </div>
                                      <div className="font-semibold text-stone-950 dark:text-[#F6F2E9]">
                                        {action.visionGoal.goalTitle}
                                      </div>
                                      {action.visionGoal.description && (
                                        <p className="text-stone-600 dark:text-stone-300">
                                          {action.visionGoal.description}
                                        </p>
                                      )}
                                      {action.visionGoal.steps.length > 0 && (
                                        <ol className="list-decimal list-inside space-y-0.5 text-[12px] text-stone-600 dark:text-stone-300">
                                          {action.visionGoal.steps.map((s, i) => (
                                            <li key={i}>{s}</li>
                                          ))}
                                        </ol>
                                      )}
                                    </div>
                                  )}

                                {/* Settings Guide Preview */}
                                {action.kind === 'open_settings' &&
                                  action.settingsCategory && (
                                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-900/12 bg-white/90 p-2.5 text-[12.5px] dark:border-amber-200/15 dark:bg-[#201C16]">
                                      <span>
                                        Mục cài đặt đề xuất:{' '}
                                        <strong>{SETTINGS_LABELS[action.settingsCategory]}</strong>
                                      </span>
                                      {onOpenSettings && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onOpenSettings(action.settingsCategory)
                                          }
                                          className="inline-flex items-center gap-1.5 rounded-lg bg-stone-950 px-3 py-1.5 text-[12px] font-semibold text-[#FAF8F3] hover:bg-stone-800 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
                                        >
                                          <Settings className="h-3.5 w-3.5" />
                                          <span>Mở Cài đặt</span>
                                        </button>
                                      )}
                                    </div>
                                  )}

                                {/* Confirm / Cancel Buttons */}
                                {action.kind !== 'open_settings' &&
                                  (action.status === 'pending' ? (
                                    <div className="flex flex-wrap items-center gap-2 pt-1">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          resolveProposedAction(
                                            msg.id,
                                            action.id,
                                            'confirmed',
                                          )
                                        }
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-stone-950 px-3 py-1.5 text-[12px] font-semibold text-[#FAF8F3] hover:bg-stone-800 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
                                      >
                                        <CheckCircle2 className="h-3.5 w-3.5" />
                                        <span>
                                          {action.kind === 'create_tasks'
                                            ? 'Xác nhận tạo công việc'
                                            : action.kind === 'update_tasks'
                                              ? 'Xác nhận cập nhật công việc'
                                              : action.kind === 'create_note'
                                                ? 'Xác nhận tạo ghi chú'
                                                : action.kind === 'update_note'
                                                  ? 'Xác nhận cập nhật ghi chú'
                                                  : action.kind === 'create_plan'
                                                    ? 'Xác nhận tạo kế hoạch'
                                                    : action.kind === 'update_plan'
                                                      ? 'Xác nhận cập nhật kế hoạch'
                                                      : 'Xác nhận thêm mục tiêu'}
                                        </span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          resolveProposedAction(
                                            msg.id,
                                            action.id,
                                            'cancelled',
                                          )
                                        }
                                        className="rounded-lg border border-stone-900/15 px-3 py-1.5 text-[12px] font-medium hover:bg-white/60 cursor-pointer dark:border-amber-200/20"
                                      >
                                        Hủy
                                      </button>
                                    </div>
                                  ) : action.status === 'confirmed' ? (
                                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-600/25 bg-amber-500/12 px-3 py-1.5 text-[12px] font-medium text-amber-950 dark:text-amber-200">
                                      <span>Đã lưu thành công vào không gian của Ngài.</span>
                                      {(action.kind === 'create_tasks' ||
                                        action.kind === 'update_tasks') && (
                                        <button
                                          type="button"
                                          onClick={onOpenTaskManager}
                                          className="font-semibold underline cursor-pointer"
                                        >
                                          Mở Task Manager
                                        </button>
                                      )}
                                      {(action.kind === 'create_note' ||
                                        action.kind === 'update_note') &&
                                        action.createdId && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              onOpenNoteById(action.createdId!)
                                            }
                                            className="font-semibold underline cursor-pointer"
                                          >
                                            Mở ghi chú
                                          </button>
                                        )}
                                      {(action.kind === 'create_plan' ||
                                        action.kind === 'update_plan' ||
                                        action.kind === 'create_vision_goal') && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onOpenPlanner(
                                              action.kind === 'create_vision_goal'
                                                ? undefined
                                                : action.createdId,
                                            )
                                          }
                                          className="inline-flex items-center gap-1 font-semibold underline cursor-pointer"
                                        >
                                          {action.kind === 'create_vision_goal' ? (
                                            <Compass className="h-3.5 w-3.5" />
                                          ) : (
                                            <CalendarRange className="h-3.5 w-3.5" />
                                          )}
                                          <span>Mở Planner</span>
                                        </button>
                                      )}
                                    </div>
                                  ) : null)}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Legacy Created Visual Plan Feedback (Backwards compatibility with older messages) */}
                        {msg.createdPlanTitle && (
                          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-600/30 bg-amber-500/10 p-2.5 text-[12.5px] text-amber-950 dark:border-amber-300/25 dark:bg-amber-400/10 dark:text-amber-200">
                            <div className="flex items-center gap-1.5 font-semibold">
                              <CalendarRange className="h-4 w-4 shrink-0" />
                              <span>Đã tạo kế hoạch: {msg.createdPlanTitle}</span>
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenPlanner(msg.createdPlanId)}
                              className="rounded-lg bg-stone-950 px-2.5 py-1 text-[11.5px] font-semibold text-[#FAF8F3] hover:bg-stone-800 dark:bg-amber-400 dark:text-stone-950 cursor-pointer"
                            >
                              Mở Planner
                            </button>
                          </div>
                        )}

                        {/* Legacy Created Tasks Feedback */}
                        {msg.createdTaskTitles && msg.createdTaskTitles.length > 0 && (
                          <div className="rounded-xl border border-amber-600/30 bg-amber-500/10 p-2.5 text-[12.5px] text-amber-950 dark:text-amber-200">
                            <div className="flex items-center gap-1.5 font-semibold">
                              <CheckCircle2 className="h-4 w-4" />
                              <span>
                                Đã thêm {msg.createdTaskTitles.length} công việc vào Task Manager:
                              </span>
                            </div>
                            <ul className="mt-1 list-disc list-inside space-y-0.5">
                              {msg.createdTaskTitles.map((t, i) => (
                                <li key={i}>{t}</li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {/* Explicit Bulk Confirmation Prompt */}
                        {msg.pendingConfirmation && (
                          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-[13px] text-amber-950 dark:text-amber-100">
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                              <div className="space-y-2">
                                <p className="font-medium">{msg.pendingConfirmation.summary}</p>
                                {msg.pendingConfirmation.resolved ? (
                                  <p className="text-[12px] font-semibold">
                                    {msg.pendingConfirmation.resolved === 'confirmed'
                                      ? 'Đã xác nhận và thực thi.'
                                      : 'Đã hủy thao tác hàng loạt.'}
                                  </p>
                                ) : (
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => resolveConfirmation(msg.id, 'confirmed')}
                                      className="rounded-lg bg-stone-950 px-3 py-1.5 text-[12px] font-semibold text-[#FAF8F3] hover:bg-stone-800 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
                                    >
                                      Xác nhận thực hiện
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => resolveConfirmation(msg.id, 'cancelled')}
                                      className="rounded-lg border border-stone-900/15 px-3 py-1.5 text-[12px] font-medium hover:bg-white/40 cursor-pointer dark:border-amber-200/20"
                                    >
                                      Hủy
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Per-Message Toolbar: Copy + Text-to-Speech + Model Info */}
                        {!isUser && !msg.streaming && msg.text && (
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-900/10 pt-2 text-[11.5px] text-stone-500 dark:border-amber-200/10 dark:text-stone-400">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleCopyMessage(msg.id, msg.text)}
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-stone-900/5 hover:text-stone-950 cursor-pointer dark:hover:bg-white/10 dark:hover:text-white"
                              >
                                {copiedMsgId === msg.id ? (
                                  <>
                                    <Check className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" />
                                    <span>Đã chép</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3.5 w-3.5" />
                                    <span>Sao chép</span>
                                  </>
                                )}
                              </button>

                              {tts.speechSupported ? (
                                isThisLoading ? (
                                  <>
                                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-1 font-medium text-amber-900 dark:text-amber-200">
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                      <span>Đang tạo giọng...</span>
                                    </span>
                                    <button
                                      type="button"
                                      onClick={tts.stop}
                                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2 py-1 font-medium text-rose-800 cursor-pointer dark:text-rose-200"
                                    >
                                      <Square className="h-3 w-3" />
                                      <span>Dừng</span>
                                    </button>
                                  </>
                                ) : isThisSpeaking ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={tts.pause}
                                      className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-1 font-medium text-amber-900 cursor-pointer dark:text-amber-200"
                                    >
                                      <Pause className="h-3.5 w-3.5" />
                                      <span>Tạm dừng</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={tts.stop}
                                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2 py-1 font-medium text-rose-800 cursor-pointer dark:text-rose-200"
                                    >
                                      <Square className="h-3 w-3" />
                                      <span>Dừng</span>
                                    </button>
                                  </>
                                ) : isThisPaused ? (
                                  <>
                                    <button
                                      type="button"
                                      onClick={tts.resume}
                                      className="inline-flex items-center gap-1 rounded-lg bg-amber-500/15 px-2 py-1 font-medium text-amber-950 cursor-pointer dark:text-amber-200"
                                    >
                                      <Play className="h-3.5 w-3.5" />
                                      <span>Tiếp tục</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={tts.stop}
                                      className="inline-flex items-center gap-1 rounded-lg bg-rose-500/15 px-2 py-1 font-medium text-rose-800 cursor-pointer dark:text-rose-200"
                                    >
                                      <Square className="h-3 w-3" />
                                      <span>Dừng</span>
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => tts.speak(msg.id, msg.text)}
                                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 hover:bg-stone-900/5 hover:text-stone-950 cursor-pointer dark:hover:bg-white/10 dark:hover:text-white"
                                  >
                                    <Volume2 className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" />
                                    <span>Đọc thành tiếng</span>
                                  </button>
                                )
                              ) : (
                                <span className="px-2 py-1 opacity-65">
                                  Không hỗ trợ TTS
                                </span>
                              )}
                            </div>

                            <div className="font-mono text-[10.5px] opacity-70">
                              {msg.modelUsed || ''}
                              {msg.fallbackUsed ? ' (Fallback)' : ''}
                              {msg.stopped ? ' · Đã dừng' : ''}
                            </div>
                          </div>
                        )}
                      </div>

                      {isUser && (
                        <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-stone-900/15 bg-amber-500/15 text-[11px] font-bold text-stone-900 dark:border-amber-200/20 dark:bg-[#242019] dark:text-amber-200">
                          {userPhotoURL ? (
                            <img
                              src={userPhotoURL}
                              alt={userDisplayName}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span>{userDisplayName.slice(0, 2).toUpperCase()}</span>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Fixed Bottom Composer (Enter = Send, Shift+Enter = Newline + Voice Mic) */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-end gap-2.5 border-t border-stone-900/10 bg-white/85 p-3 sm:px-4 dark:border-amber-200/15 dark:bg-[#161410]/85"
            >
              <button
                type="button"
                disabled={!voice.voiceSupported || isSending || voice.status === 'transcribing'}
                onClick={() => {
                  if (voice.status === 'listening') {
                    voice.stopListening();
                  } else {
                    voice.startListening();
                  }
                }}
                aria-label={
                  voice.status === 'listening'
                    ? 'Dừng ghi âm giọng nói'
                    : 'Nhập bằng giọng nói (Voice Chat)'
                }
                title={
                  !voice.voiceSupported
                    ? 'Trình duyệt không hỗ trợ micro'
                    : voice.status === 'listening'
                      ? 'Dừng nói'
                      : 'Nhấn để nói với Klishko'
                }
                className={`flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl border transition-all cursor-pointer disabled:opacity-45 ${
                  voice.status === 'listening'
                    ? 'border-rose-500 bg-rose-600 text-white animate-pulse'
                    : voice.status === 'transcribing'
                      ? 'border-amber-500/40 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                      : 'border-stone-900/12 bg-white text-stone-800 hover:border-amber-600/45 hover:bg-amber-500/10 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-amber-300'
                }`}
              >
                {voice.status === 'transcribing' ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : voice.status === 'listening' ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={
                  voice.status === 'listening' && voice.interimTranscript
                    ? `${input ? `${input.trim()} ` : ''}${voice.interimTranscript}`
                    : input
                }
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    if (!isSending) {
                      handleSendMessage();
                    }
                  }
                }}
                disabled={isSending}
                placeholder={
                  voice.status === 'listening'
                    ? 'Đang lắng nghe Ngài nói...'
                    : 'Nhắn tin hoặc nhấn Micro để nói với Klishko Assistant, thưa Ngài...'
                }
                className="max-h-36 min-h-[42px] min-w-0 flex-1 resize-none rounded-xl border border-stone-900/12 bg-white/95 px-3.5 py-2.5 text-[14px] text-stone-950 placeholder:text-stone-400 focus:border-amber-600/50 focus:outline-none dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
              />
              {isSending ? (
                <button
                  type="button"
                  onClick={handleStopStreaming}
                  aria-label="Dừng phản hồi"
                  className="flex h-[42px] items-center gap-2 rounded-xl bg-rose-600 px-4 text-[13px] font-semibold text-white transition-colors hover:bg-rose-700 cursor-pointer shrink-0"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span className="hidden sm:inline">Dừng</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Gửi tin nhắn"
                  className="flex h-[42px] items-center gap-2 rounded-xl bg-stone-950 px-4 text-[13px] font-semibold text-[#FAF8F3] transition-colors hover:bg-stone-800 disabled:opacity-45 cursor-pointer shrink-0 dark:bg-gradient-to-r dark:from-amber-400 dark:to-yellow-500 dark:text-stone-950"
                >
                  <Send className="h-4 w-4" />
                  <span className="hidden sm:inline">Gửi</span>
                </button>
              )}
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

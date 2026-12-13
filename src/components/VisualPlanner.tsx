import {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Columns3,
  FileText,
  Image as ImageIcon,
  ImagePlus,
  LayoutGrid,
  Loader2,
  Menu,
  Moon,
  Plus,
  Sparkles,
  Sun,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import {
  saveImageFileToDb,
  StoredMediaRecord,
} from '../data/plannerMediaDb';
import {COVER_PRESETS} from '../data/workspaceStorage';
import {
  Note,
  PlanItem,
  PlannerSettings,
  PlannerTimeframe,
  PlanStatus,
  TaskItem,
  TaskPriority,
  TaskStatus,
  ThemeMode,
  VisionBoard,
} from '../types/note';
import {formatDateWithPreference} from '../utils/dateFormatting';
import {VisionBoardSection} from './VisionBoardSection';

interface VisualPlannerProps {
  plans: PlanItem[];
  tasks: TaskItem[];
  notes: Note[];
  visionBoards: VisionBoard[];
  mediaMap: Record<string, StoredMediaRecord>;
  onMediaSaved: (record: StoredMediaRecord) => void;
  onCreatePlan: (
    plan: Omit<PlanItem, 'id' | 'createdAt' | 'updatedAt'>,
    initialTasks?: Array<{
      title: string;
      description: string;
      dueDate: string;
      priority: TaskPriority;
    }>,
  ) => string;
  onUpdatePlan: (plan: PlanItem) => void;
  onDeletePlan: (planId: string) => void;
  onCreateTask: (input: Omit<TaskItem, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateTask: (task: TaskItem) => void;
  onDeleteTask: (taskId: string) => void;
  onConvertTaskToNote: (task: TaskItem) => void;
  onCreateVisionBoard: (title: string, description: string) => string;
  onUpdateVisionBoard: (board: VisionBoard) => void;
  onDeleteVisionBoard: (boardId: string) => void;
  onPersistBeforeAiCall: () => void;
  onOpenNoteById: (noteId: string) => void;
  onOpenMobileMenu: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  requestedPlanId?: string | null;
  onConsumeRequestedPlanId?: () => void;
  pendingConvertNoteId?: string | null;
  onConsumePendingConvertNoteId?: () => void;
  plannerSettings?: PlannerSettings;
}

const PLAN_STATUS_LABELS: Record<PlanStatus, string> = {
  planning: 'Đang lập',
  active: 'Đang thực hiện',
  completed: 'Hoàn thành',
  paused: 'Tạm dừng',
};

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Thấp',
  medium: 'Trung bình',
  high: 'Cao',
  urgent: 'Khẩn cấp',
};

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getDateWindow(
  anchorDateStr: string,
  timeframe: PlannerTimeframe,
  weekStartsOn: 'monday' | 'sunday' = 'monday',
  dateFormat: PlannerSettings['dateFormat'] = 'dd/MM/yyyy',
): {start: string; end: string; label: string} {
  const anchor = new Date(`${anchorDateStr}T00:00:00`);
  if (Number.isNaN(anchor.getTime())) {
    const today = getTodayIso();
    return {start: today, end: today, label: formatDateWithPreference(today, dateFormat)};
  }

  if (timeframe === 'day') {
    return {
      start: anchorDateStr,
      end: anchorDateStr,
      label: formatDateWithPreference(anchorDateStr, dateFormat),
    };
  }

  if (timeframe === 'week') {
    const day = anchor.getDay(); // 0 = Sun, 1 = Mon, ...
    const diffToStart =
      weekStartsOn === 'sunday' ? -day : day === 0 ? -6 : 1 - day;
    const start = new Date(anchor);
    start.setDate(anchor.getDate() + diffToStart);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    const startIso = start.toISOString().slice(0, 10);
    const endIso = end.toISOString().slice(0, 10);
    return {
      start: startIso,
      end: endIso,
      label: `${formatDateWithPreference(startIso, dateFormat)} – ${formatDateWithPreference(endIso, dateFormat)}`,
    };
  }

  const start = new Date(anchor.getFullYear(), anchor.getMonth(), 1);
  const end = new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0);
  return {
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
    label: `Tháng ${anchor.getMonth() + 1}/${anchor.getFullYear()}`,
  };
}

function overlapsWindow(
  startA: string,
  endA: string,
  winStart: string,
  winEnd: string,
): boolean {
  const s = startA || endA;
  const e = endA || startA;
  if (!s && !e) return true;
  return s <= winEnd && e >= winStart;
}

export function VisualPlanner({
  plans,
  tasks,
  notes,
  visionBoards,
  mediaMap,
  onMediaSaved,
  onCreatePlan,
  onUpdatePlan,
  onDeletePlan,
  onCreateTask,
  onUpdateTask,
  onDeleteTask,
  onConvertTaskToNote,
  onCreateVisionBoard,
  onUpdateVisionBoard,
  onDeleteVisionBoard,
  onPersistBeforeAiCall,
  onOpenNoteById,
  onOpenMobileMenu,
  theme,
  onToggleTheme,
  requestedPlanId,
  onConsumeRequestedPlanId,
  pendingConvertNoteId,
  onConsumePendingConvertNoteId,
  plannerSettings,
}: VisualPlannerProps) {
  const defaultView: PlannerTimeframe = plannerSettings?.defaultView ?? 'month';
  const weekStartsOn = plannerSettings?.weekStartsOn ?? 'monday';
  const dateFormat = plannerSettings?.dateFormat ?? 'dd/MM/yyyy';
  const defaultPriority: TaskPriority = plannerSettings?.defaultPriority ?? 'medium';
  const showCoverImages = plannerSettings?.showCoverImages ?? true;
  const defaultPlanDetailView = plannerSettings?.defaultPlanDetailView ?? 'kanban';
  const compactTaskCards = plannerSettings?.compactTaskCards ?? false;

  const [plannerTab, setPlannerTab] = useState<'plans' | 'schedule' | 'vision'>('plans');
  const [timeframe, setTimeframe] = useState<PlannerTimeframe>(defaultView);
  const [anchorDate, setAnchorDate] = useState<string>(getTodayIso);
  const [selectedPlanId, setSelectedPlanId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'kanban' | 'gallery'>(defaultPlanDetailView);

  useEffect(() => {
    setTimeframe(defaultView);
  }, [defaultView]);

  useEffect(() => {
    setDetailTab(defaultPlanDetailView);
  }, [defaultPlanDetailView]);

  useEffect(() => {
    if (requestedPlanId) {
      setPlannerTab('plans');
      setSelectedPlanId(requestedPlanId);
      onConsumeRequestedPlanId?.();
    }
  }, [requestedPlanId, onConsumeRequestedPlanId]);

  useEffect(() => {
    if (pendingConvertNoteId) {
      setPlannerTab('plans');
      setSelectedPlanId(null);
      setAiSourceNoteId(pendingConvertNoteId);
      setAiGoal('');
      setAiError(null);
      setShowAiModal(true);
      onConsumePendingConvertNoteId?.();
    }
  }, [pendingConvertNoteId, onConsumePendingConvertNoteId]);

  // Create/Edit Plan Modal
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [editingPlan, setEditingPlan] = useState<PlanItem | null>(null);
  const [planTitle, setPlanTitle] = useState('');
  const [planDesc, setPlanDesc] = useState('');
  const [planStart, setPlanStart] = useState(getTodayIso());
  const [planEnd, setPlanEnd] = useState(getTodayIso());
  const [planPriority, setPlanPriority] = useState<TaskPriority>(defaultPriority);
  const [planStatus, setPlanStatus] = useState<PlanStatus>('active');
  const [planCoverMediaId, setPlanCoverMediaId] = useState<string | undefined>(undefined);
  const [planCoverPreset, setPlanCoverPreset] = useState<string | undefined>(
    COVER_PRESETS[0].url,
  );
  const [uploadError, setUploadError] = useState<string | null>(null);

  // AI Planner Modal
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiGoal, setAiGoal] = useState('');
  const [aiSourceNoteId, setAiSourceNoteId] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // AI Progress Review inside Plan Detail
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewText, setReviewText] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

  // Detail Add Task inline form
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDue, setNewTaskDue] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>(defaultPriority);
  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);

  // Lightbox image preview in Gallery
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [taskUploadTargetId, setTaskUploadTargetId] = useState<string | null>(null);
  const [taskUploadError, setTaskUploadError] = useState<string | null>(null);

  const coverInputRef = useRef<HTMLInputElement>(null);
  const detailCoverInputRef = useRef<HTMLInputElement>(null);
  const taskImageInputRef = useRef<HTMLInputElement>(null);

  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) ?? null,
    [plans, selectedPlanId],
  );

  const dateWindow = useMemo(
    () => getDateWindow(anchorDate, timeframe, weekStartsOn, dateFormat),
    [anchorDate, timeframe, weekStartsOn, dateFormat],
  );

  const schedulePlans = useMemo(
    () =>
      plans.filter((p) =>
        overlapsWindow(p.startDate, p.endDate, dateWindow.start, dateWindow.end),
      ),
    [plans, dateWindow],
  );

  const scheduleTasks = useMemo(
    () =>
      tasks.filter((t) => {
        if (!t.dueDate) return false;
        return t.dueDate >= dateWindow.start && t.dueDate <= dateWindow.end;
      }),
    [tasks, dateWindow],
  );

  const accessibleNotes = useMemo(
    () => notes.filter((n) => !n.trashed),
    [notes],
  );

  const getPlanProgress = (planId: string) => {
    const planTasks = tasks.filter((t) => t.planId === planId);
    const total = planTasks.length;
    const completed = planTasks.filter((t) => t.status === 'completed').length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {total, completed, percent, planTasks};
  };

  const resolvePlanCover = (plan: PlanItem): string | undefined => {
    if (plan.coverMediaId && mediaMap[plan.coverMediaId]) {
      return mediaMap[plan.coverMediaId].dataUrl;
    }
    return plan.coverPresetUrl;
  };

  const openCreatePlanModal = () => {
    setEditingPlan(null);
    setPlanTitle('');
    setPlanDesc('');
    setPlanStart(getTodayIso());
    setPlanEnd(getTodayIso());
    setPlanPriority(defaultPriority);
    setPlanStatus('active');
    setPlanCoverMediaId(undefined);
    setPlanCoverPreset(COVER_PRESETS[0].url);
    setUploadError(null);
    setShowPlanModal(true);
  };

  const openEditPlanModal = (plan: PlanItem) => {
    setEditingPlan(plan);
    setPlanTitle(plan.title);
    setPlanDesc(plan.description);
    setPlanStart(plan.startDate);
    setPlanEnd(plan.endDate);
    setPlanPriority(plan.priority);
    setPlanStatus(plan.status);
    setPlanCoverMediaId(plan.coverMediaId);
    setPlanCoverPreset(plan.coverPresetUrl);
    setUploadError(null);
    setShowPlanModal(true);
  };

  const handleSavePlanModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!planTitle.trim()) return;
    if (editingPlan) {
      onUpdatePlan({
        ...editingPlan,
        title: planTitle.trim(),
        description: planDesc.trim(),
        startDate: planStart,
        endDate: planEnd,
        priority: planPriority,
        status: planStatus,
        coverMediaId: planCoverMediaId,
        coverPresetUrl: planCoverPreset,
        updatedAt: new Date().toISOString(),
      });
    } else {
      const id = onCreatePlan({
        title: planTitle.trim(),
        description: planDesc.trim(),
        startDate: planStart,
        endDate: planEnd,
        priority: planPriority,
        status: planStatus,
        coverMediaId: planCoverMediaId,
        coverPresetUrl: planCoverPreset,
      });
      setSelectedPlanId(id);
    }
    setShowPlanModal(false);
  };

  const handleUploadCoverFile = async (
    file: File,
    applyDirectlyToPlan?: PlanItem,
  ) => {
    setUploadError(null);
    try {
      const rec = await saveImageFileToDb(file);
      onMediaSaved(rec);
      if (applyDirectlyToPlan) {
        onUpdatePlan({
          ...applyDirectlyToPlan,
          coverMediaId: rec.id,
          coverPresetUrl: undefined,
          updatedAt: new Date().toISOString(),
        });
      } else {
        setPlanCoverMediaId(rec.id);
        setPlanCoverPreset(undefined);
      }
    } catch (err) {
      setUploadError(
        err instanceof Error ? err.message : 'Không thể tải ảnh bìa lên.',
      );
    }
  };

  const handleUploadTaskImages = async (files: FileList) => {
    if (!taskUploadTargetId) return;
    const targetTask = tasks.find((t) => t.id === taskUploadTargetId);
    if (!targetTask) return;

    setTaskUploadError(null);
    const addedIds: string[] = [];

    for (const file of Array.from(files)) {
      try {
        const rec = await saveImageFileToDb(file);
        onMediaSaved(rec);
        addedIds.push(rec.id);
      } catch (err) {
        setTaskUploadError(
          err instanceof Error ? err.message : 'Ảnh không hợp lệ.',
        );
      }
    }

    if (addedIds.length > 0) {
      onUpdateTask({
        ...targetTask,
        attachmentMediaIds: [
          ...(targetTask.attachmentMediaIds ?? []),
          ...addedIds,
        ],
        updatedAt: new Date().toISOString(),
      });
    }
    setTaskUploadTargetId(null);
  };

  const handleGenerateAiPlan = async (e: React.FormEvent) => {
    e.preventDefault();
    const noteObj = aiSourceNoteId
      ? accessibleNotes.find((n) => n.id === aiSourceNoteId)
      : undefined;

    // Prevent duplicating if a plan already exists for this note
    if (noteObj) {
      const existing = plans.find((p) => p.sourceNoteId === noteObj.id);
      if (existing) {
        setShowAiModal(false);
        setSelectedPlanId(existing.id);
        return;
      }
    }

    const goalPayload = noteObj
      ? `${noteObj.content}\n${aiGoal.trim()}`.trim()
      : aiGoal.trim();

    if (!goalPayload || aiGenerating) return;

    onPersistBeforeAiCall();
    setAiGenerating(true);
    setAiError(null);

    try {
      const res = await fetch('/api/ai-planner/generate', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          goal: goalPayload,
          sourceNoteTitle: noteObj?.title ?? '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'Không thể tạo kế hoạch bằng Gemini.');
        return;
      }

      const generated = data.plan;
      const preset =
        COVER_PRESETS.find((c) => c.id === generated.coverStyle)?.url ??
        COVER_PRESETS[0].url;

      const generatedTasks = Array.isArray(generated.tasks)
        ? generated.tasks.map(
            (t: {
              title?: string;
              description?: string;
              dueDate?: string;
              priority?: string;
            }) => ({
              title: (t.title ?? 'Công việc mới').trim(),
              description: (t.description ?? '').trim(),
              dueDate: (t.dueDate ?? '').trim(),
              priority: (['low', 'medium', 'high', 'urgent'].includes(
                t.priority ?? '',
              )
                ? t.priority
                : 'medium') as TaskPriority,
            }),
          )
        : [];

      const createdPlanId = onCreatePlan(
        {
          title: generated.title || 'Kế hoạch mới từ AI',
          description: generated.description || '',
          startDate: generated.startDate || getTodayIso(),
          endDate: generated.endDate || getTodayIso(),
          priority: (['low', 'medium', 'high', 'urgent'].includes(
            generated.priority ?? '',
          )
            ? generated.priority
            : 'medium') as TaskPriority,
          status: 'active',
          coverPresetUrl: preset,
          imageSuggestion: generated.imageSuggestion || '',
          sourceNoteId: noteObj?.id,
        },
        generatedTasks,
      );

      setShowAiModal(false);
      setAiGoal('');
      setAiSourceNoteId('');
      setSelectedPlanId(createdPlanId);
    } catch {
      setAiError('Mất kết nối tới máy chủ Gemini Planner.');
    } finally {
      setAiGenerating(false);
    }
  };

  const handleReviewPlanProgress = async (plan: PlanItem, planTasks: TaskItem[]) => {
    if (reviewLoading) return;
    onPersistBeforeAiCall();
    setReviewLoading(true);
    setReviewError(null);
    setReviewText(null);
    try {
      const res = await fetch('/api/ai-planner/review', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          title: plan.title,
          startDate: plan.startDate,
          endDate: plan.endDate,
          tasks: planTasks.map((t) => ({
            title: t.title,
            status: t.status,
            priority: t.priority,
            dueDate: t.dueDate,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReviewError(data.error || 'Không thể đánh giá tiến độ.');
      } else {
        setReviewText(data.review);
      }
    } catch {
      setReviewError('Lỗi kết nối khi gọi AI đánh giá tiến độ.');
    } finally {
      setReviewLoading(false);
    }
  };

  // ---------------- Plan Detail View (Visual Plan: Cover + Kanban + Gallery) ----------------
  if (selectedPlan) {
    const {total, completed, percent, planTasks} = getPlanProgress(selectedPlan.id);
    const coverSrc = resolvePlanCover(selectedPlan);

    const galleryItems: Array<{
      id: string;
      url: string;
      caption: string;
      source: string;
    }> = [];
    if (coverSrc) {
      galleryItems.push({
        id: `cover-${selectedPlan.id}`,
        url: coverSrc,
        caption: selectedPlan.title,
        source: 'Ảnh bìa kế hoạch',
      });
    }
    planTasks.forEach((task) => {
      (task.attachmentMediaIds ?? []).forEach((mid) => {
        const rec = mediaMap[mid];
        if (rec) {
          galleryItems.push({
            id: `${task.id}-${mid}`,
            url: rec.dataUrl,
            caption: rec.name,
            source: `Công việc: ${task.title}`,
          });
        }
      });
    });

    const kanbanColumns: Array<{status: TaskStatus; title: string}> = [
      {status: 'pending', title: 'To Do'},
      {status: 'in_progress', title: 'In Progress'},
      {status: 'completed', title: 'Completed'},
    ];

    return (
      <div className="mx-auto max-w-6xl space-y-6 pb-24">
        <input
          ref={detailCoverInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleUploadCoverFile(f, selectedPlan);
            e.target.value = '';
          }}
          className="hidden"
        />

        <input
          ref={taskImageInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          multiple
          onChange={(e) => {
            if (e.target.files?.length) void handleUploadTaskImages(e.target.files);
            e.target.value = '';
          }}
          className="hidden"
        />

        {/* Top Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSelectedPlanId(null);
                setReviewText(null);
                setReviewError(null);
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-stone-900/12 bg-white/75 px-3.5 py-2 text-[13px] font-medium text-stone-900 backdrop-blur-md hover:bg-white cursor-pointer dark:border-amber-200/15 dark:bg-[#161410]/75 dark:text-[#F6F2E9]"
            >
              <ArrowLeft className="h-4 w-4 text-amber-700 dark:text-amber-300" />
              <span>Tất cả kế hoạch</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleReviewPlanProgress(selectedPlan, planTasks)}
              disabled={reviewLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-700/25 bg-white/80 px-3.5 py-2 text-[12.5px] font-semibold text-amber-900 hover:bg-white cursor-pointer dark:border-amber-300/25 dark:bg-[#1B1812]/80 dark:text-amber-300"
            >
              {reviewLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>AI đánh giá tiến độ</span>
            </button>

            <button
              type="button"
              onClick={() => openEditPlanModal(selectedPlan)}
              className="rounded-xl border border-stone-900/12 bg-white/75 px-3.5 py-2 text-[12.5px] font-semibold text-stone-900 hover:bg-white cursor-pointer dark:border-amber-200/15 dark:bg-[#161410]/75 dark:text-[#F6F2E9]"
            >
              Sửa kế hoạch
            </button>

            <button
              type="button"
              onClick={() => {
                onDeletePlan(selectedPlan.id);
                setSelectedPlanId(null);
              }}
              aria-label="Xóa kế hoạch"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-700 hover:bg-rose-500/20 cursor-pointer dark:text-rose-300"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Hero Cover Card */}
        <section className="overflow-hidden rounded-3xl border border-stone-900/12 bg-white/75 backdrop-blur-md shadow-[0_10px_36px_rgba(12,10,9,0.08)] dark:border-amber-200/15 dark:bg-[#161410]/75">
          <div className="relative h-52 sm:h-64 w-full overflow-hidden bg-gradient-to-br from-amber-500/25 via-stone-500/15 to-yellow-600/20">
            {coverSrc ? (
              <img
                src={coverSrc}
                alt={selectedPlan.title}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-stone-600 dark:text-stone-300">
                <ImageIcon className="h-8 w-8 opacity-60 text-amber-700 dark:text-amber-300" />
                <span className="mt-2 text-[13px]">Chưa có ảnh bìa</span>
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />

            <div className="absolute right-4 top-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => detailCoverInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/90 px-3 py-1.5 text-[12px] font-semibold text-stone-950 backdrop-blur-md hover:bg-white cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-amber-700" />
                <span>Đổi ảnh bìa</span>
              </button>
              {coverSrc && (
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePlan({
                      ...selectedPlan,
                      coverMediaId: undefined,
                      coverPresetUrl: undefined,
                      updatedAt: new Date().toISOString(),
                    })
                  }
                  className="inline-flex items-center gap-1 rounded-xl bg-stone-950/80 px-3 py-1.5 text-[12px] font-medium text-white backdrop-blur-md hover:bg-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Xóa ảnh</span>
                </button>
              )}
            </div>

            <div className="absolute bottom-4 left-5 right-5 text-white">
              <div className="flex flex-wrap items-center gap-2 text-[12px] text-amber-200">
                <span>{PLAN_STATUS_LABELS[selectedPlan.status]}</span>
                <span aria-hidden="true">·</span>
                <span>Ưu tiên {PRIORITY_LABELS[selectedPlan.priority]}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {formatDateWithPreference(selectedPlan.startDate, dateFormat)} →{' '}
                  {formatDateWithPreference(selectedPlan.endDate, dateFormat)}
                </span>
              </div>
              <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-bold">
                {selectedPlan.title}
              </h2>
            </div>
          </div>

          <div className="p-5 sm:p-6 space-y-4">
            {uploadError && (
              <p className="text-[12.5px] text-rose-600 dark:text-rose-400">
                {uploadError}
              </p>
            )}

            {selectedPlan.description && (
              <p className="text-[14px] leading-relaxed text-stone-700 dark:text-stone-300">
                {selectedPlan.description}
              </p>
            )}

            {selectedPlan.imageSuggestion && (
              <p className="text-[12.5px] italic text-stone-500 dark:text-amber-300/80">
                Gợi ý hình ảnh AI: {selectedPlan.imageSuggestion}
              </p>
            )}

            {/* Progress Bar */}
            <div>
              <div className="flex items-center justify-between text-[12.5px] font-semibold">
                <span className="text-stone-700 dark:text-stone-300">
                  Tiến độ hoàn thành
                </span>
                <span className="font-mono tabular-nums text-amber-800 dark:text-amber-300">
                  {completed}/{total} công việc ({percent}%)
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-stone-900/10 dark:bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-400 transition-all duration-300"
                  style={{width: `${percent}%`}}
                />
              </div>
            </div>

            {reviewError && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-[13px] text-rose-800 dark:text-rose-200">
                {reviewError}
              </div>
            )}

            {reviewText && (
              <div className="rounded-xl border border-amber-600/30 bg-amber-500/10 p-4 text-[13.5px] leading-relaxed text-stone-900 dark:border-amber-300/25 dark:bg-amber-400/10 dark:text-[#F6F2E9] whitespace-pre-line">
                <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-amber-800 dark:text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Đánh giá &amp; Đề xuất từ Klishko</span>
                </div>
                {reviewText}
              </div>
            )}
          </div>
        </section>

        {/* Sub-Tabs: Kanban vs Gallery */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDetailTab('kanban')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-semibold cursor-pointer ${
                detailTab === 'kanban'
                  ? 'bg-stone-950 text-[#FAF8F3] dark:bg-amber-400/20 dark:text-amber-200 dark:border dark:border-amber-300/30'
                  : 'bg-white/70 text-stone-700 dark:bg-[#161410]/65 dark:text-stone-300'
              }`}
            >
              <Columns3 className="h-4 w-4" />
              <span>Kanban ({planTasks.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setDetailTab('gallery')}
              className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13px] font-semibold cursor-pointer ${
                detailTab === 'gallery'
                  ? 'bg-stone-950 text-[#FAF8F3] dark:bg-amber-400/20 dark:text-amber-200 dark:border dark:border-amber-300/30'
                  : 'bg-white/70 text-stone-700 dark:bg-[#161410]/65 dark:text-stone-300'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
              <span>Gallery ({galleryItems.length})</span>
            </button>
          </div>

          {taskUploadError && (
            <span className="text-[12.5px] text-rose-600 dark:text-rose-400">
              {taskUploadError}
            </span>
          )}
        </div>

        {detailTab === 'kanban' ? (
          <div className="space-y-4">
            {/* Quick Add Task to Plan (synced directly to Task Manager) */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTaskTitle.trim()) return;
                onCreateTask({
                  title: newTaskTitle.trim(),
                  description: '',
                  dueDate: newTaskDue || selectedPlan.endDate,
                  priority: newTaskPriority,
                  status: 'pending',
                  planId: selectedPlan.id,
                });
                setNewTaskTitle('');
              }}
              className="flex flex-wrap items-center gap-2.5 rounded-2xl border border-stone-900/12 bg-white/75 p-3 backdrop-blur-md dark:border-amber-200/15 dark:bg-[#161410]/70"
            >
              <input
                type="text"
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="Thêm công việc mới vào kế hoạch (tự động đồng bộ Task Manager)..."
                className="min-w-[200px] flex-1 rounded-xl border border-stone-900/12 bg-white/90 px-3.5 py-2 text-[13.5px] text-stone-950 focus:outline-none dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
              />
              <input
                type="date"
                value={newTaskDue}
                onChange={(e) => setNewTaskDue(e.target.value)}
                className="rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2 text-[12.5px] text-stone-900 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
              />
              <select
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                className="rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2 text-[12.5px] text-stone-900 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
              >
                <option value="low">Thấp</option>
                <option value="medium">Trung bình</option>
                <option value="high">Cao</option>
                <option value="urgent">Khẩn cấp</option>
              </select>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-950 px-4 py-2 text-[13px] font-semibold text-[#FAF8F3] hover:bg-stone-800 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
              >
                <Plus className="h-4 w-4" />
                <span>Thêm</span>
              </button>
            </form>

            {/* 3-Column Kanban Board */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
              {kanbanColumns.map((col) => {
                const colTasks = planTasks.filter((t) => t.status === col.status);
                return (
                  <div
                    key={col.status}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => {
                      if (!draggedTaskId) return;
                      const dragged = tasks.find((t) => t.id === draggedTaskId);
                      if (dragged && dragged.status !== col.status) {
                        onUpdateTask({
                          ...dragged,
                          status: col.status,
                          updatedAt: new Date().toISOString(),
                        });
                      }
                      setDraggedTaskId(null);
                    }}
                    className="flex flex-col rounded-2xl border border-stone-900/12 bg-white/65 p-3.5 backdrop-blur-md dark:border-amber-200/15 dark:bg-[#161410]/65"
                  >
                    <div className="mb-3 flex items-center justify-between px-1">
                      <span className="text-[13px] font-bold text-stone-950 dark:text-[#F6F2E9]">
                        {col.title}
                      </span>
                      <span className="font-mono text-[12px] tabular-nums text-amber-800 dark:text-amber-300">
                        {colTasks.length}
                      </span>
                    </div>

                    <div className="space-y-3 min-h-[120px]">
                      {colTasks.map((task) => (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={() => setDraggedTaskId(task.id)}
                          onDragEnd={() => setDraggedTaskId(null)}
                          className={`rounded-xl border border-stone-900/12 bg-white/90 ${
                            compactTaskCards ? 'p-2.5 space-y-1.5' : 'p-3.5 space-y-2.5'
                          } shadow-xs transition-transform hover:-translate-y-0.5 cursor-grab dark:border-amber-200/15 dark:bg-[#201C16]`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-[13.5px] font-semibold text-stone-950 dark:text-[#F6F2E9]">
                              {task.title}
                            </div>
                            <button
                              type="button"
                              onClick={() => onDeleteTask(task.id)}
                              aria-label="Xóa công việc"
                              className="text-stone-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>

                          {!compactTaskCards && task.description && (
                            <p className="text-[12.5px] text-stone-600 dark:text-stone-300">
                              {task.description}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center gap-2 text-[11.5px] text-stone-500 dark:text-stone-400">
                            <span>Ưu tiên {PRIORITY_LABELS[task.priority]}</span>
                            {task.dueDate && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-mono tabular-nums">
                                  {formatDateWithPreference(task.dueDate, dateFormat)}
                                </span>
                              </>
                            )}
                          </div>

                          {/* Task Attached Images */}
                          {task.attachmentMediaIds &&
                            task.attachmentMediaIds.length > 0 && (
                              <div className="flex flex-wrap gap-1.5 pt-1">
                                {task.attachmentMediaIds.map((mid) => {
                                  const rec = mediaMap[mid];
                                  if (!rec) return null;
                                  return (
                                    <div
                                      key={mid}
                                      className="group relative h-14 w-14 overflow-hidden rounded-lg border border-stone-900/12"
                                    >
                                      <img
                                        src={rec.dataUrl}
                                        alt={rec.name}
                                        onClick={() => setLightboxUrl(rec.dataUrl)}
                                        className="h-full w-full object-cover cursor-pointer"
                                      />
                                      <button
                                        type="button"
                                        onClick={() =>
                                          onUpdateTask({
                                            ...task,
                                            attachmentMediaIds:
                                              task.attachmentMediaIds?.filter(
                                                (id) => id !== mid,
                                              ),
                                          })
                                        }
                                        aria-label="Gỡ ảnh"
                                        className="absolute right-0.5 top-0.5 hidden h-4 w-4 items-center justify-center rounded bg-black/75 text-white group-hover:flex cursor-pointer"
                                      >
                                        <X className="h-3 w-3" />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                          {/* Task Actions: Attach Image, Convert to Note, Move Status */}
                          <div className="flex flex-wrap items-center justify-between gap-1.5 pt-2 border-t border-stone-900/[0.06] dark:border-amber-200/10">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setTaskUploadTargetId(task.id);
                                  taskImageInputRef.current?.click();
                                }}
                                title="Đính kèm ảnh vào công việc"
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-medium text-stone-700 hover:bg-stone-900/5 dark:text-stone-300 dark:hover:bg-white/10 cursor-pointer"
                              >
                                <ImagePlus className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" />
                                <span>Ảnh</span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  task.linkedNoteId
                                    ? onOpenNoteById(task.linkedNoteId)
                                    : onConvertTaskToNote(task)
                                }
                                title="Lưu thành ghi chú trong Personal Notes"
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-medium text-amber-800 hover:bg-amber-500/12 dark:text-amber-300 cursor-pointer"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                <span>
                                  {task.linkedNoteId ? 'Mở ghi chú' : 'Thành ghi chú'}
                                </span>
                              </button>
                            </div>

                            <select
                              value={task.status}
                              onChange={(e) =>
                                onUpdateTask({
                                  ...task,
                                  status: e.target.value as TaskStatus,
                                  updatedAt: new Date().toISOString(),
                                })
                              }
                              aria-label="Chuyển cột Kanban"
                              className="rounded-lg border border-stone-900/12 bg-white px-2 py-1 text-[11.5px] dark:border-amber-200/15 dark:bg-[#161410] dark:text-[#F6F2E9]"
                            >
                              <option value="pending">To Do</option>
                              <option value="in_progress">In Progress</option>
                              <option value="completed">Completed</option>
                            </select>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Gallery Mode */
          <div className="space-y-4">
            {galleryItems.length === 0 ? (
              <div className="rounded-2xl border border-stone-900/12 bg-white/70 px-6 py-12 text-center backdrop-blur-md dark:border-amber-200/15 dark:bg-[#161410]/65">
                <p className="text-[14px] text-stone-600 dark:text-stone-300">
                  Chưa có hình ảnh nào trong kế hoạch này. Hãy tải ảnh bìa hoặc đính kèm ảnh vào các công việc trong Kanban.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {galleryItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setLightboxUrl(item.url)}
                    className="group overflow-hidden rounded-2xl border border-stone-900/12 bg-white/75 text-left backdrop-blur-md transition-all hover:-translate-y-1 dark:border-amber-200/15 dark:bg-[#161410]/75 cursor-pointer"
                  >
                    <div className="aspect-[4/3] overflow-hidden bg-stone-200 dark:bg-[#201C16]">
                      <img
                        src={item.url}
                        alt={item.caption}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="p-3.5">
                      <div className="truncate text-[13px] font-semibold text-stone-950 dark:text-[#F6F2E9]">
                        {item.caption}
                      </div>
                      <div className="mt-0.5 truncate text-[11.5px] text-stone-500 dark:text-amber-300/80">
                        {item.source}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Gallery Lightbox */}
        {lightboxUrl && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            onClick={() => setLightboxUrl(null)}
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Đóng xem ảnh"
              className="absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={lightboxUrl}
              alt="Xem chi tiết ảnh"
              className="max-h-[88vh] max-w-full rounded-2xl object-contain shadow-2xl"
            />
          </div>
        )}
      </div>
    );
  }

  // ---------------- Main Dashboard Planner View ----------------
  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-24">
      <input
        ref={coverInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handleUploadCoverFile(f);
          e.target.value = '';
        }}
        className="hidden"
      />

      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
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
            <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-stone-950 dark:text-[#FAF8F3]">
              Visual Planner
            </h2>
            <p className="text-[13.5px] text-stone-600 dark:text-stone-400">
              Lập kế hoạch trực quan, Kanban đồng bộ Task Manager và Vision Board cá nhân cho Ngài.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setAiError(null);
              setShowAiModal(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl border border-amber-700/25 bg-white/80 px-3.5 py-2.5 text-[13px] font-semibold text-amber-900 backdrop-blur-md hover:bg-white cursor-pointer dark:border-amber-300/25 dark:bg-[#1B1812]/80 dark:text-amber-300"
          >
            <Wand2 className="h-4 w-4" />
            <span>Klishko tạo kế hoạch</span>
          </button>

          <button
            type="button"
            onClick={openCreatePlanModal}
            className="inline-flex items-center gap-2 rounded-xl bg-stone-950 px-4 py-2.5 text-[13px] font-semibold text-[#FAF8F3] hover:bg-stone-800 cursor-pointer dark:bg-gradient-to-r dark:from-amber-400 dark:to-yellow-500 dark:text-stone-950"
          >
            <Plus className="h-4 w-4" />
            <span>Tạo kế hoạch</span>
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

      {/* Mode Switcher Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            {id: 'plans', label: `Kế hoạch (${plans.length})`},
            {id: 'schedule', label: 'Lịch trình Ngày / Tuần / Tháng'},
            {id: 'vision', label: `Vision Board (${visionBoards.length})`},
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setPlannerTab(t.id)}
            className={`rounded-xl px-4 py-2 text-[13px] font-semibold transition-colors cursor-pointer ${
              plannerTab === t.id
                ? 'bg-stone-950 text-[#FAF8F3] dark:bg-amber-400/20 dark:text-amber-200 dark:border dark:border-amber-300/30'
                : 'border border-stone-900/12 bg-white/70 text-stone-700 hover:bg-white dark:border-amber-200/15 dark:bg-[#161410]/65 dark:text-stone-300'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {plannerTab === 'vision' ? (
        <VisionBoardSection
          boards={visionBoards}
          mediaMap={mediaMap}
          onMediaSaved={onMediaSaved}
          onCreateBoard={onCreateVisionBoard}
          onUpdateBoard={onUpdateVisionBoard}
          onDeleteBoard={onDeleteVisionBoard}
        />
      ) : plannerTab === 'schedule' ? (
        /* Day / Week / Month Schedule View */
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-900/12 bg-white/75 p-4 backdrop-blur-md dark:border-amber-200/15 dark:bg-[#161410]/70">
            <div className="flex items-center gap-1.5">
              {(
                [
                  {id: 'day', label: 'Ngày'},
                  {id: 'week', label: 'Tuần'},
                  {id: 'month', label: 'Tháng'},
                ] as const
              ).map((tf) => (
                <button
                  key={tf.id}
                  type="button"
                  onClick={() => setTimeframe(tf.id)}
                  className={`rounded-xl px-3.5 py-1.5 text-[12.5px] font-semibold cursor-pointer ${
                    timeframe === tf.id
                      ? 'bg-stone-950 text-[#FAF8F3] dark:bg-amber-400 dark:text-stone-950'
                      : 'bg-stone-900/5 text-stone-700 dark:bg-white/5 dark:text-stone-300'
                  }`}
                >
                  {tf.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="date"
                value={anchorDate}
                onChange={(e) => setAnchorDate(e.target.value)}
                aria-label="Chọn mốc ngày"
                className="rounded-xl border border-stone-900/12 bg-white/90 px-3 py-1.5 text-[13px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
              />
              <button
                type="button"
                onClick={() => setAnchorDate(getTodayIso())}
                className="rounded-xl border border-stone-900/12 bg-white/85 px-3 py-1.5 text-[12.5px] font-medium text-stone-800 hover:bg-white cursor-pointer dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
              >
                Hôm nay
              </button>
            </div>
          </div>

          <div className="text-[13.5px] font-semibold text-stone-700 dark:text-amber-200">
            Khung thời gian: {dateWindow.label}
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <section className="space-y-3 rounded-2xl border border-stone-900/12 bg-white/75 p-5 backdrop-blur-md dark:border-amber-200/15 dark:bg-[#161410]/70">
              <h3 className="font-serif text-xl font-bold text-stone-950 dark:text-[#FAF8F3]">
                Kế hoạch trong kỳ ({schedulePlans.length})
              </h3>
              {schedulePlans.length === 0 ? (
                <p className="text-[13px] text-stone-500 dark:text-stone-400">
                  Không có kế hoạch nào diễn ra trong khoảng thời gian này.
                </p>
              ) : (
                schedulePlans.map((p) => {
                  const prog = getPlanProgress(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPlanId(p.id)}
                      className="flex w-full items-center justify-between gap-3 rounded-xl border border-stone-900/12 bg-white/85 p-3 text-left hover:bg-white cursor-pointer dark:border-amber-200/15 dark:bg-[#201C16]"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-stone-950 dark:text-[#F6F2E9]">
                          {p.title}
                        </div>
                        <div className="mt-0.5 font-mono text-[11.5px] tabular-nums text-stone-500 dark:text-stone-400">
                          {formatDateWithPreference(p.startDate, dateFormat)} →{' '}
                          {formatDateWithPreference(p.endDate, dateFormat)}
                        </div>
                      </div>
                      <span className="font-mono text-[12px] font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                        {prog.percent}%
                      </span>
                    </button>
                  );
                })
              )}
            </section>

            <section className="space-y-3 rounded-2xl border border-stone-900/12 bg-white/75 p-5 backdrop-blur-md dark:border-amber-200/15 dark:bg-[#161410]/70">
              <h3 className="font-serif text-xl font-bold text-stone-950 dark:text-[#FAF8F3]">
                Công việc đến hạn ({scheduleTasks.length})
              </h3>
              {scheduleTasks.length === 0 ? (
                <p className="text-[13px] text-stone-500 dark:text-stone-400">
                  Không có công việc nào đến hạn trong khoảng thời gian này.
                </p>
              ) : (
                scheduleTasks.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-stone-900/12 bg-white/85 p-3 dark:border-amber-200/15 dark:bg-[#201C16]"
                  >
                    <div className="min-w-0">
                      <div className="truncate text-[13.5px] font-semibold text-stone-950 dark:text-[#F6F2E9]">
                        {t.title}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-stone-500 dark:text-stone-400">
                        Hạn: {formatDateWithPreference(t.dueDate, dateFormat)} · {t.status}
                      </div>
                    </div>
                    {t.status === 'completed' && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
                    )}
                  </div>
                ))
              )}
            </section>
          </div>
        </div>
      ) : /* Visual Plan Image Cards Grid */
      plans.length === 0 ? (
        <div className="rounded-3xl border border-stone-900/12 bg-white/70 px-6 py-16 text-center backdrop-blur-md dark:border-amber-200/15 dark:bg-[#161410]/65">
          <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
            Chưa có kế hoạch nào
          </h3>
          <p className="mt-2 max-w-md mx-auto text-[14px] text-stone-600 dark:text-stone-400">
            Tạo kế hoạch trực quan với ảnh bìa riêng, bảng Kanban và Gallery hoặc để Klishko Assistant chia nhỏ mục tiêu cho Ngài.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowAiModal(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-amber-700/25 bg-white px-4 py-2.5 text-[13px] font-semibold text-amber-900 hover:bg-stone-50 cursor-pointer dark:border-amber-300/25 dark:bg-[#201C16] dark:text-amber-300"
            >
              <Wand2 className="h-4 w-4" />
              <span>Tạo bằng Klishko Planner</span>
            </button>
            <button
              type="button"
              onClick={openCreatePlanModal}
              className="inline-flex items-center gap-2 rounded-xl bg-stone-950 px-5 py-2.5 text-[13px] font-semibold text-[#FAF8F3] dark:bg-amber-400 dark:text-stone-950 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>Tạo kế hoạch thủ công</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => {
            const coverSrc = resolvePlanCover(plan);
            const {total, completed, percent} = getPlanProgress(plan.id);

            return (
              <article
                key={plan.id}
                onClick={() => setSelectedPlanId(plan.id)}
                className="group flex cursor-pointer flex-col overflow-hidden rounded-2xl border border-stone-900/12 bg-white/75 backdrop-blur-md shadow-[0_8px_28px_rgba(12,10,9,0.06)] transition-all duration-200 hover:-translate-y-1 hover:bg-white/95 hover:shadow-[0_16px_38px_rgba(180,83,9,0.12)] dark:border-amber-200/15 dark:bg-[#161410]/75 dark:hover:bg-[#1E1A14]"
              >
                {/* Cover Image */}
                {showCoverImages && (
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-amber-500/20 via-stone-400/15 to-yellow-600/20">
                    {coverSrc ? (
                      <img
                        src={coverSrc}
                        alt={plan.title}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-stone-500 dark:text-stone-400">
                        <ImageIcon className="h-7 w-7 opacity-50 text-amber-700 dark:text-amber-300" />
                      </div>
                    )}
                  </div>
                )}

                {/* Card Body */}
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center gap-2 text-[12px] font-medium text-stone-500 dark:text-amber-300/85">
                      <span>{PLAN_STATUS_LABELS[plan.status]}</span>
                      <span aria-hidden="true">·</span>
                      <span>Ưu tiên {PRIORITY_LABELS[plan.priority]}</span>
                    </div>

                    <h3 className="mt-2 font-serif text-[21px] font-semibold leading-snug text-stone-950 dark:text-[#FAF8F3] line-clamp-2">
                      {plan.title}
                    </h3>

                    {plan.description && (
                      <p className="mt-1.5 text-[13.5px] leading-relaxed text-stone-600 dark:text-stone-300 line-clamp-2">
                        {plan.description}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 space-y-2.5 pt-3 border-t border-stone-900/[0.06] dark:border-amber-200/10">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="inline-flex items-center gap-1 font-mono tabular-nums text-stone-500 dark:text-stone-400">
                        <Calendar className="h-3.5 w-3.5 text-amber-700 dark:text-amber-300" />
                        {formatDateWithPreference(plan.startDate, dateFormat)} →{' '}
                        {formatDateWithPreference(plan.endDate, dateFormat)}
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-amber-800 dark:text-amber-300">
                        {completed}/{total} ({percent}%)
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-stone-900/10 dark:bg-white/10">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-400"
                        style={{width: `${percent}%`}}
                      />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Manual Create/Edit Plan Modal */}
      {showPlanModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={() => setShowPlanModal(false)}
        >
          <form
            onSubmit={handleSavePlanModal}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto space-y-4 rounded-3xl border border-stone-900/15 bg-white/95 p-6 shadow-2xl backdrop-blur-xl dark:border-amber-200/20 dark:bg-[#161410]/95"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
                {editingPlan ? 'Chỉnh sửa kế hoạch' : 'Tạo kế hoạch mới'}
              </h3>
              <button
                type="button"
                onClick={() => setShowPlanModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-[#242019]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <input
              type="text"
              required
              value={planTitle}
              onChange={(e) => setPlanTitle(e.target.value)}
              placeholder="Tên kế hoạch..."
              className="w-full rounded-xl border border-stone-900/15 bg-white px-3.5 py-2.5 text-[14px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            />

            <textarea
              rows={3}
              value={planDesc}
              onChange={(e) => setPlanDesc(e.target.value)}
              placeholder="Mô tả mục tiêu và kết quả mong muốn..."
              className="w-full rounded-xl border border-stone-900/15 bg-white px-3.5 py-2.5 text-[13.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            />

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-stone-600 dark:text-stone-300">
                  Ngày bắt đầu
                </label>
                <input
                  type="date"
                  value={planStart}
                  onChange={(e) => setPlanStart(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-[13px] dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-stone-600 dark:text-stone-300">
                  Ngày kết thúc
                </label>
                <input
                  type="date"
                  value={planEnd}
                  onChange={(e) => setPlanEnd(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-[13px] dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[12px] font-semibold text-stone-600 dark:text-stone-300">
                  Mức ưu tiên
                </label>
                <select
                  value={planPriority}
                  onChange={(e) => setPlanPriority(e.target.value as TaskPriority)}
                  className="mt-1 w-full rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-[13px] dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
                >
                  <option value="low">Thấp</option>
                  <option value="medium">Trung bình</option>
                  <option value="high">Cao</option>
                  <option value="urgent">Khẩn cấp</option>
                </select>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-stone-600 dark:text-stone-300">
                  Trạng thái
                </label>
                <select
                  value={planStatus}
                  onChange={(e) => setPlanStatus(e.target.value as PlanStatus)}
                  className="mt-1 w-full rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-[13px] dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
                >
                  <option value="planning">Đang lập</option>
                  <option value="active">Đang thực hiện</option>
                  <option value="completed">Hoàn thành</option>
                  <option value="paused">Tạm dừng</option>
                </select>
              </div>
            </div>

            {/* Cover Image Controls */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[12.5px] font-semibold text-stone-700 dark:text-stone-300">
                  Ảnh bìa kế hoạch
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-500/12 px-2.5 py-1 text-[12px] font-semibold text-amber-900 dark:text-amber-300 cursor-pointer"
                  >
                    <Upload className="h-3.5 w-3.5" />
                    <span>Tải từ máy</span>
                  </button>
                  {(planCoverMediaId || planCoverPreset) && (
                    <button
                      type="button"
                      onClick={() => {
                        setPlanCoverMediaId(undefined);
                        setPlanCoverPreset(undefined);
                      }}
                      className="text-[12px] text-rose-600 hover:underline cursor-pointer"
                    >
                      Xóa ảnh bìa
                    </button>
                  )}
                </div>
              </div>

              {uploadError && (
                <p className="text-[12px] text-rose-600 dark:text-rose-400">
                  {uploadError}
                </p>
              )}

              {planCoverMediaId && mediaMap[planCoverMediaId] ? (
                <div className="aspect-[16/9] overflow-hidden rounded-xl border border-stone-900/12">
                  <img
                    src={mediaMap[planCoverMediaId].dataUrl}
                    alt="Cover đã tải"
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {COVER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setPlanCoverPreset(preset.url);
                        setPlanCoverMediaId(undefined);
                      }}
                      className={`overflow-hidden rounded-xl border-2 cursor-pointer ${
                        planCoverPreset === preset.url
                          ? 'border-amber-600 dark:border-amber-400'
                          : 'border-transparent opacity-75 hover:opacity-100'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        className="aspect-video w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPlanModal(false)}
                className="rounded-xl px-4 py-2 text-[13px] text-stone-600 dark:text-stone-300 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="rounded-xl bg-stone-950 px-5 py-2 text-[13px] font-semibold text-[#FAF8F3] dark:bg-amber-400 dark:text-stone-950 cursor-pointer"
              >
                {editingPlan ? 'Lưu thay đổi' : 'Tạo kế hoạch'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* AI Planner Generation Modal */}
      {showAiModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={() => !aiGenerating && setShowAiModal(false)}
        >
          <form
            onSubmit={handleGenerateAiPlan}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-4 rounded-3xl border border-stone-900/15 bg-white/95 p-6 shadow-2xl backdrop-blur-xl dark:border-amber-200/20 dark:bg-[#161410]/95"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Wand2 className="h-5 w-5 text-amber-700 dark:text-amber-300" />
                <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
                  Klishko Planner
                </h3>
              </div>
              <button
                type="button"
                disabled={aiGenerating}
                onClick={() => setShowAiModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-[#242019]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-[13px] text-stone-600 dark:text-stone-300">
              Xin Ngài nhập mục tiêu lớn bằng ngôn ngữ tự nhiên hoặc chọn một ghi chú có sẵn để Klishko Assistant chia nhỏ công việc, đề xuất thời gian và tạo kế hoạch trực quan.
            </p>

            <div>
              <label className="block text-[12px] font-semibold text-stone-700 dark:text-stone-300">
                Chuyển từ ghi chú có sẵn (tuỳ chọn)
              </label>
              <select
                value={aiSourceNoteId}
                onChange={(e) => setAiSourceNoteId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-[13px] dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
              >
                <option value="">-- Nhập mục tiêu tự do --</option>
                {accessibleNotes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title || 'Ghi chú chưa đặt tên'}
                  </option>
                ))}
              </select>
            </div>

            <textarea
              rows={4}
              value={aiGoal}
              onChange={(e) => setAiGoal(e.target.value)}
              placeholder="Ví dụ: Xây dựng thói quen đọc 2 cuốn sách triết học và viết 4 bài tóm tắt trong 3 tuần tới..."
              className="w-full rounded-xl border border-stone-900/15 bg-white px-3.5 py-2.5 text-[13.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            />

            {aiError && (
              <p className="text-[12.5px] text-rose-600 dark:text-rose-400">
                {aiError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={aiGenerating}
                onClick={() => setShowAiModal(false)}
                className="rounded-xl px-4 py-2 text-[13px] text-stone-600 dark:text-stone-300 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={aiGenerating || (!aiGoal.trim() && !aiSourceNoteId)}
                className="inline-flex items-center gap-2 rounded-xl bg-stone-950 px-5 py-2 text-[13px] font-semibold text-[#FAF8F3] disabled:opacity-50 dark:bg-gradient-to-r dark:from-amber-400 dark:to-yellow-500 dark:text-stone-950 cursor-pointer"
              >
                {aiGenerating && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>{aiGenerating ? 'Đang tạo kế hoạch...' : 'Tạo kế hoạch AI'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

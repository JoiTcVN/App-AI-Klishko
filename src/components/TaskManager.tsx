import {useMemo, useState} from 'react';
import {
  AlertTriangle,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Edit3,
  Menu,
  Moon,
  Plus,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import {
  PlanItem,
  PlannerSettings,
  TaskItem,
  TaskPriority,
  TaskStatus,
  ThemeMode,
} from '../types/note';
import {formatDateWithPreference} from '../utils/dateFormatting';

interface TaskManagerProps {
  tasks: TaskItem[];
  plans?: PlanItem[];
  onCreateTask: (input: Omit<TaskItem, 'id' | 'createdAt' | 'updatedAt'>) => void;
  onUpdateTask: (task: TaskItem) => void;
  onDeleteTasks: (ids: string[]) => void;
  onBulkUpdateStatus: (ids: string[], status: TaskStatus) => void;
  onOpenAiAssistant: (initialPrompt?: string) => void;
  onOpenMobileMenu: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  plannerSettings?: PlannerSettings;
}

const PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Thấp',
  medium: 'Trung bình',
  high: 'Cao',
  urgent: 'Khẩn cấp',
};

const STATUS_LABELS: Record<TaskStatus, string> = {
  pending: 'Pending',
  in_progress: 'In Progress',
  completed: 'Completed',
};

export function TaskManager({
  tasks,
  plans = [],
  onCreateTask,
  onUpdateTask,
  onDeleteTasks,
  onBulkUpdateStatus,
  onOpenAiAssistant,
  onOpenMobileMenu,
  theme,
  onToggleTheme,
  plannerSettings,
}: TaskManagerProps) {
  const defaultPriority: TaskPriority = plannerSettings?.defaultPriority ?? 'medium';
  const dateFormat = plannerSettings?.dateFormat ?? 'dd/MM/yyyy';
  const compactTaskCards = plannerSettings?.compactTaskCards ?? false;

  const [statusFilter, setStatusFilter] = useState<'all' | TaskStatus>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [search, setSearch] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<TaskPriority>(defaultPriority);
  const [status, setStatus] = useState<TaskStatus>('pending');

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmAction, setConfirmAction] = useState<
    | {type: 'delete'; ids: string[]}
    | {type: 'status'; ids: string[]; status: TaskStatus}
    | null
  >(null);

  const openCreateForm = () => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setDueDate('');
    setPriority(defaultPriority);
    setStatus('pending');
    setShowForm(true);
  };

  const openEditForm = (task: TaskItem) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description);
    setDueDate(task.dueDate);
    setPriority(task.priority);
    setStatus(task.status);
    setShowForm(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    if (editingTask) {
      onUpdateTask({
        ...editingTask,
        title: title.trim(),
        description: description.trim(),
        dueDate,
        priority,
        status,
        updatedAt: new Date().toISOString(),
      });
    } else {
      onCreateTask({
        title: title.trim(),
        description: description.trim(),
        dueDate,
        priority,
        status,
      });
    }
    setShowForm(false);
    setEditingTask(null);
  };

  const planTitleMap = useMemo(() => {
    const map: Record<string, string> = {};
    plans.forEach((p) => {
      map[p.id] = p.title;
    });
    return map;
  }, [plans]);

  const stats = useMemo(() => {
    const total = tasks.length;
    const pending = tasks.filter((t) => t.status === 'pending').length;
    const inProgress = tasks.filter((t) => t.status === 'in_progress').length;
    const completed = tasks.filter((t) => t.status === 'completed').length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {total, pending, inProgress, completed, percent};
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (q) {
        const hit =
          t.title.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [tasks, statusFilter, priorityFilter, search]);

  const toggleSelect = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const executeConfirmedAction = () => {
    if (!confirmAction) return;
    if (confirmAction.type === 'delete') {
      onDeleteTasks(confirmAction.ids);
      setSelectedIds((prev) => prev.filter((id) => !confirmAction.ids.includes(id)));
    } else {
      onBulkUpdateStatus(confirmAction.ids, confirmAction.status);
      setSelectedIds([]);
    }
    setConfirmAction(null);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-20">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Mở menu"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-900/12 bg-white/75 text-stone-900 backdrop-blur-md lg:hidden dark:border-amber-200/15 dark:bg-[#161410]/75 dark:text-[#F6F2E9]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-stone-950 dark:text-[#F6F2E9]">
              Task Manager
            </h2>
            <p className="text-[13.5px] text-stone-600 dark:text-[#A9A190]">
              Theo dõi tiến độ, mức ưu tiên và công việc được tạo trực tiếp bởi Klishko Assistant cho Ngài.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onOpenAiAssistant(
                'Thưa Klishko, hãy phân tích tiến độ các công việc hiện tại của tôi, đề xuất thứ tự ưu tiên và cách hoàn thành hiệu quả nhất.',
              )
            }
            className="inline-flex items-center gap-2 rounded-xl border border-amber-700/25 bg-white/80 px-3.5 py-2.5 text-[13px] font-semibold text-amber-900 backdrop-blur-md transition-colors hover:bg-white cursor-pointer dark:border-amber-300/25 dark:bg-[#1B1812]/80 dark:text-amber-300 dark:hover:bg-[#242018]"
          >
            <Bot className="h-4 w-4 text-amber-700 dark:text-amber-300" />
            <span className="hidden sm:inline">Nhờ Klishko lập kế hoạch</span>
          </button>

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-2 rounded-xl bg-stone-950 px-4 py-2.5 text-[13px] font-semibold text-[#FAF8F3] shadow-sm transition-colors hover:bg-stone-800 cursor-pointer dark:bg-gradient-to-r dark:from-amber-400 dark:to-yellow-500 dark:text-stone-950"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm công việc</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Đổi giao diện Sáng/Tối"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-900/12 bg-white/75 text-stone-800 backdrop-blur-md lg:hidden dark:border-amber-200/15 dark:bg-[#161410]/75 dark:text-amber-300"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Progress & Metrics Strip */}
      <section className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md shadow-[0_6px_24px_rgba(18,14,8,0.05)] dark:border-amber-200/15 dark:bg-[#161410]/75">
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div>
            <div className="text-[12px] text-stone-500 dark:text-[#9A9281]">Tổng công việc</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-stone-950 dark:text-[#F6F2E9]">
              {stats.total}
            </div>
          </div>
          <div>
            <div className="text-[12px] text-stone-500 dark:text-[#9A9281]">Pending</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-stone-700 dark:text-[#C5BEB0]">
              {stats.pending}
            </div>
          </div>
          <div>
            <div className="text-[12px] text-stone-500 dark:text-[#9A9281]">In Progress</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-300">
              {stats.inProgress}
            </div>
          </div>
          <div>
            <div className="text-[12px] text-stone-500 dark:text-[#9A9281]">Completed</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-800 dark:text-yellow-300">
              {stats.completed} ({stats.percent}%)
            </div>
          </div>
        </div>
        <div className="mt-4 h-2 w-full overflow-hidden rounded-full bg-stone-900/10 dark:bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-600 via-amber-500 to-yellow-400 transition-all duration-300"
            style={{width: `${stats.percent}%`}}
          />
        </div>
      </section>

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-[220px] flex-1 items-center rounded-2xl border border-stone-900/12 bg-white/75 px-4 py-2.5 backdrop-blur-md focus-within:border-amber-600/50 focus-within:ring-2 focus-within:ring-amber-600/15 dark:border-amber-200/15 dark:bg-[#161410]/75">
          <Search className="mr-2.5 h-4 w-4 text-amber-700 dark:text-amber-300/80" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm công việc theo tên hoặc mô tả..."
            className="w-full bg-transparent text-[13.5px] text-stone-900 placeholder:text-stone-400 focus:outline-none dark:text-[#F6F2E9]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'pending', 'in_progress', 'completed'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-xl px-3 py-1.5 text-[12.5px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-stone-950 text-[#FAF8F3] dark:bg-amber-400/20 dark:text-amber-200 dark:border dark:border-amber-300/30'
                  : 'bg-white/65 text-stone-700 hover:bg-white dark:bg-[#161410]/65 dark:text-[#C5BEB0] dark:hover:bg-[#211D16]'
              }`}
            >
              {st === 'all' ? 'Tất cả' : STATUS_LABELS[st]}
            </button>
          ))}

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value as 'all' | TaskPriority)}
            aria-label="Lọc theo mức độ ưu tiên"
            className="rounded-xl border border-stone-900/12 bg-white/75 px-3 py-1.5 text-[12.5px] font-medium text-stone-800 focus:outline-none dark:border-amber-200/15 dark:bg-[#161410]/80 dark:text-[#F6F2E9]"
          >
            <option value="all">Mọi ưu tiên</option>
            <option value="urgent">Khẩn cấp</option>
            <option value="high">Cao</option>
            <option value="medium">Trung bình</option>
            <option value="low">Thấp</option>
          </select>
        </div>
      </div>

      {/* Bulk Action Bar (requires confirmation) */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-700/25 bg-white/85 px-4 py-3 backdrop-blur-md dark:border-amber-400/30 dark:bg-[#161410]/85">
          <span className="text-[13px] font-semibold text-stone-900 dark:text-amber-200">
            Đã chọn {selectedIds.length} công việc
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setConfirmAction({type: 'status', ids: selectedIds, status: 'in_progress'})
              }
              className="rounded-xl border border-stone-900/12 bg-white px-3 py-1.5 text-[12px] font-medium text-stone-800 hover:bg-stone-100 cursor-pointer dark:border-amber-200/15 dark:bg-[#211D16] dark:text-[#F6F2E9]"
            >
              Chuyển In Progress
            </button>
            <button
              type="button"
              onClick={() =>
                setConfirmAction({type: 'status', ids: selectedIds, status: 'completed'})
              }
              className="rounded-xl border border-amber-600/30 bg-amber-500/12 px-3 py-1.5 text-[12px] font-medium text-amber-900 hover:bg-amber-500/20 cursor-pointer dark:text-amber-200"
            >
              Đánh dấu Completed
            </button>
            <button
              type="button"
              onClick={() => setConfirmAction({type: 'delete', ids: selectedIds})}
              className="rounded-xl border border-rose-600/25 bg-rose-500/10 px-3 py-1.5 text-[12px] font-medium text-rose-700 hover:bg-rose-500/20 cursor-pointer dark:text-rose-300"
            >
              Xóa hàng loạt
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="rounded-xl px-2.5 py-1.5 text-[12px] text-stone-500 hover:text-stone-900 dark:text-[#A9A190] cursor-pointer"
            >
              Bỏ chọn
            </button>
          </div>
        </div>
      )}

      {/* Confirmation Gate for Bulk Edit / Delete */}
      {confirmAction && (
        <div
          role="alertdialog"
          aria-modal="true"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-50/90 p-4 backdrop-blur-md dark:border-amber-400/35 dark:bg-amber-950/40"
        >
          <div className="flex items-start gap-2.5 text-[13.5px] text-amber-950 dark:text-amber-100">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
            <span>
              {confirmAction.type === 'delete'
                ? `Xác nhận xóa vĩnh viễn ${confirmAction.ids.length} công việc đã chọn?`
                : `Xác nhận chuyển trạng thái ${confirmAction.ids.length} công việc sang "${STATUS_LABELS[confirmAction.status]}"?`}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={executeConfirmedAction}
              className="rounded-xl bg-stone-950 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#FAF8F3] hover:bg-stone-800 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
            >
              Xác nhận
            </button>
            <button
              type="button"
              onClick={() => setConfirmAction(null)}
              className="rounded-xl border border-stone-900/15 px-3.5 py-1.5 text-[12.5px] font-medium text-stone-700 hover:bg-white/60 cursor-pointer dark:border-white/15 dark:text-[#EAE4D7]"
            >
              Hủy
            </button>
          </div>
        </div>
      )}

      {/* Task Form Modal */}
      {showForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
          onClick={() => setShowForm(false)}
        >
          <form
            onSubmit={handleSubmitForm}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg space-y-4 rounded-3xl border border-stone-900/15 bg-white/95 p-6 shadow-2xl backdrop-blur-xl dark:border-amber-200/20 dark:bg-[#161410]/95"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#F6F2E9]">
                {editingTask ? 'Cập nhật công việc' : 'Tạo công việc mới'}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Đóng biểu mẫu"
                className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-stone-700 dark:text-[#D5CEBF]">
                Tên công việc
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ví dụ: Tổng hợp báo cáo tuần..."
                className="mt-1 w-full rounded-xl border border-stone-900/15 bg-white px-3.5 py-2.5 text-[14px] text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-600/35 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
              />
            </div>

            <div>
              <label className="block text-[12.5px] font-semibold text-stone-700 dark:text-[#D5CEBF]">
                Mô tả
              </label>
              <textarea
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Chi tiết các bước cần thực hiện..."
                className="mt-1 w-full rounded-xl border border-stone-900/15 bg-white px-3.5 py-2.5 text-[13.5px] text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-600/35 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[12px] font-semibold text-stone-700 dark:text-[#D5CEBF]">
                  Ngày hết hạn
                </label>
                <input
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-[13px] text-stone-900 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
                />
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-stone-700 dark:text-[#D5CEBF]">
                  Mức ưu tiên
                </label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as TaskPriority)}
                  className="mt-1 w-full rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-[13px] text-stone-900 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
                >
                  <option value="low">Thấp</option>
                  <option value="medium">Trung bình</option>
                  <option value="high">Cao</option>
                  <option value="urgent">Khẩn cấp</option>
                </select>
              </div>

              <div>
                <label className="block text-[12px] font-semibold text-stone-700 dark:text-[#D5CEBF]">
                  Trạng thái
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as TaskStatus)}
                  className="mt-1 w-full rounded-xl border border-stone-900/15 bg-white px-3 py-2 text-[13px] text-stone-900 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
                >
                  <option value="pending">Pending</option>
                  <option value="in_progress">In Progress</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="rounded-xl px-4 py-2 text-[13px] font-medium text-stone-600 hover:bg-stone-100 dark:text-[#C5BEB0] dark:hover:bg-white/10 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-950 px-5 py-2 text-[13px] font-semibold text-[#FAF8F3] hover:bg-stone-800 dark:bg-amber-400 dark:text-stone-950 cursor-pointer"
              >
                <Check className="h-4 w-4" />
                <span>{editingTask ? 'Lưu thay đổi' : 'Tạo công việc'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Task List */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-2xl border border-stone-900/12 bg-white/65 px-6 py-12 text-center backdrop-blur-md dark:border-amber-200/15 dark:bg-[#161410]/65">
          <p className="font-serif text-xl font-semibold text-stone-950 dark:text-[#F6F2E9]">
            Chưa có công việc nào khớp bộ lọc
          </p>
          <p className="mt-1 text-[13.5px] text-stone-500 dark:text-[#9A9281]">
            Ngài có thể tự thêm công việc hoặc nhờ Klishko Assistant trích xuất từ ghi chú.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => {
            const isSelected = selectedIds.includes(task.id);
            const nextStatus: TaskStatus =
              task.status === 'pending'
                ? 'in_progress'
                : task.status === 'in_progress'
                  ? 'completed'
                  : 'pending';

            return (
              <div
                key={task.id}
                className={`group flex flex-col gap-3 rounded-2xl border border-stone-900/12 bg-white/70 ${
                  compactTaskCards ? 'p-3 sm:px-4 sm:py-3' : 'p-4 sm:p-5'
                } backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:bg-white/90 shadow-[0_6px_22px_rgba(18,14,8,0.04)] dark:border-amber-200/15 dark:bg-[#161410]/70 dark:hover:bg-[#1C1913]/85 sm:flex-row sm:items-center sm:justify-between`}
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => toggleSelect(task.id)}
                    aria-label={`Chọn ${task.title}`}
                    className="mt-1 h-4 w-4 rounded border-stone-300 accent-amber-600 cursor-pointer"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateTask({
                        ...task,
                        status: nextStatus,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    title={`Chuyển sang ${STATUS_LABELS[nextStatus]}`}
                    className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                      task.status === 'completed'
                        ? 'border-amber-600 bg-amber-500 text-stone-950'
                        : task.status === 'in_progress'
                          ? 'border-amber-700 text-amber-700 dark:border-amber-300 dark:text-amber-300'
                          : 'border-stone-300 text-stone-400 dark:border-stone-600'
                    }`}
                  >
                    {task.status === 'completed' ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" />
                    )}
                  </button>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-[12px] text-stone-500 dark:text-[#9A9281]">
                      <span
                        className={`font-semibold ${
                          task.priority === 'urgent'
                            ? 'text-rose-700 dark:text-rose-400'
                            : task.priority === 'high'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-stone-700 dark:text-amber-200/80'
                        }`}
                      >
                        Ưu tiên {PRIORITY_LABELS[task.priority]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{STATUS_LABELS[task.status]}</span>
                      {task.dueDate && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-mono text-[11.5px] tabular-nums">
                            <Calendar className="h-3 w-3 text-amber-700 dark:text-amber-300" />
                            {formatDateWithPreference(task.dueDate, dateFormat)}
                          </span>
                        </>
                      )}
                      {task.planId && planTitleMap[task.planId] && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium text-amber-800 dark:text-amber-300">
                            Kế hoạch: {planTitleMap[task.planId]}
                          </span>
                        </>
                      )}
                    </div>

                    <h3
                      className={`mt-1 font-serif text-[19px] font-semibold leading-snug ${
                        task.status === 'completed'
                          ? 'line-through text-stone-400 dark:text-stone-500'
                          : 'text-stone-950 dark:text-[#F6F2E9]'
                      }`}
                    >
                      {task.title}
                    </h3>
                    {task.description && (
                      <p className="mt-1 text-[13.5px] text-stone-600 dark:text-[#C5BEB0]">
                        {task.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                  <select
                    value={task.status}
                    onChange={(e) =>
                      onUpdateTask({
                        ...task,
                        status: e.target.value as TaskStatus,
                        updatedAt: new Date().toISOString(),
                      })
                    }
                    aria-label={`Trạng thái của ${task.title}`}
                    className="rounded-xl border border-stone-900/12 bg-white/85 px-2.5 py-1.5 text-[12px] font-medium text-stone-800 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
                  >
                    <option value="pending">Pending</option>
                    <option value="in_progress">In Progress</option>
                    <option value="completed">Completed</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => openEditForm(task)}
                    aria-label="Sửa công việc"
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-900/5 hover:text-stone-900 dark:text-[#9A9281] dark:hover:bg-white/10 dark:hover:text-amber-200 cursor-pointer"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setConfirmAction({type: 'delete', ids: [task.id]})}
                    aria-label="Xóa công việc"
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-stone-500 hover:bg-rose-500/10 hover:text-rose-700 dark:text-[#9A9281] dark:hover:text-rose-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

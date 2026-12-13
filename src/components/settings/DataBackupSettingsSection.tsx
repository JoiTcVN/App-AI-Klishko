import {useRef, useState} from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  buildCsvContent,
  parseAndValidateBackupJson,
  triggerFileDownload,
} from '../../data/workspaceStorage';
import {
  AppSettings,
  BackupBundle,
  Note,
  PlanItem,
  TaskItem,
  VisionBoard,
} from '../../types/note';

interface DataBackupSettingsSectionProps {
  notes: Note[];
  tasks: TaskItem[];
  plans: PlanItem[];
  visionBoards: VisionBoard[];
  settings: AppSettings;
  onRestoreBackup: (bundle: BackupBundle, mode: 'merge' | 'replace') => void;
  onClearDataScope: (scope: 'trash' | 'tasks_planner') => void;
}

export function DataBackupSettingsSection({
  notes,
  tasks,
  plans,
  visionBoards,
  settings,
  onRestoreBackup,
  onClearDataScope,
}: DataBackupSettingsSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMessage, setStatusMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  const [pendingImport, setPendingImport] = useState<{
    bundle: BackupBundle;
    counts: {
      notes: number;
      tasks: number;
      plans: number;
      visionBoards: number;
      hasSettings: boolean;
    };
  } | null>(null);
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [confirmClearScope, setConfirmClearScope] = useState<
    'trash' | 'tasks_planner' | null
  >(null);

  const dateTag = new Date().toISOString().slice(0, 10);

  const exportNotes = (format: 'json' | 'csv') => {
    if (format === 'json') {
      triggerFileDownload(
        `personal-notes-${dateTag}.json`,
        JSON.stringify({exportedAt: new Date().toISOString(), notes}, null, 2),
        'application/json;charset=utf-8',
      );
    } else {
      const csv = buildCsvContent(
        ['ID', 'Tiêu đề', 'Nội dung', 'Thư mục', 'Thẻ', 'Đã ghim', 'Lưu trữ', 'Thùng rác', 'Cập nhật'],
        notes.map((n) => [
          n.id,
          n.title,
          n.content,
          n.folder,
          n.tags.join('; '),
          n.pinned ? 'Có' : 'Không',
          n.archived ? 'Có' : 'Không',
          n.trashed ? 'Có' : 'Không',
          n.updatedAt,
        ]),
      );
      triggerFileDownload(
        `personal-notes-${dateTag}.csv`,
        csv,
        'text/csv;charset=utf-8',
      );
    }
    setStatusMessage({
      ok: true,
      text: `Đã xuất ${notes.length} ghi chú ra định dạng ${format.toUpperCase()}.`,
    });
  };

  const exportTasks = (format: 'json' | 'csv') => {
    if (format === 'json') {
      triggerFileDownload(
        `personal-tasks-${dateTag}.json`,
        JSON.stringify({exportedAt: new Date().toISOString(), tasks}, null, 2),
        'application/json;charset=utf-8',
      );
    } else {
      const csv = buildCsvContent(
        ['ID', 'Tên công việc', 'Mô tả', 'Hạn hoàn thành', 'Ưu tiên', 'Trạng thái', 'Plan ID', 'Cập nhật'],
        tasks.map((t) => [
          t.id,
          t.title,
          t.description,
          t.dueDate,
          t.priority,
          t.status,
          t.planId ?? '',
          t.updatedAt,
        ]),
      );
      triggerFileDownload(
        `personal-tasks-${dateTag}.csv`,
        csv,
        'text/csv;charset=utf-8',
      );
    }
    setStatusMessage({
      ok: true,
      text: `Đã xuất ${tasks.length} công việc ra định dạng ${format.toUpperCase()}.`,
    });
  };

  const exportPlanner = (format: 'json' | 'csv') => {
    if (format === 'json') {
      triggerFileDownload(
        `personal-planner-${dateTag}.json`,
        JSON.stringify(
          {exportedAt: new Date().toISOString(), plans, visionBoards},
          null,
          2,
        ),
        'application/json;charset=utf-8',
      );
    } else {
      const csv = buildCsvContent(
        ['ID', 'Tên kế hoạch', 'Mô tả', 'Bắt đầu', 'Kết thúc', 'Ưu tiên', 'Trạng thái', 'Cập nhật'],
        plans.map((p) => [
          p.id,
          p.title,
          p.description,
          p.startDate,
          p.endDate,
          p.priority,
          p.status,
          p.updatedAt,
        ]),
      );
      triggerFileDownload(
        `personal-planner-${dateTag}.csv`,
        csv,
        'text/csv;charset=utf-8',
      );
    }
    setStatusMessage({
      ok: true,
      text: `Đã xuất ${plans.length} kế hoạch Planner ra định dạng ${format.toUpperCase()}.`,
    });
  };

  const exportFullBackup = () => {
    const safeSettings: Partial<AppSettings> = {
      ...settings,
      privacy: {
        ...settings.privacy,
        // Never include security hashes or API credentials in exported backups
        appLockEnabled: false,
        appLockHash: null,
        appLockSalt: null,
      },
    };
    const bundle: BackupBundle = {
      app: 'Personal Notes',
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      notes,
      tasks,
      plans,
      visionBoards,
      settings: safeSettings,
    };
    triggerFileDownload(
      `personal-notes-full-backup-${dateTag}.json`,
      JSON.stringify(bundle, null, 2),
      'application/json;charset=utf-8',
    );
    setStatusMessage({
      ok: true,
      text: 'Đã tải xuống bản sao lưu JSON đầy đủ (Ghi chú, Công việc, Planner, Vision Board & Settings).',
    });
  };

  const handleSelectBackupFile = async (file: File) => {
    setStatusMessage(null);
    if (!file.name.toLowerCase().endsWith('.json')) {
      setStatusMessage({
        ok: false,
        text: 'Vui lòng chọn tệp sao lưu định dạng .json hợp lệ.',
      });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setStatusMessage({
        ok: false,
        text: 'Tệp sao lưu vượt quá giới hạn tối đa 10 MB.',
      });
      return;
    }
    const text = await file.text();
    const parsed = parseAndValidateBackupJson(text);
    if (!parsed.ok) {
      setStatusMessage({ok: false, text: parsed.error});
      return;
    }
    setPendingImport({bundle: parsed.bundle, counts: parsed.counts});
  };

  const trashedCount = notes.filter((n) => n.trashed).length;

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
          Dữ liệu &amp; Sao lưu
        </h3>
        <p className="mt-1 text-[13.5px] text-stone-600 dark:text-stone-400">
          Xuất dữ liệu sang JSON/CSV, nhập lại từ bản sao lưu và quản lý dọn dẹp dữ liệu an toàn cho Ngài.
        </p>
      </div>

      {statusMessage && (
        <div
          className={`flex items-center gap-2 rounded-xl border p-3.5 text-[13px] ${
            statusMessage.ok
              ? 'border-amber-600/30 bg-amber-500/12 text-amber-950 dark:text-amber-200'
              : 'border-rose-600/25 bg-rose-500/10 text-rose-900 dark:text-rose-200'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Export Grid */}
      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-4 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[14px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
            <Database className="h-4 w-4 text-amber-700 dark:text-amber-300" />
            <span>Xuất dữ liệu (JSON &amp; CSV)</span>
          </div>

          <button
            type="button"
            onClick={exportFullBackup}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-950 px-4 py-2 text-[12.5px] font-semibold text-[#FAF8F3] hover:bg-stone-800 cursor-pointer whitespace-nowrap dark:bg-gradient-to-r dark:from-amber-400 dark:to-yellow-500 dark:text-stone-950"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Sao lưu toàn bộ (JSON)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-xl border border-stone-900/10 bg-white/80 p-4 space-y-3 dark:border-amber-200/15 dark:bg-[#201C16]">
            <div>
              <div className="text-[13.5px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
                Ghi chú ({notes.length})
              </div>
              <div className="text-[12px] text-stone-500 dark:text-stone-400">
                Bao gồm nội dung, thẻ và thư mục.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => exportNotes('json')}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-stone-900/15 px-2.5 py-1.5 text-[12px] font-medium hover:bg-white cursor-pointer dark:border-amber-200/20 dark:hover:bg-[#2a241b]"
              >
                <Download className="h-3 w-3" /> JSON
              </button>
              <button
                type="button"
                onClick={() => exportNotes('csv')}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-stone-900/15 px-2.5 py-1.5 text-[12px] font-medium hover:bg-white cursor-pointer dark:border-amber-200/20 dark:hover:bg-[#2a241b]"
              >
                <FileSpreadsheet className="h-3 w-3" /> CSV
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-stone-900/10 bg-white/80 p-4 space-y-3 dark:border-amber-200/15 dark:bg-[#201C16]">
            <div>
              <div className="text-[13.5px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
                Công việc ({tasks.length})
              </div>
              <div className="text-[12px] text-stone-500 dark:text-stone-400">
                Tên, hạn, ưu tiên và trạng thái.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => exportTasks('json')}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-stone-900/15 px-2.5 py-1.5 text-[12px] font-medium hover:bg-white cursor-pointer dark:border-amber-200/20 dark:hover:bg-[#2a241b]"
              >
                <Download className="h-3 w-3" /> JSON
              </button>
              <button
                type="button"
                onClick={() => exportTasks('csv')}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-stone-900/15 px-2.5 py-1.5 text-[12px] font-medium hover:bg-white cursor-pointer dark:border-amber-200/20 dark:hover:bg-[#2a241b]"
              >
                <FileSpreadsheet className="h-3 w-3" /> CSV
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-stone-900/10 bg-white/80 p-4 space-y-3 dark:border-amber-200/15 dark:bg-[#201C16]">
            <div>
              <div className="text-[13.5px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
                Planner ({plans.length}) &amp; Boards ({visionBoards.length})
              </div>
              <div className="text-[12px] text-stone-500 dark:text-stone-400">
                Kế hoạch, lịch trình và Vision Board.
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => exportPlanner('json')}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-stone-900/15 px-2.5 py-1.5 text-[12px] font-medium hover:bg-white cursor-pointer dark:border-amber-200/20 dark:hover:bg-[#2a241b]"
              >
                <Download className="h-3 w-3" /> JSON
              </button>
              <button
                type="button"
                onClick={() => exportPlanner('csv')}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-stone-900/15 px-2.5 py-1.5 text-[12px] font-medium hover:bg-white cursor-pointer dark:border-amber-200/20 dark:hover:bg-[#2a241b]"
              >
                <FileSpreadsheet className="h-3 w-3" /> CSV
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Import & Restore */}
      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-4 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleSelectBackupFile(f);
            e.target.value = '';
          }}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-[14px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
              Nhập &amp; Khôi phục dữ liệu từ bản sao lưu JSON
            </div>
            <p className="text-[12.5px] text-stone-500 dark:text-stone-400">
              Hệ thống kiểm tra cấu trúc tệp và không tự xóa dữ liệu hiện tại khi cập nhật ứng dụng.
            </p>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-900/15 bg-white/85 px-3.5 py-2 text-[12.5px] font-semibold text-stone-800 hover:bg-white cursor-pointer whitespace-nowrap dark:border-amber-200/20 dark:bg-[#201C16] dark:text-amber-200"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Chọn tệp sao lưu (.json)</span>
          </button>
        </div>

        {pendingImport && (
          <div
            role="alertdialog"
            className="space-y-3 rounded-xl border border-amber-500/35 bg-amber-500/12 p-4 text-[13px] text-stone-950 dark:text-[#F6F2E9]"
          >
            <div className="font-semibold">
              Tìm thấy bản sao lưu hợp lệ: {pendingImport.counts.notes} ghi chú ·{' '}
              {pendingImport.counts.tasks} công việc · {pendingImport.counts.plans} kế hoạch ·{' '}
              {pendingImport.counts.visionBoards} Vision Board
              {pendingImport.counts.hasSettings ? ' · Cài đặt' : ''}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="backup-import-mode"
                  checked={importMode === 'merge'}
                  onChange={() => setImportMode('merge')}
                  className="accent-amber-600 dark:accent-amber-400"
                />
                <span>Gộp thêm (giữ dữ liệu hiện có, không trùng ID)</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="backup-import-mode"
                  checked={importMode === 'replace'}
                  onChange={() => setImportMode('replace')}
                  className="accent-amber-600 dark:accent-amber-400"
                />
                <span className="text-rose-700 dark:text-rose-300 font-medium">
                  Thay thế toàn bộ các mục có trong tệp
                </span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onRestoreBackup(pendingImport.bundle, importMode);
                  setPendingImport(null);
                  setStatusMessage({
                    ok: true,
                    text:
                      importMode === 'merge'
                        ? 'Đã gộp dữ liệu từ bản sao lưu thành công.'
                        : 'Đã khôi phục dữ liệu từ bản sao lưu thành công.',
                  });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-stone-950 px-3.5 py-2 text-[12.5px] font-semibold text-[#FAF8F3] hover:bg-stone-800 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Xác nhận khôi phục</span>
              </button>
              <button
                type="button"
                onClick={() => setPendingImport(null)}
                className="rounded-xl border border-stone-900/15 px-3.5 py-2 text-[12.5px] font-medium cursor-pointer dark:border-amber-200/20"
              >
                Hủy
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Confirmed Cleanup Actions */}
      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-3 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="text-[14px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
          Dọn dẹp dữ liệu có xác nhận
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={trashedCount === 0}
            onClick={() => setConfirmClearScope('trash')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-[12.5px] font-medium text-rose-700 hover:bg-rose-500/20 disabled:opacity-45 cursor-pointer dark:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Dọn Thùng rác ghi chú ({trashedCount})</span>
          </button>

          <button
            type="button"
            disabled={tasks.length === 0 && plans.length === 0}
            onClick={() => setConfirmClearScope('tasks_planner')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3.5 py-2 text-[12.5px] font-medium text-rose-700 hover:bg-rose-500/20 disabled:opacity-45 cursor-pointer dark:text-rose-300"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Xóa toàn bộ Công việc &amp; Planner</span>
          </button>
        </div>

        {confirmClearScope && (
          <div
            role="alertdialog"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-50/90 p-3.5 text-[13px] text-amber-950 dark:bg-amber-950/40 dark:text-amber-100"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
              <span>
                {confirmClearScope === 'trash'
                  ? `Xác nhận xóa vĩnh viễn ${trashedCount} ghi chú trong Thùng rác?`
                  : 'Xác nhận xóa toàn bộ Công việc và Kế hoạch Planner (Ghi chú của Ngài vẫn được giữ nguyên)?'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearDataScope(confirmClearScope);
                  setConfirmClearScope(null);
                  setStatusMessage({
                    ok: true,
                    text: 'Đã xóa phạm vi dữ liệu đã chọn.',
                  });
                }}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                Xác nhận xóa
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearScope(null)}
                className="rounded-lg border border-stone-900/15 px-3 py-1.5 text-[12px] font-medium cursor-pointer dark:border-amber-200/20"
              >
                Hủy
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

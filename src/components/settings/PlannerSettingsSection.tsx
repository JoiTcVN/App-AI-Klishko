import {CalendarRange} from 'lucide-react';
import {
  DateFormatOption,
  PlannerSettings,
  PlannerTimeframe,
  TaskPriority,
} from '../../types/note';

interface PlannerSettingsSectionProps {
  planner: PlannerSettings;
  onChange: (next: PlannerSettings) => void;
}

export function PlannerSettingsSection({
  planner,
  onChange,
}: PlannerSettingsSectionProps) {
  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
          Cài đặt Visual Planner &amp; Lịch biểu
        </h3>
        <p className="mt-1 text-[13.5px] text-stone-600 dark:text-stone-400">
          Thiết lập khung lịch mặc định, ngày đầu tuần, định dạng ngày tháng, mức ưu tiên, nhắc hạn và cách hiển thị ảnh bìa.
        </p>
      </div>

      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-5 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
          <CalendarRange className="h-4 w-4 text-amber-700 dark:text-amber-300" />
          <span>Lịch biểu &amp; Định dạng mặc định</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="planner-default-view"
              className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
            >
              Chế độ xem lịch mặc định
            </label>
            <select
              id="planner-default-view"
              value={planner.defaultView}
              onChange={(e) =>
                onChange({
                  ...planner,
                  defaultView: e.target.value as PlannerTimeframe,
                })
              }
              className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2.5 text-[13.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            >
              <option value="day">Theo Ngày</option>
              <option value="week">Theo Tuần</option>
              <option value="month">Theo Tháng</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="planner-week-start"
              className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
            >
              Ngày bắt đầu tuần
            </label>
            <select
              id="planner-week-start"
              value={planner.weekStartsOn}
              onChange={(e) =>
                onChange({
                  ...planner,
                  weekStartsOn: e.target.value as PlannerSettings['weekStartsOn'],
                })
              }
              className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2.5 text-[13.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            >
              <option value="monday">Thứ Hai (Monday)</option>
              <option value="sunday">Chủ Nhật (Sunday)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="planner-date-format"
              className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
            >
              Định dạng hiển thị ngày tháng
            </label>
            <select
              id="planner-date-format"
              value={planner.dateFormat}
              onChange={(e) =>
                onChange({
                  ...planner,
                  dateFormat: e.target.value as DateFormatOption,
                })
              }
              className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2.5 text-[13.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            >
              <option value="dd/MM/yyyy">DD/MM/YYYY (12/12/2026)</option>
              <option value="yyyy-MM-dd">YYYY-MM-DD (2026-12-12)</option>
              <option value="MM/dd/yyyy">MM/DD/YYYY (12/12/2026)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="planner-default-priority"
              className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
            >
              Mức độ ưu tiên mặc định khi tạo mới
            </label>
            <select
              id="planner-default-priority"
              value={planner.defaultPriority}
              onChange={(e) =>
                onChange({
                  ...planner,
                  defaultPriority: e.target.value as TaskPriority,
                })
              }
              className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2.5 text-[13.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            >
              <option value="low">Thấp</option>
              <option value="medium">Trung bình</option>
              <option value="high">Cao</option>
              <option value="urgent">Khẩn cấp</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="planner-deadline-reminder"
              className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
            >
              Cửa sổ nhắc deadline sắp tới
            </label>
            <select
              id="planner-deadline-reminder"
              value={planner.deadlineReminderDays}
              onChange={(e) =>
                onChange({
                  ...planner,
                  deadlineReminderDays: Number(e.target.value) as 0 | 1 | 3 | 7,
                })
              }
              className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2.5 text-[13.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            >
              <option value={0}>Chỉ hôm nay</option>
              <option value={1}>Trước 1 ngày</option>
              <option value={3}>Trước 3 ngày</option>
              <option value={7}>Trước 7 ngày</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="planner-detail-view"
              className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
            >
              Tab mặc định khi mở kế hoạch
            </label>
            <select
              id="planner-detail-view"
              value={planner.defaultPlanDetailView}
              onChange={(e) =>
                onChange({
                  ...planner,
                  defaultPlanDetailView: e.target.value as 'kanban' | 'gallery',
                })
              }
              className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2.5 text-[13.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            >
              <option value="kanban">Kanban Board</option>
              <option value="gallery">Gallery Hình ảnh</option>
            </select>
          </div>
        </div>

        <div className="space-y-3 border-t border-stone-900/10 pt-4 dark:border-amber-200/15">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="text-[13px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
                Hiển thị ảnh bìa trên thẻ kế hoạch
              </div>
              <div className="text-[12px] text-stone-500 dark:text-stone-400">
                Ẩn hoặc hiện vùng ảnh minh họa ở danh sách Visual Planner.
              </div>
            </div>
            <input
              type="checkbox"
              checked={planner.showCoverImages}
              onChange={(e) =>
                onChange({...planner, showCoverImages: e.target.checked})
              }
              className="h-4 w-4 accent-amber-600 dark:accent-amber-400 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="text-[13px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
                Thẻ công việc gọn nhẹ trong Kanban &amp; Task Manager
              </div>
              <div className="text-[12px] text-stone-500 dark:text-stone-400">
                Giảm khoảng đệm dọc để hiển thị được nhiều đầu việc hơn cùng lúc.
              </div>
            </div>
            <input
              type="checkbox"
              checked={planner.compactTaskCards}
              onChange={(e) =>
                onChange({...planner, compactTaskCards: e.target.checked})
              }
              className="h-4 w-4 accent-amber-600 dark:accent-amber-400 cursor-pointer"
            />
          </label>
        </div>
      </div>
    </div>
  );
}

import {Bell, CheckCircle2, Clock, Cpu, TriangleAlert} from 'lucide-react';
import {NotificationSettings, TaskItem} from '../../types/note';

interface NotificationsSettingsSectionProps {
  notifications: NotificationSettings;
  deadlineReminderDays: number;
  tasks: TaskItem[];
  onChange: (next: NotificationSettings) => void;
}

export function NotificationsSettingsSection({
  notifications,
  deadlineReminderDays,
  tasks,
  onChange,
}: NotificationsSettingsSectionProps) {
  const todayIso = new Date().toISOString().slice(0, 10);
  const windowEndDate = new Date();
  windowEndDate.setDate(windowEndDate.getDate() + deadlineReminderDays);
  const windowEndIso = windowEndDate.toISOString().slice(0, 10);

  const overdueCount = tasks.filter(
    (t) => t.status !== 'completed' && Boolean(t.dueDate) && t.dueDate < todayIso,
  ).length;
  const upcomingCount = tasks.filter(
    (t) =>
      t.status !== 'completed' &&
      Boolean(t.dueDate) &&
      t.dueDate >= todayIso &&
      t.dueDate <= windowEndIso,
  ).length;

  const items: Array<{
    key: keyof NotificationSettings;
    title: string;
    desc: string;
    icon: typeof Clock;
    meta?: string;
  }> = [
    {
      key: 'upcomingTasks',
      title: 'Nhắc công việc sắp đến hạn',
      desc: `Hiển thị nhắc nhở cho các đầu việc có hạn trong vòng ${deadlineReminderDays} ngày tới.`,
      icon: Clock,
      meta: `${upcomingCount} việc sắp đến hạn`,
    },
    {
      key: 'overdueTasks',
      title: 'Thông báo công việc quá hạn',
      desc: 'Cảnh báo nổi bật khi có công việc chưa hoàn thành vượt qua ngày hết hạn.',
      icon: TriangleAlert,
      meta: `${overdueCount} việc quá hạn`,
    },
    {
      key: 'taskCompleted',
      title: 'Thông báo hoàn thành công việc',
      desc: 'Hiển thị thông báo phản hồi nhẹ khi bạn đánh dấu hoàn tất công việc.',
      icon: CheckCircle2,
    },
    {
      key: 'aiStatusAlerts',
      title: 'Thông báo trạng thái AI & Quota',
      desc: 'Báo ngay khi Gemini API gặp lỗi kết nối, quá tải 503 hoặc chạm giới hạn request ngày.',
      icon: Cpu,
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
          Thông báo &amp; Nhắc nhở
        </h3>
        <p className="mt-1 text-[13.5px] text-stone-600 dark:text-stone-400">
          Bật hoặc tắt từng loại thông báo công việc và cảnh báo trạng thái Gemini API cho Ngài.
        </p>
      </div>

      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-4 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
          <Bell className="h-4 w-4 text-amber-700 dark:text-amber-300" />
          <span>Tùy chọn từng loại thông báo</span>
        </div>

        <div className="divide-y divide-stone-900/10 dark:divide-amber-200/15">
          {items.map((item) => {
            const Icon = item.icon;
            return (
              <label
                key={item.key}
                className="flex items-start justify-between gap-4 py-3.5 first:pt-1 last:pb-1 cursor-pointer"
              >
                <div className="flex items-start gap-3">
                  <Icon className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
                  <div>
                    <div className="text-[13.5px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
                      {item.title}
                      {item.meta && (
                        <span className="ml-2 font-mono text-[11.5px] font-normal text-stone-500 dark:text-stone-400">
                          · {item.meta}
                        </span>
                      )}
                    </div>
                    <div className="mt-0.5 text-[12.5px] text-stone-500 dark:text-stone-400">
                      {item.desc}
                    </div>
                  </div>
                </div>

                <input
                  type="checkbox"
                  checked={notifications[item.key]}
                  onChange={(e) =>
                    onChange({...notifications, [item.key]: e.target.checked})
                  }
                  className="mt-0.5 h-5 w-5 shrink-0 accent-amber-600 dark:accent-amber-400 cursor-pointer"
                />
              </label>
            );
          })}
        </div>
      </div>
    </div>
  );
}

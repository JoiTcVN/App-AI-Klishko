import {useEffect, useState} from 'react';
import {BookOpen, CheckCircle2, Info, Loader2, Send} from 'lucide-react';
import {AppFeedbackEntry} from '../../types/note';

export function AboutSettingsSection() {
  const [category, setCategory] = useState<AppFeedbackEntry['category']>('feature');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedbackMsg, setFeedbackMsg] = useState<{ok: boolean; text: string} | null>(
    null,
  );
  const [entries, setEntries] = useState<AppFeedbackEntry[]>([]);
  const [openGuideIndex, setOpenGuideIndex] = useState<number | null>(0);

  useEffect(() => {
    fetch('/api/feedback')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && Array.isArray(data.entries)) {
          setEntries(data.entries);
        }
      })
      .catch(() => {
        // Ignore silently
      });
  }, []);

  const handleSubmitFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setFeedbackMsg(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/feedback', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({category, subject, message}),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackMsg({
          ok: false,
          text: data.error || 'Không thể gửi phản hồi.',
        });
      } else {
        setEntries((prev) => [data.entry, ...prev]);
        setSubject('');
        setMessage('');
        setFeedbackMsg({
          ok: true,
          text: 'Cảm ơn Ngài! Phản hồi đã được ghi nhận thành công.',
        });
      }
    } catch {
      setFeedbackMsg({
        ok: false,
        text: 'Lỗi kết nối khi gửi phản hồi.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const guides = [
    {
      title: '1. Ghi chú cá nhân & Sắp xếp thông minh',
      body: 'Tạo ghi chú mới từ Sidebar, gắn thẻ (#tag), ghim ghi chú quan trọng hoặc lọc theo thư mục. Dùng công cụ Gemini tích hợp trong trình soạn thảo để tóm tắt, trau chuốt hoặc chuyển thành kế hoạch cho Ngài.',
    },
    {
      title: '2. Klishko Assistant & Task Manager',
      body: 'Mở Klishko Assistant từ Sidebar hoặc góc màn hình để tóm tắt ghi chú, tìm kiếm tự nhiên, soạn báo cáo, tạo công việc vào Task Manager hoặc tạo nguyên kế hoạch trong Visual Planner.',
    },
    {
      title: '3. Visual Planner & Vision Board',
      body: 'Quản lý dự án trực quan với ảnh bìa lưu bền vững, bảng Kanban kéo thả (To Do / In Progress / Completed), đính kèm nhiều ảnh cho công việc, xem Gallery và sắp xếp mục tiêu trên Vision Board.',
    },
    {
      title: '4. Sao lưu & Bảo mật khóa API',
      body: 'Xuất ghi chú, công việc và Planner dưới dạng JSON/CSV bất kỳ lúc nào tại Settings > Data & Backup. Khóa GEMINI_API_KEY luôn nằm an toàn ở biến môi trường máy chủ.',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
          Giới thiệu &amp; Hỗ trợ
        </h3>
        <p className="mt-1 text-[13.5px] text-stone-600 dark:text-stone-400">
          Thông tin phiên bản, hướng dẫn sử dụng nhanh, gửi phản hồi và bản quyền.
        </p>
      </div>

      {/* App Identity Card */}
      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-3 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
            <Info className="h-5 w-5 text-amber-700 dark:text-amber-300" />
            <h4 className="font-serif text-xl font-bold text-stone-950 dark:text-[#FAF8F3]">
              Personal Notes
            </h4>
          </div>
          <span className="font-mono text-[12.5px] font-semibold text-amber-700 dark:text-amber-300">
            Phiên bản 2.4.0
          </span>
        </div>
        <p className="text-[13.5px] leading-relaxed text-stone-700 dark:text-stone-300">
          Không gian ghi chú cá nhân và quản lý năng suất tích hợp trợ lý Klishko Assistant, bảng kế hoạch trực quan Visual Planner, Vision Board, quản lý kết nối Gemini API và trình phát âm thanh tập trung.
        </p>
        <div className="border-t border-stone-900/10 pt-3 text-[12.5px] text-stone-500 dark:border-amber-200/15 dark:text-stone-400">
          Bản quyền © 2026 Personal Notes · Phát hành theo giấy phép Apache-2.0.
        </div>
      </div>

      {/* Quick User Guide */}
      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-3 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
          <BookOpen className="h-4 w-4 text-amber-700 dark:text-amber-300" />
          <span>Hướng dẫn sử dụng nhanh</span>
        </div>

        <div className="divide-y divide-stone-900/10 dark:divide-amber-200/15">
          {guides.map((g, idx) => (
            <div key={g.title} className="py-2.5">
              <button
                type="button"
                onClick={() =>
                  setOpenGuideIndex(openGuideIndex === idx ? null : idx)
                }
                className="flex w-full items-center justify-between text-left text-[13.5px] font-semibold text-stone-950 dark:text-[#F6F2E9] cursor-pointer"
              >
                <span>{g.title}</span>
                <span className="font-mono text-[12px] text-amber-700 dark:text-amber-300">
                  {openGuideIndex === idx ? '−' : '+'}
                </span>
              </button>
              {openGuideIndex === idx && (
                <p className="mt-1.5 text-[13px] leading-relaxed text-stone-600 dark:text-stone-300">
                  {g.body}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Real Feedback Form */}
      <form
        onSubmit={handleSubmitFeedback}
        className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-4 dark:border-amber-200/15 dark:bg-[#161410]/70"
      >
        <div className="text-[14px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
          Gửi phản hồi &amp; Góp ý cải tiến
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <select
            value={category}
            onChange={(e) =>
              setCategory(e.target.value as AppFeedbackEntry['category'])
            }
            aria-label="Loại phản hồi"
            className="rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2 text-[13px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
          >
            <option value="feature">Đề xuất tính năng</option>
            <option value="ui">Giao diện &amp; Trải nghiệm</option>
            <option value="bug">Báo lỗi</option>
            <option value="other">Ý kiến khác</option>
          </select>

          <input
            type="text"
            required
            minLength={3}
            maxLength={140}
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Tiêu đề ngắn gọn (tối thiểu 3 ký tự)..."
            className="sm:col-span-2 rounded-xl border border-stone-900/12 bg-white/90 px-3.5 py-2 text-[13px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
          />
        </div>

        <textarea
          required
          rows={3}
          minLength={10}
          maxLength={2000}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Mô tả chi tiết góp ý hoặc vấn đề Ngài gặp phải (tối thiểu 10 ký tự)..."
          className="w-full rounded-xl border border-stone-900/12 bg-white/90 px-3.5 py-2.5 text-[13px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-xl bg-stone-950 px-4 py-2 text-[13px] font-semibold text-[#FAF8F3] hover:bg-stone-800 disabled:opacity-50 cursor-pointer dark:bg-amber-400 dark:text-stone-950"
          >
            {submitting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Send className="h-3.5 w-3.5" />
            )}
            <span>Gửi phản hồi</span>
          </button>

          {feedbackMsg && (
            <span
              className={`inline-flex items-center gap-1.5 text-[12.5px] font-medium ${
                feedbackMsg.ok
                  ? 'text-amber-700 dark:text-amber-300'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              {feedbackMsg.ok && <CheckCircle2 className="h-3.5 w-3.5" />}
              <span>{feedbackMsg.text}</span>
            </span>
          )}
        </div>

        {entries.length > 0 && (
          <div className="border-t border-stone-900/10 pt-3 space-y-2 dark:border-amber-200/15">
            <div className="text-[12px] font-semibold text-stone-500 dark:text-stone-400">
              Phản hồi đã gửi gần đây ({entries.length})
            </div>
            {entries.slice(0, 3).map((entry) => (
              <div
                key={entry.id}
                className="rounded-xl border border-stone-900/10 bg-white/80 px-3.5 py-2 text-[12.5px] dark:border-amber-200/15 dark:bg-[#201C16]"
              >
                <div className="font-semibold text-stone-950 dark:text-[#FAF8F3]">
                  {entry.subject}
                </div>
                <div className="text-stone-600 dark:text-stone-300 line-clamp-2">
                  {entry.message}
                </div>
              </div>
            ))}
          </div>
        )}
      </form>
    </div>
  );
}

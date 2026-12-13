import {useState} from 'react';
import {AlertTriangle, Bot, MessageSquare, Trash2} from 'lucide-react';
import {ChatbotSettings, ChatConversation} from '../../types/note';

interface ChatbotSettingsSectionProps {
  chatbot: ChatbotSettings;
  privacyAllowsAiNotes: boolean;
  conversations: ChatConversation[];
  onChange: (next: ChatbotSettings) => void;
  onDeleteConversation: (id: string) => void;
  onClearAllConversations: () => void;
}

export function ChatbotSettingsSection({
  chatbot,
  privacyAllowsAiNotes,
  conversations,
  onChange,
  onDeleteConversation,
  onClearAllConversations,
}: ChatbotSettingsSectionProps) {
  const [confirmClearAll, setConfirmClearAll] = useState(false);

  return (
    <div className="space-y-6">
      <div>
        <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
          Cài đặt Klishko Assistant
        </h3>
        <p className="mt-1 text-[13.5px] text-stone-600 dark:text-stone-400">
          Tùy chỉnh ngôn ngữ, phong cách phản hồi, quyền đọc ghi chú của Klishko và quản lý lịch sử hội thoại cho Ngài.
        </p>
      </div>

      {/* General & Style Controls */}
      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-4 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div className="flex items-start gap-2.5">
            <Bot className="mt-0.5 h-4 w-4 text-amber-700 dark:text-amber-300" />
            <div>
              <div className="text-[13.5px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
                Bật Klishko Assistant
              </div>
              <div className="text-[12.5px] text-stone-500 dark:text-stone-400">
                Hiển thị nút mở nhanh và cho phép Ngài gửi yêu cầu tới Klishko Assistant.
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={chatbot.assistantEnabled}
            onChange={(e) =>
              onChange({...chatbot, assistantEnabled: e.target.checked})
            }
            className="h-5 w-5 accent-amber-600 dark:accent-amber-400 cursor-pointer"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 border-t border-stone-900/10 pt-4 sm:grid-cols-2 dark:border-amber-200/15">
          <div>
            <label
              htmlFor="chatbot-language-select"
              className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
            >
              Ngôn ngữ phản hồi của Klishko
            </label>
            <select
              id="chatbot-language-select"
              value={chatbot.language}
              onChange={(e) =>
                onChange({
                  ...chatbot,
                  language: e.target.value as ChatbotSettings['language'],
                })
              }
              className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2.5 text-[13.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            >
              <option value="vi">Tiếng Việt</option>
              <option value="en">English (Tiếng Anh)</option>
              <option value="bilingual">Song ngữ Việt - Anh</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="chatbot-style-select"
              className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
            >
              Phong cách trả lời
            </label>
            <select
              id="chatbot-style-select"
              value={chatbot.responseStyle}
              onChange={(e) =>
                onChange({
                  ...chatbot,
                  responseStyle: e.target.value as ChatbotSettings['responseStyle'],
                })
              }
              className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2.5 text-[13.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            >
              <option value="concise">Ngắn gọn, súc tích</option>
              <option value="balanced">Cân bằng, trân trọng</option>
              <option value="detailed">Chi tiết từng bước</option>
              <option value="executive">Chuyên nghiệp (Executive)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Note Access Scope */}
      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-3.5 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="text-[14px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
          Quyền truy cập ghi chú của Klishko Assistant
        </div>

        {!privacyAllowsAiNotes && (
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-[12.5px] text-amber-900 dark:text-amber-200">
            Mục <strong>Privacy &amp; Security</strong> đang tắt quyền chia sẻ ghi chú với Klishko. Khi tắt, Klishko sẽ chỉ hỗ trợ câu hỏi chung và công việc mà không đọc nội dung ghi chú của Ngài.
          </div>
        )}

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-[13px] font-medium text-stone-900 dark:text-[#F6F2E9]">
              Cho phép Klishko đọc &amp; phân tích ghi chú khả dụng
            </div>
            <div className="text-[12px] text-stone-500 dark:text-stone-400">
              Không bao giờ gửi ghi chú trong Thùng rác cho AI.
            </div>
          </div>
          <input
            type="checkbox"
            checked={chatbot.allowNoteAccess}
            onChange={(e) =>
              onChange({...chatbot, allowNoteAccess: e.target.checked})
            }
            className="h-4 w-4 accent-amber-600 dark:accent-amber-400 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-[13px] font-medium text-stone-900 dark:text-[#F6F2E9]">
              Loại trừ ghi chú đã Lưu trữ (Archive)
            </div>
            <div className="text-[12px] text-stone-500 dark:text-stone-400">
              Chỉ cung cấp các ghi chú đang hoạt động cho Klishko Assistant.
            </div>
          </div>
          <input
            type="checkbox"
            checked={chatbot.excludeArchivedNotes}
            onChange={(e) =>
              onChange({...chatbot, excludeArchivedNotes: e.target.checked})
            }
            className="h-4 w-4 accent-amber-600 dark:accent-amber-400 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer">
          <div>
            <div className="text-[13px] font-medium text-stone-900 dark:text-[#F6F2E9]">
              Loại trừ ghi chú gắn thẻ nhạy cảm (#private, #secret)
            </div>
            <div className="text-[12px] text-stone-500 dark:text-stone-400">
              Bảo vệ các ghi chú có thẻ riêng tư khỏi ngữ cảnh gửi đi.
            </div>
          </div>
          <input
            type="checkbox"
            checked={chatbot.excludeSensitiveTaggedNotes}
            onChange={(e) =>
              onChange({...chatbot, excludeSensitiveTaggedNotes: e.target.checked})
            }
            className="h-4 w-4 accent-amber-600 dark:accent-amber-400 cursor-pointer"
          />
        </label>
      </div>

      {/* Conversation History Manager */}
      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-4 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-amber-700 dark:text-amber-300" />
            <span className="text-[14px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
              Quản lý lịch sử hội thoại ({conversations.length})
            </span>
          </div>

          {conversations.length > 0 && !confirmClearAll && (
            <button
              type="button"
              onClick={() => setConfirmClearAll(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/10 px-3 py-1.5 text-[12.5px] font-medium text-rose-700 hover:bg-rose-500/20 cursor-pointer whitespace-nowrap dark:text-rose-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa toàn bộ lịch sử</span>
            </button>
          )}
        </div>

        {confirmClearAll && (
          <div
            role="alertdialog"
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-50/90 p-3.5 text-[13px] text-amber-950 dark:bg-amber-950/40 dark:text-amber-100"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-300" />
              <span>Xác nhận xóa vĩnh viễn toàn bộ {conversations.length} cuộc trò chuyện?</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearAllConversations();
                  setConfirmClearAll(false);
                }}
                className="rounded-lg bg-rose-600 px-3 py-1.5 text-[12px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
              >
                Xác nhận xóa
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearAll(false)}
                className="rounded-lg border border-stone-900/15 px-3 py-1.5 text-[12px] font-medium cursor-pointer dark:border-amber-200/20"
              >
                Hủy
              </button>
            </div>
          </div>
        )}

        {conversations.length === 0 ? (
          <p className="text-[13px] text-stone-500 dark:text-stone-400">
            Hiện chưa có cuộc trò chuyện nào được lưu.
          </p>
        ) : (
          <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {conversations.map((conv) => (
              <div
                key={conv.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-stone-900/10 bg-white/80 px-3.5 py-2.5 text-[13px] dark:border-amber-200/15 dark:bg-[#201C16]"
              >
                <div className="min-w-0">
                  <div className="font-medium text-stone-950 dark:text-[#FAF8F3] truncate">
                    {conv.title}
                  </div>
                  <div className="font-mono text-[11.5px] tabular-nums text-stone-500 dark:text-stone-400">
                    {conv.messages.length} tin nhắn
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteConversation(conv.id)}
                  aria-label={`Xóa hội thoại ${conv.title}`}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-stone-400 hover:bg-rose-500/10 hover:text-rose-600 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

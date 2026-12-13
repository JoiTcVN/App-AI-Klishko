import {useEffect, useRef, useState} from 'react';
import {Loader2, MessageSquare, Send, Sparkles, X} from 'lucide-react';
import {RAVEN_PERSONALITIES} from '../assets/witcherPieceManifest';
import {RavenChatMessage, RavenPersonalityId} from '../types/chess';

interface RavenChatPanelProps {
  messages: RavenChatMessage[];
  personality: RavenPersonalityId;
  autoCommentary: boolean;
  loading: boolean;
  error: string | null;
  onToggleAutoCommentary: () => void;
  onChangePersonality: (p: RavenPersonalityId) => void;
  onSendMessage: (msg: string, mode?: 'chat' | 'explain') => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const QUICK_PROMPTS = [
  {label: 'Giải thích thế cờ', msg: 'Hãy phân tích ngắn gọn thế cờ hiện tại và kế hoạch tiếp theo.', mode: 'explain' as const},
  {label: 'Nước vừa rồi?', msg: 'Nước đi vừa rồi có hợp lý không và cần lưu ý gì?', mode: 'explain' as const},
  {label: 'Cảnh báo nguy hiểm', msg: 'Có đe dọa chiến thuật nào trước mắt trên bàn cờ không?', mode: 'chat' as const},
];

export function RavenChatPanel({
  messages,
  personality,
  autoCommentary,
  loading,
  error,
  onToggleAutoCommentary,
  onChangePersonality,
  onSendMessage,
  mobileOpen = false,
  onCloseMobile,
}: RavenChatPanelProps) {
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const currentPers = RAVEN_PERSONALITIES.find((p) => p.id === personality) ?? RAVEN_PERSONALITIES[0];

  useEffect(() => {
    endRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [messages.length, loading]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    setInput('');
    onSendMessage(trimmed, 'chat');
  };

  const panelBody = (
    <div className="flex h-full flex-col rounded-xl border border-[#A58A56]/30 bg-[#171614] text-[#E6E0D2]">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#A58A56]/20 px-4 py-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 shrink-0 text-[#A58A56]" />
            <h3 className="font-['Cinzel',serif] text-sm font-bold tracking-wide text-[#E6E0D2] truncate">
              Raven Companion
            </h3>
          </div>
          <p className="mt-0.5 text-[11px] text-[#B8B8B8] truncate">
            {currentPers.label} · {currentPers.title}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleAutoCommentary}
            title="Tự động bình luận sau nước đi"
            className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              autoCommentary
                ? 'border-[#A58A56] bg-[#A58A56]/20 text-[#E6E0D2]'
                : 'border-[#666666]/40 bg-[#202020] text-[#B8B8B8] hover:text-[#E6E0D2]'
            }`}
          >
            Bình luận: {autoCommentary ? 'Bật' : 'Tắt'}
          </button>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Đóng Raven Chat"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#B8B8B8] hover:bg-white/10 lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Personality Selector */}
      <div className="flex items-center gap-1 border-b border-white/5 bg-[#121210] px-3 py-2 overflow-x-auto">
        {RAVEN_PERSONALITIES.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onChangePersonality(p.id)}
            className={`rounded-md px-2 py-1 text-[11px] font-medium whitespace-nowrap transition-colors cursor-pointer ${
              personality === p.id
                ? 'bg-[#A58A56] text-[#101010] font-semibold'
                : 'text-[#B8B8B8] hover:bg-white/5 hover:text-[#E6E0D2]'
            }`}
          >
            {p.title}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-3 overflow-y-auto px-3.5 py-3 min-h-[240px] max-h-[420px]">
        {messages.length === 0 ? (
          <div className="rounded-lg border border-white/5 bg-[#1E1D1A] p-3 text-xs leading-relaxed text-[#B8B8B8]">
            <p className="font-medium text-[#E6E0D2]">Hắc Quạ đang quan sát bàn cờ.</p>
            <p className="mt-1">
              Hỏi Raven bất kỳ điều gì về thế trận thực tế, nước đi vừa qua, hoặc bật chế độ bình luận tự động.
            </p>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-lg px-3 py-2.5 text-[13px] leading-relaxed ${
                msg.role === 'user'
                  ? 'ml-6 border border-[#A58A56]/30 bg-[#25221D] text-[#E6E0D2]'
                  : 'mr-3 border border-white/10 bg-[#1E1E1E] text-[#E6E0D2]'
              }`}
            >
              <div className="mb-1 flex items-center justify-between gap-2 text-[10.5px] text-[#A58A56]">
                <span className="font-semibold">
                  {msg.role === 'user'
                    ? 'Ngài'
                    : RAVEN_PERSONALITIES.find((p) => p.id === msg.personality)?.title ?? 'Raven'}
                  {msg.isCommentary ? ' · Bình luận' : ''}
                </span>
                {msg.modelUsed && <span className="font-mono text-[#666666]">{msg.modelUsed}</span>}
              </div>
              <p className="whitespace-pre-wrap">{msg.text}</p>
            </div>
          ))
        )}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-[#A58A56] px-1">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Raven đang quan sát thế cờ...</span>
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-[#8F1D1D]/60 bg-[#8F1D1D]/15 px-3 py-2 text-xs text-[#F2B8B5]">
            {error}
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5 border-t border-white/5 px-3 py-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q.label}
            type="button"
            disabled={loading}
            onClick={() => onSendMessage(q.msg, q.mode)}
            className="inline-flex items-center gap-1 rounded-md border border-[#A58A56]/25 bg-[#202020] px-2.5 py-1 text-[11px] text-[#E6E0D2] hover:border-[#A58A56]/60 hover:bg-[#2A2722] disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="h-3 w-3 text-[#A58A56]" />
            <span>{q.label}</span>
          </button>
        ))}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-white/10 p-3">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Hỏi Raven về ván cờ..."
          className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#101010] px-3 py-2 text-xs text-[#E6E0D2] placeholder-[#666666] focus:border-[#A58A56] focus:outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || loading}
          aria-label="Gửi cho Raven"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#A58A56] text-[#101010] transition-colors hover:bg-[#BFA26B] disabled:opacity-40 cursor-pointer"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );

  return (
    <>
      <div className="hidden lg:block h-full">{panelBody}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full w-full max-w-sm p-3">{panelBody}</div>
        </div>
      )}
    </>
  );
}

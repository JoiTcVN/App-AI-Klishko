import {useCallback, useEffect, useState} from 'react';
import {
  Activity,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Layers,
  Loader2,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {ApiManagerConfig, ApiManagerStatusResponse} from '../../types/note';

interface AiApiSettingsSectionProps {
  draftConfig: ApiManagerConfig | null;
  onDraftConfigChange: (next: ApiManagerConfig) => void;
  onServerStatusLoaded: (status: ApiManagerStatusResponse) => void;
  onOpenFullApiManager: () => void;
}

export function AiApiSettingsSection({
  draftConfig,
  onDraftConfigChange,
  onServerStatusLoaded,
  onOpenFullApiManager,
}: AiApiSettingsSectionProps) {
  const [status, setStatus] = useState<ApiManagerStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testBanner, setTestBanner] = useState<{
    ok: boolean;
    statusCode: number;
    message: string;
  } | null>(null);
  const [showKeyGuide, setShowKeyGuide] = useState(false);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/ai-manager/status');
      if (!res.ok) return;
      const data = (await res.json()) as ApiManagerStatusResponse;
      setStatus(data);
      onServerStatusLoaded(data);
      if (!draftConfig) {
        onDraftConfigChange({
          primaryModel: data.config.primaryModel,
          fallbackModel: data.config.fallbackModel,
          dailyWarningLimit: data.config.dailyWarningLimit,
          max503Retries: data.config.max503Retries ?? 2,
          fallbackOn503: data.config.fallbackOn503 ?? true,
          enforceDailyLimit: data.config.enforceDailyLimit ?? false,
        });
      }
    } finally {
      setLoading(false);
    }
  }, [draftConfig, onDraftConfigChange, onServerStatusLoaded]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const activeConfig: ApiManagerConfig = draftConfig ?? {
    primaryModel: status?.config.primaryModel ?? 'gemini-4-hydrogen',
    fallbackModel: status?.config.fallbackModel ?? 'gemini-3.5-flash-lite',
    dailyWarningLimit: status?.config.dailyWarningLimit ?? 100,
    max503Retries: status?.config.max503Retries ?? 2,
    fallbackOn503: status?.config.fallbackOn503 ?? true,
    enforceDailyLimit: status?.config.enforceDailyLimit ?? false,
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestBanner(null);
    try {
      const res = await fetch('/api/ai-manager/test', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({modelId: activeConfig.primaryModel}),
      });
      const data = await res.json();
      setTestBanner({
        ok: Boolean(data.ok),
        statusCode: data.statusCode ?? res.status,
        message: data.ok
          ? data.message
          : data.error || 'Kiểm tra kết nối thất bại.',
      });
      await loadStatus();
    } catch {
      setTestBanner({
        ok: false,
        statusCode: 500,
        message: 'Không thể kết nối tới endpoint kiểm tra máy chủ.',
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-serif text-2xl font-bold text-stone-950 dark:text-[#FAF8F3]">
            AI &amp; Gemini API
          </h3>
          <p className="mt-1 text-[13.5px] text-stone-600 dark:text-stone-400">
            Cấu hình model chính/dự phòng, kiểm tra kết nối, giới hạn request nội bộ và chính sách xử lý lỗi 429 / 503.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenFullApiManager}
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-900/15 bg-white/85 px-3.5 py-2 text-[12.5px] font-semibold text-stone-800 hover:bg-white cursor-pointer whitespace-nowrap dark:border-amber-200/20 dark:bg-[#201C16] dark:text-amber-200"
        >
          <span>Mở nhật ký chi tiết AI API Manager</span>
        </button>
      </div>

      {/* Server-side Secret & Connection Check */}
      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-4 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-amber-700 dark:text-amber-300" />
            <div>
              <div className="text-[14px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
                Khóa API phía máy chủ (Server-side Secrets)
              </div>
              <div className="text-[12.5px] text-stone-500 dark:text-stone-400">
                Biến môi trường: <code className="font-mono">{status?.secretEnvName ?? 'GEMINI_API_KEY'}</code> ·{' '}
                {status?.connected ? (
                  <span className="font-semibold text-amber-700 dark:text-amber-300">
                    Connected
                  </span>
                ) : (
                  <span className="font-semibold text-rose-700 dark:text-rose-400">
                    Disconnected
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-900/15 bg-white/85 px-3 py-2 text-[12.5px] font-medium text-stone-800 hover:bg-white whitespace-nowrap dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            >
              <span>Lấy API Key</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>

            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testing}
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-950 px-3.5 py-2 text-[12.5px] font-semibold text-[#FAF8F3] hover:bg-stone-800 disabled:opacity-50 cursor-pointer whitespace-nowrap dark:bg-amber-400 dark:text-stone-950 dark:hover:bg-amber-300"
            >
              {testing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Activity className="h-3.5 w-3.5" />
              )}
              <span>Test Connection</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-900/10 bg-white/80 px-4 py-2.5 text-[12.5px] dark:border-amber-200/15 dark:bg-black/40">
          <span className="font-mono text-stone-600 dark:text-stone-400">
            Masked Key: {status?.maskedKey ?? 'Chưa thiết lập'}
          </span>
          <button
            type="button"
            onClick={() => loadStatus()}
            disabled={loading}
            className="inline-flex items-center gap-1 text-[12px] font-medium text-amber-700 hover:underline dark:text-amber-300 cursor-pointer"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới trạng thái</span>
          </button>
        </div>

        <div className="flex items-start gap-2 text-[12.5px] text-stone-600 dark:text-stone-300">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
          <p>
            API Key luôn được quản lý trong <strong>Settings &gt; Secrets</strong> của máy chủ, không lưu trong{' '}
            <code className="font-mono">localStorage</code>, không hiển thị nguyên văn và không ghi vào nhật ký.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowKeyGuide((v) => !v)}
          className="text-[12.5px] font-semibold text-amber-700 hover:underline dark:text-amber-300 cursor-pointer"
        >
          {showKeyGuide
            ? 'Ẩn hướng dẫn cập nhật API Key an toàn'
            : 'Hướng dẫn cập nhật API Key an toàn qua Secrets'}
        </button>

        {showKeyGuide && (
          <ol className="space-y-1.5 rounded-xl border border-stone-900/10 bg-white/80 p-4 text-[12.5px] text-stone-700 list-decimal list-inside dark:border-amber-200/15 dark:bg-[#201C16] dark:text-stone-300">
            <li>Mở Google AI Studio để tạo hoặc quản lý khóa dự án của Ngài.</li>
            <li>Truy cập mục <strong>Settings &gt; Secrets</strong> trên thanh công cụ ứng dụng.</li>
            <li>Cập nhật biến <code className="font-mono">GEMINI_API_KEY</code> và nhấn <strong>Test Connection</strong> ở trên.</li>
          </ol>
        )}

        {testBanner && (
          <div
            className={`rounded-xl border p-3 text-[13px] ${
              testBanner.ok
                ? 'border-amber-600/30 bg-amber-500/12 text-amber-950 dark:text-amber-200'
                : 'border-rose-600/25 bg-rose-500/10 text-rose-900 dark:text-rose-200'
            }`}
          >
            <div className="flex items-center justify-between font-semibold">
              <span className="inline-flex items-center gap-1.5">
                {testBanner.ok ? (
                  <CheckCircle2 className="h-4 w-4" />
                ) : (
                  <XCircle className="h-4 w-4" />
                )}
                {testBanner.ok ? 'Kết nối hợp lệ' : 'Kết nối thất bại'}
              </span>
              <span className="font-mono text-[12px]">HTTP {testBanner.statusCode}</span>
            </div>
            <p className="mt-1">{testBanner.message}</p>
          </div>
        )}
      </div>

      {/* Model Selection, Internal Limit, and 429/503 Handling */}
      <div className="rounded-2xl border border-stone-900/12 bg-white/70 p-5 backdrop-blur-md space-y-4 dark:border-amber-200/15 dark:bg-[#161410]/70">
        <div className="flex items-center gap-2 text-[14px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
          <Layers className="h-4 w-4 text-amber-700 dark:text-amber-300" />
          <span>Model AI, Giới hạn nội bộ &amp; Xử lý lỗi 429 / 503</span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="settings-primary-model"
              className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
            >
              Model chính (Primary)
            </label>
            <select
              id="settings-primary-model"
              value={activeConfig.primaryModel}
              onChange={(e) =>
                onDraftConfigChange({...activeConfig, primaryModel: e.target.value})
              }
              className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2.5 text-[13.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            >
              {(status?.models ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.tier === 'paid' ? 'Paid' : 'Standard'})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="settings-fallback-model"
              className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
            >
              Model dự phòng (Fallback)
            </label>
            <select
              id="settings-fallback-model"
              value={activeConfig.fallbackModel}
              onChange={(e) =>
                onDraftConfigChange({...activeConfig, fallbackModel: e.target.value})
              }
              className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2.5 text-[13.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            >
              <option value="">Không sử dụng model dự phòng</option>
              {(status?.models ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="settings-daily-limit"
              className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
            >
              Giới hạn cảnh báo request / ngày
            </label>
            <input
              id="settings-daily-limit"
              type="number"
              min={5}
              max={100000}
              value={activeConfig.dailyWarningLimit}
              onChange={(e) =>
                onDraftConfigChange({
                  ...activeConfig,
                  dailyWarningLimit: Math.max(5, Number(e.target.value) || 5),
                })
              }
              className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2.5 font-mono text-[13.5px] tabular-nums text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            />
          </div>

          <div>
            <label
              htmlFor="settings-503-retries"
              className="block text-[12.5px] font-semibold text-stone-700 dark:text-stone-300"
            >
              Số lần thử lại khi gặp lỗi 503 (Tối đa 2)
            </label>
            <select
              id="settings-503-retries"
              value={activeConfig.max503Retries ?? 2}
              onChange={(e) =>
                onDraftConfigChange({
                  ...activeConfig,
                  max503Retries: Number(e.target.value) as 0 | 1 | 2,
                })
              }
              className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/90 px-3 py-2.5 text-[13.5px] text-stone-950 dark:border-amber-200/15 dark:bg-[#201C16] dark:text-[#F6F2E9]"
            >
              <option value={0}>0 lần (Báo lỗi ngay)</option>
              <option value={1}>1 lần (Thử lại có giới hạn)</option>
              <option value={2}>2 lần (Khuyến nghị cho 503)</option>
            </select>
          </div>
        </div>

        <div className="space-y-3 border-t border-stone-900/10 pt-4 dark:border-amber-200/15">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="text-[13px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
                Chặn request AI mới khi vượt giới hạn ngày nội bộ
              </div>
              <div className="text-[12px] text-stone-500 dark:text-stone-400">
                Trả về thông báo giới hạn nội bộ thay vì gửi tiếp request lên Gemini API.
              </div>
            </div>
            <input
              type="checkbox"
              checked={Boolean(activeConfig.enforceDailyLimit)}
              onChange={(e) =>
                onDraftConfigChange({
                  ...activeConfig,
                  enforceDailyLimit: e.target.checked,
                })
              }
              className="h-4 w-4 accent-amber-600 dark:accent-amber-400 cursor-pointer"
            />
          </label>

          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div>
              <div className="text-[13px] font-semibold text-stone-950 dark:text-[#FAF8F3]">
                Tự chuyển sang model dự phòng khi gặp lỗi 503
              </div>
              <div className="text-[12px] text-stone-500 dark:text-stone-400">
                Với lỗi 429 hết quota ngày, hệ thống luôn dừng ngay và không thử lại tự động.
              </div>
            </div>
            <input
              type="checkbox"
              checked={activeConfig.fallbackOn503 !== false}
              onChange={(e) =>
                onDraftConfigChange({
                  ...activeConfig,
                  fallbackOn503: e.target.checked,
                })
              }
              className="h-4 w-4 accent-amber-600 dark:accent-amber-400 cursor-pointer"
            />
          </label>
        </div>

        {/* Real Request Telemetry */}
        <div className="grid grid-cols-2 gap-3 border-t border-stone-900/10 pt-4 sm:grid-cols-4 dark:border-amber-200/15">
          <div>
            <div className="text-[11.5px] text-stone-500 dark:text-stone-400">
              Request hôm nay
            </div>
            <div className="font-mono text-xl font-bold tabular-nums text-stone-950 dark:text-[#FAF8F3]">
              {status?.stats.totalRequests ?? 0}
            </div>
          </div>
          <div>
            <div className="text-[11.5px] text-stone-500 dark:text-stone-400">
              Thành công
            </div>
            <div className="font-mono text-xl font-bold tabular-nums text-amber-700 dark:text-amber-300">
              {status?.stats.successCount ?? 0}
            </div>
          </div>
          <div>
            <div className="text-[11.5px] text-stone-500 dark:text-stone-400">
              Thất bại
            </div>
            <div className="font-mono text-xl font-bold tabular-nums text-rose-700 dark:text-rose-400">
              {status?.stats.failureCount ?? 0}
            </div>
          </div>
          <div>
            <div className="text-[11.5px] text-stone-500 dark:text-stone-400">
              Lỗi 429 / 503
            </div>
            <div className="font-mono text-xl font-bold tabular-nums text-amber-700 dark:text-amber-300">
              {status?.stats.errorsByCode['429'] ?? 0} / {status?.stats.errorsByCode['503'] ?? 0}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

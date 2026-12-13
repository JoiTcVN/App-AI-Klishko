import {useCallback, useEffect, useState} from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  History,
  KeyRound,
  Layers,
  Loader2,
  Menu,
  Moon,
  RefreshCw,
  ShieldCheck,
  Sun,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  ApiManagerStatusResponse,
  ThemeMode,
} from '../types/note';
import {GreekMeanderDivider} from './GreekOrnament';

interface AiApiManagerProps {
  onBackToNotes: () => void;
  onOpenMobileMenu: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onConnectionStatusChange?: (connected: boolean) => void;
}

function formatLogTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

const SOURCE_LABELS: Record<string, string> = {
  test_connection: 'Test Connection',
  model_probe: 'Kiểm tra Model',
  note_assist: 'Trợ lý Ghi chú',
  ai_assistant: 'Klishko Assistant',
  ai_planner: 'AI Visual Planner',
};

export function AiApiManager({
  onBackToNotes,
  onOpenMobileMenu,
  theme,
  onToggleTheme,
  onConnectionStatusChange,
}: AiApiManagerProps) {
  const [status, setStatus] = useState<ApiManagerStatusResponse | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [statusError, setStatusError] = useState<string | null>(null);

  const [primaryModel, setPrimaryModel] = useState('gemini-4-hydrogen');
  const [fallbackModel, setFallbackModel] = useState('gemini-3.5-flash-lite');
  const [dailyWarningLimit, setDailyWarningLimit] = useState(100);
  const [savingConfig, setSavingConfig] = useState(false);
  const [configFeedback, setConfigFeedback] = useState<string | null>(null);

  const [testingConnection, setTestingConnection] = useState(false);
  const [testBanner, setTestBanner] = useState<{
    ok: boolean;
    statusCode: number;
    message: string;
  } | null>(null);

  const [verifyingModels, setVerifyingModels] = useState(false);
  const [verifyWarning, setVerifyWarning] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);

  const fetchStatus = useCallback(async () => {
    setLoadingStatus(true);
    setStatusError(null);
    try {
      const res = await fetch('/api/ai-manager/status');
      const data = (await res.json()) as ApiManagerStatusResponse;
      if (!res.ok) {
        throw new Error('Không thể tải trạng thái AI API Manager.');
      }
      setStatus(data);
      setPrimaryModel(data.config.primaryModel);
      setFallbackModel(data.config.fallbackModel);
      setDailyWarningLimit(data.config.dailyWarningLimit);
      onConnectionStatusChange?.(data.connected);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : 'Lỗi tải trạng thái API.',
      );
    } finally {
      setLoadingStatus(false);
    }
  }, [onConnectionStatusChange]);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleSaveConfig = async () => {
    setSavingConfig(true);
    setConfigFeedback(null);
    try {
      const res = await fetch('/api/ai-manager/config', {
        method: 'PUT',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          primaryModel,
          fallbackModel,
          dailyWarningLimit,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setConfigFeedback(data.error || 'Không thể lưu cấu hình.');
      } else {
        setConfigFeedback('Đã cập nhật cấu hình Model & Ngưỡng cảnh báo.');
        await fetchStatus();
      }
    } catch {
      setConfigFeedback('Lỗi kết nối máy chủ khi lưu cấu hình.');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setTestBanner(null);
    try {
      const res = await fetch('/api/ai-manager/test', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({modelId: primaryModel}),
      });
      const data = await res.json();
      setTestBanner({
        ok: Boolean(data.ok),
        statusCode: data.statusCode ?? res.status,
        message: data.ok ? data.message : data.error || 'Kiểm tra kết nối thất bại.',
      });
      await fetchStatus();
    } catch {
      setTestBanner({
        ok: false,
        statusCode: 500,
        message: 'Không thể kết nối tới endpoint kiểm tra máy chủ.',
      });
    } finally {
      setTestingConnection(false);
    }
  };

  const handleVerifyModels = async () => {
    setVerifyingModels(true);
    setVerifyWarning(null);
    try {
      const res = await fetch('/api/ai-manager/verify-models', {
        method: 'POST',
      });
      const data = await res.json();
      if (!res.ok) {
        setVerifyWarning(data.error || 'Không thể kiểm tra danh sách model.');
      } else if (data.warning) {
        setVerifyWarning(data.warning);
      }
      await fetchStatus();
    } catch {
      setVerifyWarning('Lỗi kết nối khi kiểm tra danh sách model.');
    } finally {
      setVerifyingModels(false);
    }
  };

  const handleClearLogs = async () => {
    try {
      await fetch('/api/ai-manager/logs', {method: 'DELETE'});
      await fetchStatus();
    } catch {
      // Ignore quietly
    }
  };

  const stats = status?.stats;
  const limitValue = status?.config.dailyWarningLimit ?? dailyWarningLimit;
  const usageRatio =
    stats && limitValue > 0 ? stats.totalRequests / limitValue : 0;
  const nearLimit = usageRatio >= 0.8;
  const overLimit = usageRatio >= 1;

  return (
    <div className="mx-auto max-w-6xl space-y-6 pb-14">
      {/* Top Bar Controls (Mobile Menu + Back + Theme) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Mở menu danh mục"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-900/10 bg-white/65 text-stone-800 backdrop-blur-md lg:hidden dark:border-amber-200/15 dark:bg-white/[0.05] dark:text-[#EAE4D7]"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={onBackToNotes}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-900/10 bg-white/65 px-3.5 py-2 text-[13px] font-medium text-stone-800 backdrop-blur-md transition-colors hover:bg-white/90 cursor-pointer dark:border-amber-200/15 dark:bg-white/[0.05] dark:text-[#EAE4D7] dark:hover:bg-white/[0.1]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại Ghi chú</span>
          </button>

          <span className="hidden sm:inline text-[13px] text-stone-500 dark:text-[#9A9281]">
            Settings / AI API Manager
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchStatus}
            disabled={loadingStatus}
            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-900/10 bg-white/65 px-3.5 py-2 text-[13px] font-medium text-stone-800 backdrop-blur-md transition-colors hover:bg-white/90 disabled:opacity-50 cursor-pointer dark:border-amber-200/15 dark:bg-white/[0.05] dark:text-[#EAE4D7] dark:hover:bg-white/[0.1]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingStatus ? 'animate-spin' : ''}`} />
            <span>Làm mới</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối'}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-900/10 bg-white/65 text-stone-800 backdrop-blur-md lg:hidden dark:border-amber-200/15 dark:bg-white/[0.05] dark:text-amber-300"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Page Title Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-serif text-3xl sm:text-4xl font-bold tracking-tight text-stone-950 dark:text-[#F7F3EA]">
            AI API Manager
          </h2>
          <p className="mt-1 text-[14px] text-stone-600 dark:text-[#A9A190]">
            Giám sát kết nối Gemini API, kiểm thử mã lỗi, quản lý model chính/dự phòng và theo dõi lưu lượng thực tế.
          </p>
        </div>

        {/* Status Indicator (Icon + Explicit Label) */}
        {status && (
          <div
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-[13px] font-semibold backdrop-blur-md ${
              status.connected
                ? 'border-amber-600/35 bg-amber-500/12 text-amber-900 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-300'
                : 'border-rose-700/25 bg-rose-500/10 text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-300'
            }`}
          >
            {status.connected ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <XCircle className="h-4 w-4 shrink-0" />
            )}
            <span>{status.connected ? 'Connected' : 'Disconnected'}</span>
          </div>
        )}
      </header>

      <GreekMeanderDivider />

      {statusError && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-[13.5px] text-rose-800 dark:text-rose-300">
          {statusError}
        </div>
      )}

      {/* Row 1: Server-side Secret & Guide + Test Connection */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Card 1: Server-side Secrets & Google AI Studio Guide */}
        <section className="rounded-2xl border border-stone-900/10 bg-white/65 p-5 sm:p-6 backdrop-blur-md shadow-[0_6px_26px_rgba(24,20,14,0.05)] dark:border-amber-200/12 dark:bg-[#171511]/72 dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)] space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-700/20 bg-amber-500/10 text-amber-800 dark:border-amber-300/25 dark:bg-amber-400/15 dark:text-amber-300">
                <KeyRound className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-serif text-xl font-semibold text-stone-950 dark:text-[#F6F2E9]">
                  Server-side API Secret
                </h3>
                <p className="text-[12.5px] text-stone-500 dark:text-[#9A9281]">
                  Lưu độc lập trong biến môi trường máy chủ
                </p>
              </div>
            </div>

            <a
              href="https://aistudio.google.com/app/apikey"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-3.5 py-2 text-[12.5px] font-semibold text-[#FAF8F3] transition-colors hover:bg-stone-800 whitespace-nowrap dark:bg-amber-400 dark:text-stone-950 dark:hover:bg-amber-300"
            >
              <span>Lấy API Key</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          <div className="rounded-xl border border-stone-900/10 bg-white/75 px-4 py-3 dark:border-amber-200/12 dark:bg-black/30">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
              <span className="font-mono text-stone-500 dark:text-[#9A9281]">
                Secret: {status?.secretEnvName ?? 'GEMINI_API_KEY'}
              </span>
              <span className="font-mono text-stone-900 dark:text-amber-200">
                {status?.maskedKey ?? 'Chưa thiết lập'}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 text-[13px] leading-relaxed text-stone-600 dark:text-[#C5BEB0]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-300" />
            <p>
              Khóa API được quản lý qua <strong>Settings &gt; Secrets</strong> ở phía máy chủ, không lưu trong{' '}
              <code className="font-mono text-[12px]">localStorage</code>, không truyền ra trình duyệt hay nhật ký, và không xoay vòng key để né giới hạn miễn phí.
            </p>
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="text-[13px] font-semibold text-amber-800 hover:underline dark:text-amber-300 cursor-pointer"
            >
              {showGuide
                ? 'Ẩn hướng dẫn cấu hình API Key'
                : 'Xem hướng dẫn lấy & cập nhật API Key từ Google AI Studio'}
            </button>

            {showGuide && (
              <ol className="mt-3 space-y-2 rounded-xl border border-stone-900/10 bg-white/70 p-4 text-[13px] text-stone-700 dark:border-amber-200/12 dark:bg-white/[0.03] dark:text-[#D5CEBF] list-decimal list-inside">
                <li>
                  Nhấn nút <strong>Lấy API Key</strong> để mở{' '}
                  <span className="font-mono text-[12px]">aistudio.google.com/app/apikey</span> và tạo khóa mới cho dự án của bạn.
                </li>
                <li>
                  Mở mục <strong>Settings &gt; Secrets</strong> trên thanh công cụ quản lý ứng dụng AI Studio.
                </li>
                <li>
                  Tạo hoặc cập nhật biến bí mật tên <code className="font-mono text-[12px]">GEMINI_API_KEY</code> bằng khóa vừa sao chép.
                </li>
                <li>
                  Quay lại trang này, nhấn <strong>Làm mới</strong> rồi chọn <strong>Test Connection</strong> để xác nhận trạng thái <span className="font-semibold">Connected</span>.
                </li>
              </ol>
            )}
          </div>
        </section>

        {/* Card 2: Test Connection & Error Diagnostics */}
        <section className="rounded-2xl border border-stone-900/10 bg-white/65 p-5 sm:p-6 backdrop-blur-md shadow-[0_6px_26px_rgba(24,20,14,0.05)] dark:border-amber-200/12 dark:bg-[#171511]/72 dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)] space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-700/20 bg-amber-500/10 text-amber-800 dark:border-amber-300/25 dark:bg-amber-400/15 dark:text-amber-300">
                <Activity className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-serif text-xl font-semibold text-stone-950 dark:text-[#F6F2E9]">
                  Kiểm tra kết nối &amp; Mã lỗi
                </h3>
                <p className="text-[12.5px] text-stone-500 dark:text-[#9A9281]">
                  Xác thực model hỗ trợ và phân loại 401, 403, 429, 503
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testingConnection}
              className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2 text-[12.5px] font-semibold text-[#FAF8F3] transition-colors hover:bg-stone-800 disabled:opacity-50 whitespace-nowrap cursor-pointer dark:bg-amber-400 dark:text-stone-950 dark:hover:bg-amber-300"
            >
              {testingConnection && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Test Connection</span>
            </button>
          </div>

          {testBanner ? (
            <div
              className={`rounded-xl border p-3.5 text-[13px] ${
                testBanner.ok
                  ? 'border-amber-600/35 bg-amber-500/12 text-amber-950 dark:border-amber-400/35 dark:bg-amber-400/15 dark:text-amber-200'
                  : 'border-rose-700/25 bg-rose-500/10 text-rose-900 dark:border-rose-400/30 dark:bg-rose-500/15 dark:text-rose-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-semibold">
                <span>{testBanner.ok ? 'Kết nối thành công' : 'Kiểm tra thất bại'}</span>
                <span className="font-mono text-[12px]">HTTP {testBanner.statusCode}</span>
              </div>
              <p className="mt-1 leading-relaxed">{testBanner.message}</p>
            </div>
          ) : (
            <div className="rounded-xl border border-stone-900/10 bg-white/60 p-3.5 text-[13px] text-stone-600 dark:border-amber-200/10 dark:bg-white/[0.03] dark:text-[#A9A190]">
              Nhấn <strong>Test Connection</strong> để gửi yêu cầu kiểm chứng tới model chính (<code className="font-mono text-[12px]">{primaryModel}</code>).
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 text-[12px] text-stone-600 dark:text-[#B8B0A0]">
            <div className="rounded-xl border border-stone-900/10 bg-white/50 p-2.5 dark:border-amber-200/10 dark:bg-white/[0.02]">
              <span className="font-mono font-semibold text-stone-900 dark:text-amber-200">401 / 403</span>
              <p className="mt-0.5">Key sai hoặc thiếu quyền truy cập model. Dừng ngay, không retry.</p>
            </div>
            <div className="rounded-xl border border-stone-900/10 bg-white/50 p-2.5 dark:border-amber-200/10 dark:bg-white/[0.02]">
              <span className="font-mono font-semibold text-stone-900 dark:text-amber-200">429 vs 503</span>
              <p className="mt-0.5">429 hết quota ngày không retry; 503 quá tải thử lại tối đa 2 lần.</p>
            </div>
          </div>
        </section>
      </div>

      {/* Row 2: Model Management & Safe Fallback */}
      <section className="rounded-2xl border border-stone-900/10 bg-white/65 p-5 sm:p-6 backdrop-blur-md shadow-[0_6px_26px_rgba(24,20,14,0.05)] dark:border-amber-200/12 dark:bg-[#171511]/72 dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)] space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-700/20 bg-amber-500/10 text-amber-800 dark:border-amber-300/25 dark:bg-amber-400/15 dark:text-amber-300">
              <Layers className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-semibold text-stone-950 dark:text-[#F6F2E9]">
                Quản lý Model &amp; Dự phòng an toàn
              </h3>
              <p className="text-[12.5px] text-stone-500 dark:text-[#9A9281]">
                Chỉ chuyển sang model dự phòng khi có quyền truy cập và còn quota phù hợp
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleVerifyModels}
            disabled={verifyingModels}
            className="inline-flex items-center gap-2 rounded-xl border border-stone-900/15 bg-white/80 px-3.5 py-2 text-[12.5px] font-semibold text-stone-800 transition-colors hover:bg-white disabled:opacity-50 cursor-pointer dark:border-amber-200/20 dark:bg-white/[0.06] dark:text-amber-200 dark:hover:bg-white/[0.12]"
          >
            {verifyingModels && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Kiểm tra khả năng truy cập các Model</span>
          </button>
        </div>

        {verifyWarning && (
          <div className="rounded-xl border border-amber-600/30 bg-amber-500/10 p-3 text-[13px] text-amber-900 dark:text-amber-200">
            {verifyWarning}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label
              htmlFor="primary-model-select"
              className="block text-[12.5px] font-semibold text-stone-700 dark:text-[#D5CEBF]"
            >
              Model chính (Primary)
            </label>
            <select
              id="primary-model-select"
              value={primaryModel}
              onChange={(e) => setPrimaryModel(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/85 px-3 py-2.5 text-[13.5px] text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-600/35 dark:border-amber-200/15 dark:bg-[#1F1C16] dark:text-[#F4F1EA]"
            >
              {(status?.models ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="fallback-model-select"
              className="block text-[12.5px] font-semibold text-stone-700 dark:text-[#D5CEBF]"
            >
              Model dự phòng (Fallback)
            </label>
            <select
              id="fallback-model-select"
              value={fallbackModel}
              onChange={(e) => setFallbackModel(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-stone-900/12 bg-white/85 px-3 py-2.5 text-[13.5px] text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-600/35 dark:border-amber-200/15 dark:bg-[#1F1C16] dark:text-[#F4F1EA]"
            >
              <option value="">Không dùng model dự phòng</option>
              {(status?.models ?? []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.id})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="warning-limit-input"
              className="block text-[12.5px] font-semibold text-stone-700 dark:text-[#D5CEBF]"
            >
              Ngưỡng cảnh báo request / ngày
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <input
                id="warning-limit-input"
                type="number"
                min={5}
                max={100000}
                value={dailyWarningLimit}
                onChange={(e) => setDailyWarningLimit(Number(e.target.value))}
                className="w-full rounded-xl border border-stone-900/12 bg-white/85 px-3 py-2.5 font-mono text-[13.5px] tabular-nums text-stone-900 focus:outline-none focus:ring-2 focus:ring-amber-600/35 dark:border-amber-200/15 dark:bg-[#1F1C16] dark:text-[#F4F1EA]"
              />
              <button
                type="button"
                onClick={handleSaveConfig}
                disabled={savingConfig}
                className="shrink-0 rounded-xl bg-stone-900 px-4 py-2.5 text-[13px] font-semibold text-[#FAF8F3] hover:bg-stone-800 disabled:opacity-50 cursor-pointer dark:bg-amber-400 dark:text-stone-950 dark:hover:bg-amber-300"
              >
                {savingConfig ? 'Đang lưu...' : 'Lưu'}
              </button>
            </div>
          </div>
        </div>

        {configFeedback && (
          <p className="text-[13px] font-medium text-amber-800 dark:text-amber-300">
            {configFeedback}
          </p>
        )}

        {/* Supported Models Catalog Table */}
        <div className="overflow-x-auto rounded-xl border border-stone-900/10 dark:border-amber-200/10">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-stone-900/[0.04] text-[12px] font-semibold text-stone-600 dark:bg-white/[0.04] dark:text-[#B8B0A0]">
              <tr>
                <th className="px-4 py-2.5">Model</th>
                <th className="px-4 py-2.5">Phân hạng</th>
                <th className="px-4 py-2.5">Mô tả</th>
                <th className="px-4 py-2.5 text-right">Trạng thái truy cập</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-900/[0.06] dark:divide-amber-200/[0.08]">
              {(status?.models ?? []).map((model) => (
                <tr key={model.id} className="hover:bg-stone-900/[0.02] dark:hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-stone-900 dark:text-[#F4F1EA]">
                      {model.label}
                    </div>
                    <div className="font-mono text-[11.5px] text-stone-500 dark:text-[#8E8675]">
                      {model.id}
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-stone-700 dark:text-[#C5BEB0]">
                    {model.tier === 'paid' ? 'Paid API Key' : 'Standard / Free Tier'}
                  </td>
                  <td className="px-4 py-3 text-stone-600 dark:text-[#A9A190]">
                    {model.description}
                  </td>
                  <td className="px-4 py-3 text-right whitespace-nowrap">
                    {model.verified === 'supported' ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Khả dụng
                      </span>
                    ) : model.verified === 'unavailable' ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-rose-700 dark:text-rose-400">
                        <XCircle className="h-3.5 w-3.5" />
                        Không khả dụng
                      </span>
                    ) : (
                      <span className="text-stone-400 dark:text-[#7D7667]">Chưa kiểm tra</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Row 3: Real Quota & Request Metrics */}
      <section className="rounded-2xl border border-stone-900/10 bg-white/65 p-5 sm:p-6 backdrop-blur-md shadow-[0_6px_26px_rgba(24,20,14,0.05)] dark:border-amber-200/12 dark:bg-[#171511]/72 dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-serif text-xl font-semibold text-stone-950 dark:text-[#F6F2E9]">
              Thống kê lưu lượng thực tế hôm nay
            </h3>
            <p className="text-[12.5px] text-stone-500 dark:text-[#9A9281]">
              Chỉ ghi nhận request thật do ứng dụng gửi đi — không giả lập số quota còn lại từ Google.
            </p>
          </div>
          <span className="font-mono text-[12px] tabular-nums text-stone-500 dark:text-amber-300/80">
            Ngày {stats?.date ?? '—'}
          </span>
        </div>

        {nearLimit && (
          <div
            className={`flex items-start gap-2.5 rounded-xl border p-3.5 text-[13px] ${
              overLimit
                ? 'border-rose-600/30 bg-rose-500/10 text-rose-900 dark:text-rose-200'
                : 'border-amber-600/30 bg-amber-500/10 text-amber-900 dark:text-amber-200'
            }`}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {overLimit
                ? `Đã vượt ngưỡng cảnh báo đã cấu hình (${stats?.totalRequests}/${limitValue} request hôm nay).`
                : `Cảnh báo: Đã sử dụng ${stats?.totalRequests}/${limitValue} request (${Math.round(
                    usageRatio * 100,
                  )}% ngưỡng cấu hình).`}
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-stone-900/10 bg-white/60 p-4 dark:border-amber-200/10 dark:bg-white/[0.03]">
            <div className="text-[12px] text-stone-500 dark:text-[#9A9281]">Tổng request</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-stone-950 dark:text-[#F6F2E9]">
              {stats?.totalRequests ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-stone-900/10 bg-white/60 p-4 dark:border-amber-200/10 dark:bg-white/[0.03]">
            <div className="text-[12px] text-stone-500 dark:text-[#9A9281]">Thành công</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-300">
              {stats?.successCount ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-stone-900/10 bg-white/60 p-4 dark:border-amber-200/10 dark:bg-white/[0.03]">
            <div className="text-[12px] text-stone-500 dark:text-[#9A9281]">Thất bại</div>
            <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-rose-700 dark:text-rose-400">
              {stats?.failureCount ?? 0}
            </div>
          </div>
          <div className="rounded-xl border border-stone-900/10 bg-white/60 p-4 dark:border-amber-200/10 dark:bg-white/[0.03]">
            <div className="text-[12px] text-stone-500 dark:text-[#9A9281]">
              Chi tiết lỗi (401/403/429/503)
            </div>
            <div className="mt-1 font-mono text-[14px] font-semibold tabular-nums text-stone-800 dark:text-amber-200">
              {stats
                ? `${stats.errorsByCode['401']} · ${stats.errorsByCode['403']} · ${stats.errorsByCode['429']} · ${stats.errorsByCode['503']}`
                : '0 · 0 · 0 · 0'}
            </div>
          </div>
        </div>
      </section>

      {/* Row 4: Connection History & Error Log */}
      <section className="rounded-2xl border border-stone-900/10 bg-white/65 p-5 sm:p-6 backdrop-blur-md shadow-[0_6px_26px_rgba(24,20,14,0.05)] dark:border-amber-200/12 dark:bg-[#171511]/72 dark:shadow-[0_8px_28px_rgba(0,0,0,0.45)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-700/20 bg-amber-500/10 text-amber-800 dark:border-amber-300/25 dark:bg-amber-400/15 dark:text-amber-300">
              <History className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-serif text-xl font-semibold text-stone-950 dark:text-[#F6F2E9]">
                Lịch sử kết nối &amp; Nhật ký lỗi
              </h3>
              <p className="text-[12.5px] text-stone-500 dark:text-[#9A9281]">
                Lưu tối đa 50 sự kiện gần nhất (đã ẩn toàn bộ thông tin nhạy cảm)
              </p>
            </div>
          </div>

          {status && status.logs.length > 0 && (
            <button
              type="button"
              onClick={handleClearLogs}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-900/10 px-3 py-1.5 text-[12px] font-medium text-stone-600 hover:bg-stone-900/5 hover:text-stone-900 cursor-pointer dark:border-amber-200/15 dark:text-[#A9A190] dark:hover:bg-white/10 dark:hover:text-amber-200"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Xóa nhật ký</span>
            </button>
          )}
        </div>

        {!status || status.logs.length === 0 ? (
          <div className="rounded-xl border border-stone-900/10 bg-white/50 px-4 py-8 text-center text-[13.5px] text-stone-500 dark:border-amber-200/10 dark:bg-white/[0.02] dark:text-[#8E8675]">
            Chưa có bản ghi kết nối nào. Nhấn <strong>Test Connection</strong> hoặc dùng trợ lý Gemini trong ghi chú để ghi nhận lịch sử.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-stone-900/10 dark:border-amber-200/10">
            <table className="w-full text-left text-[12.5px]">
              <thead className="bg-stone-900/[0.04] text-[11.5px] font-semibold text-stone-600 dark:bg-white/[0.04] dark:text-[#B8B0A0]">
                <tr>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Thời gian</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Nguồn</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Model</th>
                  <th className="px-3.5 py-2.5 whitespace-nowrap">Mã</th>
                  <th className="px-3.5 py-2.5 text-right whitespace-nowrap">Độ trễ</th>
                  <th className="px-3.5 py-2.5">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-900/[0.06] dark:divide-amber-200/[0.08]">
                {status.logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-stone-900/[0.02] dark:hover:bg-white/[0.02]">
                    <td className="px-3.5 py-2.5 font-mono text-[11.5px] tabular-nums whitespace-nowrap text-stone-500 dark:text-[#9A9281]">
                      {formatLogTime(entry.timestamp)}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap font-medium text-stone-800 dark:text-[#E6E0D2]">
                      {SOURCE_LABELS[entry.source] ?? entry.source}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap font-mono text-[11.5px] text-stone-700 dark:text-amber-200/90">
                      {entry.model}
                      {entry.fallbackUsed ? ' (Fallback)' : ''}
                    </td>
                    <td className="px-3.5 py-2.5 whitespace-nowrap font-mono text-[11.5px]">
                      <span
                        className={
                          entry.ok
                            ? 'font-semibold text-amber-700 dark:text-amber-300'
                            : 'font-semibold text-rose-700 dark:text-rose-400'
                        }
                      >
                        {entry.statusCode}
                      </span>
                    </td>
                    <td className="px-3.5 py-2.5 text-right font-mono text-[11.5px] tabular-nums whitespace-nowrap text-stone-500 dark:text-[#9A9281]">
                      {entry.latencyMs}ms
                    </td>
                    <td className="px-3.5 py-2.5 text-stone-700 dark:text-[#CFC8B8]">
                      {entry.message}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

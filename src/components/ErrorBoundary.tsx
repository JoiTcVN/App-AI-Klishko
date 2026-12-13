import {Component, ErrorInfo, ReactNode} from 'react';
import {AlertTriangle, RefreshCw} from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readableMessage = error.message || 'Đã xảy ra lỗi không mong muốn.';
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string | null;
      };
      if (parsed && typeof parsed.error === 'string') {
        readableMessage = parsed.error.includes('Missing or insufficient permissions')
          ? `Không đủ quyền truy cập dữ liệu Cloud Firestore (${parsed.operationType ?? 'read/write'}). Vui lòng đăng nhập lại bằng tài khoản Google hợp lệ.`
          : parsed.error;
      }
    } catch {
      // Plain error message
    }

    return {
      hasError: true,
      message: readableMessage,
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Application ErrorBoundary caught:', error.message, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[linear-gradient(135deg,#080807_0%,#14110B_50%,#1C160C_100%)] p-6 text-[#F6F2E9]">
          <div className="w-full max-w-md space-y-5 rounded-3xl border border-amber-300/25 bg-[#12110E]/90 p-7 text-center shadow-2xl backdrop-blur-2xl">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/20 text-rose-300">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <div className="space-y-2">
              <h1 className="font-serif text-2xl font-bold text-[#F6F2E9]">
                Đã xảy ra sự cố kết nối
              </h1>
              <p className="text-[13.5px] leading-relaxed text-[#C9C2B2]">
                {this.state.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-2.5 text-[13.5px] font-semibold text-stone-950 shadow-lg hover:brightness-105 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Tải lại ứng dụng</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

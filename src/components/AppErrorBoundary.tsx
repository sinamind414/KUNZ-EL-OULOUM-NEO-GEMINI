import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

interface AppErrorBoundaryProps {
  children: ReactNode;
  scopeLabelAr?: string;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  constructor(props: AppErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: unknown): AppErrorBoundaryState {
    const message =
      error instanceof Error && error.message
        ? error.message.slice(0, 180)
        : 'خطأ غير متوقع في عرض الواجهة.';
    return {
      hasError: true,
      errorMessage: message,
    };
  }

  override componentDidCatch(error: Error, info: ErrorInfo): void {
    if (import.meta.env.DEV) {
      console.error('[AppErrorBoundary]', error, info.componentStack);
    }
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  private handleReload = (): void => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        dir="rtl"
        role="alert"
        data-testid="app-error-boundary"
        className="mx-auto my-10 flex max-w-md flex-col items-center rounded-2xl border border-rose-300/70 bg-white p-6 text-center shadow-lg dark:border-rose-500/35 dark:bg-slate-900"
      >
        <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-rose-600 dark:bg-rose-500/20 dark:text-rose-300">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </span>

        <h2 className="text-base font-extrabold text-stone-950 dark:text-white">
          حدث خطأ مؤقت في {this.props.scopeLabelAr ?? 'كوتش سينا'}
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-stone-600 dark:text-slate-300">
          تقدّمك محفوظ تلقائياً. يمكنك إعادة المحاولة مباشرة أو تحديث الصفحة لمتابعة المراجعة.
        </p>

        <div className="mt-5 flex w-full flex-col gap-2 sm:flex-row">
          <button
            type="button"
            onClick={this.handleRetry}
            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-extrabold text-white transition-colors hover:bg-teal-700 dark:bg-teal-500 dark:text-slate-950 dark:hover:bg-teal-400"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>إعادة المحاولة</span>
          </button>
          <button
            type="button"
            onClick={this.handleReload}
            className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-stone-300 bg-stone-50 px-4 py-2.5 text-xs font-extrabold text-stone-800 transition-colors hover:bg-stone-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>تحديث الصفحة</span>
          </button>
        </div>
      </div>
    );
  }
}

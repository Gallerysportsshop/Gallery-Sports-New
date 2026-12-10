import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface AppErrorBoundaryProps {
  children: ReactNode;
  scopeLabel?: string;
  onResetState?: () => void;
  onNavigateHome?: () => void;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage:
        error && typeof error.message === 'string' && error.message.trim()
          ? error.message.trim()
          : 'An unexpected runtime error occurred while rendering this view.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error(`[AppErrorBoundary:${this.props.scopeLabel ?? 'app'}]`, error, info);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  private handleResetAndRetry = () => {
    try {
      this.props.onResetState?.();
    } catch {
      // Ignore secondary reset failures
    }
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        data-testid="app-error-boundary"
        className="min-h-screen bg-[#F7F7F8] text-[#111111] flex items-center justify-center px-4 py-10"
      >
        <div className="w-full max-w-[480px] rounded-2xl bg-white border border-black/[0.08] shadow-[0_16px_48px_-16px_rgba(10,10,10,0.12)] p-6 sm:p-8 space-y-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-[18px] font-semibold tracking-[-0.02em] text-[#111111]">
                {this.props.scopeLabel ? `${this.props.scopeLabel} recovered from an error` : 'Something went wrong'}
              </h1>
              <p className="mt-1 text-[13px] text-[#4B5563] leading-[1.5]">
                Instead of showing a blank page, the workspace caught the problem safely. You can retry or reload without losing live site data.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-[#FAFAFB] border border-black/[0.07] px-3.5 py-2.5 text-[12px] text-[#374151] break-words">
            {this.state.errorMessage}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={this.handleRetry}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#FFFE54] hover:bg-[#FFFF7A] text-[#0A0A0A] text-[13px] font-semibold border border-black/10 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Retry View</span>
            </button>

            {this.props.onResetState && (
              <button
                type="button"
                onClick={this.handleResetAndRetry}
                className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl border border-black/[0.12] bg-white hover:bg-[#FAFAFB] text-[#111111] text-[13px] font-medium cursor-pointer transition-colors"
              >
                <span>Revert Draft &amp; Retry</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                if (this.props.onNavigateHome) {
                  this.setState({ hasError: false, errorMessage: '' });
                  this.props.onNavigateHome();
                } else if (typeof window !== 'undefined') {
                  window.location.assign('/');
                }
              }}
              className="inline-flex items-center gap-1.5 h-10 px-4 rounded-xl bg-[#111111] hover:bg-[#01233E] text-white text-[13px] font-medium cursor-pointer transition-colors"
            >
              <Home className="w-4 h-4" />
              <span>Back to Site</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}

import { Component, type ErrorInfo, type ReactNode } from 'react';

interface CmsErrorBoundaryProps {
  children: ReactNode;
}

interface CmsErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class CmsErrorBoundary extends Component<
  CmsErrorBoundaryProps,
  CmsErrorBoundaryState
> {
  state: CmsErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): CmsErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Brand Yatra ErrorBoundary caught error:', error, info);
  }

  handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0D0D0D] text-white flex items-center justify-center px-6 py-16">
          <div className="max-w-lg w-full border border-white/15 bg-[#141414] p-8 sm:p-10">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#F8C311] block mb-3">
              Application Recovery
            </span>
            <h1 className="font-display text-4xl sm:text-5xl uppercase tracking-[0.02em] text-white mb-4">
              Something went wrong
            </h1>
            <p className="text-sm text-[#A8A8A8] leading-relaxed mb-6">
              The view encountered an unexpected interruption while loading content. Reloading the page usually resolves temporary network or state issues.
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="px-6 py-3 bg-[#F8C311] text-[#0D0D0D] text-xs font-semibold uppercase tracking-[0.14em] hover:bg-[#ffcf33] transition-colors cursor-pointer"
              >
                Reload Page
              </button>
              <a
                href="/"
                className="px-6 py-3 border border-white/20 text-white text-xs font-semibold uppercase tracking-[0.14em] hover:border-white transition-colors"
              >
                Back to Home
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

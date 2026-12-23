import {Component, ErrorInfo, ReactNode} from 'react';
import {AlertTriangle, RotateCcw} from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Keep diagnostic details out of the UI; log concisely for engineers.
    console.error('AttendancePortal ErrorBoundary caught error:', error, errorInfo.componentStack);
  }

  private handleReset = (): void => {
    this.setState({hasError: false, errorMessage: ''});
    this.props.onReset?.();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <main
          role="alert"
          aria-live="assertive"
          className="container-frame py-20"
        >
          <section className="surface-card mx-auto max-w-xl p-8">
            <div className="flex items-start gap-4">
              <AlertTriangle
                className="mt-0.5 h-6 w-6 shrink-0 text-red-700"
                aria-hidden="true"
              />
              <div className="space-y-4">
                <h1 className="type-section text-slate-900">
                  Attendance portal encountered an error
                </h1>
                <p className="type-body text-slate-600 prose-measure">
                  {this.state.errorMessage}
                </p>
                <p className="text-sm text-slate-500">
                  Your seeded dataset configuration remains intact. Reset the view to restore access.
                </p>
                <button
                  type="button"
                  onClick={this.handleReset}
                  className="btn-transition inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  Reload portal
                </button>
              </div>
            </div>
          </section>
        </main>
      );
    }

    return this.props.children;
  }
}

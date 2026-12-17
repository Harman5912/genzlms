import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from '../ui/Primitives';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(err: Error): State {
    return { hasError: true, message: err.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="mesh-bg flex min-h-screen items-center justify-center p-6 text-[#F8F7FB]">
          <div className="gz-glow-card max-w-md rounded-2xl p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-400/35 bg-rose-500/15 text-rose-300">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h2 className="font-display text-lg font-bold text-[#F8F7FB]">Something went wrong</h2>
            <p className="mt-2 text-sm text-[#F1EEF8]/75">{this.state.message}</p>
            <Button className="mt-6" onClick={() => window.location.reload()}>
              <RefreshCw className="h-4 w-4" /> Reload application
            </Button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

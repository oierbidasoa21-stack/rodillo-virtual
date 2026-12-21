import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** What to show instead of the part that failed. `reset` renders the children again. */
  fallback: (error: unknown, reset: () => void) => ReactNode;
}

interface State {
  error: unknown;
  failed: boolean;
}

/**
 * Catches a render error in its children (T25), so one broken part shows a message
 * instead of leaving the whole app blank. React only offers this as a class.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, failed: false };

  static getDerivedStateFromError(error: unknown): State {
    return { error, failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error(error, info.componentStack);
  }

  reset = (): void => {
    this.setState({ error: null, failed: false });
  };

  render(): ReactNode {
    if (this.state.failed) return this.props.fallback(this.state.error, this.reset);
    return this.props.children;
  }
}

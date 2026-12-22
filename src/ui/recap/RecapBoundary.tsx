/**
 * The recap can't keep anyone from their score (80, section 1.2): if it
 * throws, the crash is kept like the end screen's, and it goes on as if
 * SKIP was pressed.
 */
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { recordCrash } from '../summit/crashRecord';

export class RecapBoundary extends Component<
  { children: ReactNode; onFail(): void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    recordCrash('render', error, info.componentStack ?? '');
    this.props.onFail();
  }

  render(): ReactNode {
    return this.state.failed ? null : this.props.children;
  }
}

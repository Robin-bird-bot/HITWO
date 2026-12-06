/**
 * The end screen can't lose a score (51-past-hikes-pop-up-shops-and-trail-
 * signs.md, section 1.5): an error boundary around `HikeEnd` and the debug
 * preview's `SummitScreen`. If they throw while rendering, it saves the
 * error as the last crash and shows its fallback, the safe board.
 */
import { Component, type ErrorInfo, type ReactNode } from 'react';
import { recordCrash } from './crashRecord';

export class SummitBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    recordCrash('render', error, info.componentStack ?? '');
  }

  render(): ReactNode {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

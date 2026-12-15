import { Component, type ReactNode } from 'react';

interface Props {
  name: string;
  children: ReactNode;
}

/** One broken section (e.g. malformed data) shouldn't take the whole page down. */
export class ErrorBoundary extends Component<Props, { error: Error | null }> {
  state = { error: null as Error | null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error(`[section:${this.props.name}]`, error);
  }

  render() {
    if (this.state.error) {
      return (
        <div className="container section-error" role="alert">
          The “{this.props.name}” section couldn't render. Check its data in portfolio.json.
        </div>
      );
    }
    return this.props.children;
  }
}

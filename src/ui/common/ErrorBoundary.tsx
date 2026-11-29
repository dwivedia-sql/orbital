import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useApp } from '../../state/appStore';

interface State {
  error: Error | null;
}

/** Keeps a demo recoverable: any render failure offers a one-click restart. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ORBITAL render failure', error, info.componentStack);
  }

  private recover = () => {
    useApp.getState().goTo('control');
    this.setState({ error: null });
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="fatal">
        <div className="fatal-card surface ticked">
          <p className="overline" style={{ color: 'var(--red)' }}>System fault</p>
          <h2>The simulation hit an unexpected error.</h2>
          <p className="dim mono" style={{ fontSize: 12 }}>{this.state.error.message}</p>
          <div className="fatal-actions">
            <button className="btn btn-primary" onClick={this.recover}>Return to Mission Control</button>
            <button className="btn btn-secondary" onClick={() => window.location.reload()}>Reload</button>
          </div>
        </div>
      </div>
    );
  }
}

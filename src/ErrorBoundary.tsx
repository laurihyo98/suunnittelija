import { Component, type ReactNode } from 'react';

export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ padding: 24, fontFamily: 'system-ui', maxWidth: 600 }}>
        <h1>Jokin meni pieleen</h1>
        <p>{this.state.error.message}</p>
        <button onClick={() => location.reload()}>Lataa sivu uudelleen</button>
      </div>
    );
  }
}

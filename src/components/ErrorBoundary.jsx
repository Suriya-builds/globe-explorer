import { Component } from 'react';

/**
 * Catches a crash inside the 3D globe (for example a WebGL failure) so the
 * rest of the app - search and the country panel - keeps working.
 */
export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Globe crashed:', error, info?.componentStack);
  }

  render() {
    if (this.state.error) return this.props.fallback;
    return this.props.children;
  }
}

import { Component } from 'react'

/** When a page breaks, it says so instead of going blank. `resetKey` (the address) clears it on the next page. */
export default class ErrorBoundary extends Component {
  state = { error: null }
  static getDerivedStateFromError(error) { return { error } }
  componentDidCatch(error, info) { console.error('[page broke]', error, info?.componentStack) }
  componentDidUpdate(before) { if (this.state.error && before.resetKey !== this.props.resetKey) this.setState({ error: null }) }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div role="alert" className="mx-auto max-w-md px-6 py-20 text-center">
        <h1 className="wide text-xl font-semibold">This page stopped working</h1>
        <p className="mt-2 text-soft">What you saved before is safe. Load the page again; if it happens once more, tell your super admin what you pressed.</p>
        <div className="mt-6 flex justify-center gap-2">
          <button type="button" className="btn h-9 bg-accent px-3.5 text-accent-ink hover:bg-accent-deep" onClick={() => location.reload()}>Load it again</button>
          <a href="/" className="btn h-9 border-line px-3.5 hover:bg-side">First page</a>
        </div>
        <p className="mt-6 break-words text-xs text-soft">{String(this.state.error?.message ?? this.state.error)}</p>
      </div>
    )
  }
}

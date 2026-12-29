import { Component, type ReactNode } from "react";
export default class ErrorBoundary extends Component<
  { children: ReactNode; resetKey?: string },
  { failed: boolean; resetKey?: string }
> {
  state = { failed: false, resetKey: this.props.resetKey };
  static getDerivedStateFromProps(
    props: { resetKey?: string },
    previous: { resetKey?: string },
  ) {
    return props.resetKey !== previous.resetKey
      ? { failed: false, resetKey: props.resetKey }
      : null;
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <section role="alert" className="panel">
        <h1>This page could not be displayed.</h1>
        <p>
          Your transaction journal has not been cleared. Retrying does not
          submit a transaction.
        </p>
        <button onClick={() => this.setState({ failed: false })}>
          Retry page
        </button>{" "}
        <a href="/">Return to the public homepage</a>
      </section>
    ) : (
      this.props.children
    );
  }
}

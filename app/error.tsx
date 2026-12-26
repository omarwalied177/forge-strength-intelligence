"use client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="auth-wrap">
      <div className="auth">
        <div className="wordmark"><b>FORGE</b><span>AI</span></div>
        <h1>Something broke on this page</h1>
        <p>
          The app could not finish this request. Nothing you already logged was lost: sets are saved the
          moment they are written.
        </p>
        <p className="note" style={{ color: "var(--ink-3)" }}>
          {error.digest ? `Reference: ${error.digest}` : error.message || "Unknown error"}
        </p>
        <div style={{ display: "flex", gap: 8 }}>
          <button className="btn btn-ember" onClick={() => reset()}>Try again</button>
          <a className="btn" href="/dashboard">Back to dashboard</a>
        </div>
      </div>
    </div>
  );
}

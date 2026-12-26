"use client";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ background: "#08090a", color: "#eceef0", fontFamily: "system-ui, sans-serif", padding: 40 }}>
        <h1 style={{ fontSize: 18 }}>FORGE AI could not load</h1>
        <p style={{ color: "#9aa1a8", fontSize: 13, maxWidth: 520, lineHeight: 1.6 }}>
          Something failed before the app could render. Your data is still in the database; reloading usually clears it.
        </p>
        <p style={{ color: "#666d74", fontSize: 12 }}>{error.digest ? `Reference: ${error.digest}` : null}</p>
        <button
          onClick={() => reset()}
          style={{ background: "#e05a2b", color: "#fff", border: 0, padding: "9px 14px", borderRadius: 8, cursor: "pointer" }}
        >
          Reload
        </button>
      </body>
    </html>
  );
}

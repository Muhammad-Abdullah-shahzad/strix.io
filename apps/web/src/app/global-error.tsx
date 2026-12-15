"use client";

/**
 * The last line of defence: an error in the root layout itself. It replaces the whole document, so it
 * brings its own <html>, <body> and inline styles (the app's stylesheet and fonts aren't loaded here).
 */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "grid",
          placeItems: "center",
          background: "#f4f7ff",
          color: "#0b1430",
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
        }}
      >
        <title>Something went wrong · Strix</title>
        <main role="alert" style={{ maxWidth: 480, padding: 24, textAlign: "center" }}>
          <h1 style={{ fontSize: 26, margin: 0 }}>Strix hit a problem.</h1>
          <p style={{ marginTop: 8, color: "#4b5675", fontSize: 15 }}>
            Nothing was lost. Try again in a moment.
          </p>
          <button
            type="button"
            onClick={retry}
            style={{
              marginTop: 20,
              border: 0,
              borderRadius: 999,
              padding: "10px 20px",
              background: "#2350ff",
              color: "#fff",
              fontSize: 15,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}

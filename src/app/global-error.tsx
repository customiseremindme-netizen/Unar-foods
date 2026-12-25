"use client";

import { useEffect } from "react";
import { isMissingScript, reloadOnce } from "@/lib/second-try";

export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    console.error(error);
    if (isMissingScript(error)) reloadOnce();
  }, [error]);
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", background: "#FAEBDC", color: "#231F20", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0 }}>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ color: "#104334" }}>Something went wrong</h1>
          <p>Please refresh the page or try again in a moment.</p>
          <button onClick={() => location.reload()} style={{ marginTop: 16, padding: "10px 22px", borderRadius: 999, border: 0, background: "#104334", color: "#FAEBDC", cursor: "pointer" }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}

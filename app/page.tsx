"use client";
import dynamic from "next/dynamic";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";

// YouTube-style loading: faint skeleton shapes exactly where the top bar,
// sidebar, chips row and video cards will appear. No tips text.
function LoadingSkeleton() {
  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)", padding: "12px 16px", fontFamily: "Roboto,'Hind Siliguri',sans-serif" }} aria-busy="true" aria-label="NoorEducation লোড হচ্ছে">
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div className="skeleton" style={{ width: 40, height: 40, borderRadius: 999 }} />
        <div className="skeleton" style={{ width: 132, height: 22, borderRadius: 6 }} />
        <div className="skeleton" style={{ flex: 1, maxWidth: 640, height: 40, borderRadius: 999, margin: "0 auto" }} />
        <div className="skeleton" style={{ width: 40, height: 40, borderRadius: 999 }} />
        <div className="skeleton" style={{ width: 36, height: 36, borderRadius: 999 }} />
      </div>
      <div style={{ display: "flex", gap: 24, marginTop: 18 }}>
        <div aria-hidden style={{ width: 216, flexShrink: 0, display: "flex", flexDirection: "column", gap: 6 }} className="skel-sidebar">
          {Array.from({ length: 9 }).map((_, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 14, padding: "7px 10px" }}>
              <div className="skeleton" style={{ width: 22, height: 22, borderRadius: 6, flexShrink: 0 }} />
              <div className="skeleton" style={{ height: 14, width: `${58 + (i % 4) * 11}%`, borderRadius: 4 }} />
            </div>
          ))}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", gap: 8, overflow: "hidden" }} aria-hidden>
            {[52, 64, 76, 92, 84, 104, 72, 96].map((w, i) => (
              <div key={i} className="skeleton" style={{ width: w, height: 32, borderRadius: 8, flexShrink: 0 }} />
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))", gap: "36px 16px", marginTop: 22 }}>
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} aria-hidden>
                <div className="skeleton" style={{ aspectRatio: "16/9", width: "100%", borderRadius: 12 }} />
                <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
                  <div className="skeleton" style={{ width: 36, height: 36, borderRadius: 999, flexShrink: 0 }} />
                  <div style={{ flex: 1 }}>
                    <div className="skeleton" style={{ height: 16, width: "92%", borderRadius: 4 }} />
                    <div className="skeleton" style={{ height: 14, width: "58%", marginTop: 8, borderRadius: 4 }} />
                    <div className="skeleton" style={{ height: 14, width: "42%", marginTop: 6, borderRadius: 4 }} />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
      <style>{`@media (max-width: 900px){.skel-sidebar{display:none !important}}`}</style>
    </div>
  );
}

const App = dynamic(() => import("@/client-src/App").then((m) => m.App), { ssr: false, loading: () => <LoadingSkeleton /> });
export default function Page() {
  const [qc] = useState(() => new QueryClient({ defaultOptions: { queries: {
    staleTime: 60_000, gcTime: 10 * 60_000, refetchOnWindowFocus: false, retry: 1,
  } } }));
  return (<QueryClientProvider client={qc}><App /></QueryClientProvider>);
}

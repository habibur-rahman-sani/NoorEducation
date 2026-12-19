"use client";
import dynamic from "next/dynamic";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useState } from "react";

const TIPS = [
  "💡 টিপস: প্রতিদিন মাত্র ২০টি MCQ প্র্যাকটিস করলেই মাসে ৬০০ প্রশ্ন শেষ!",
  "🧠 ভাবুন তো: কোষের পাওয়ার হাউস কোনটি? উত্তরটা লোড শেষে প্রশ্নব্যাংকে খুঁজুন!",
  "💡 টিপস: ভুল করা প্রশ্ন স্মার্ট রিভিশনে আবার আসে — ভুলই শেখার সেরা উপায়।",
  "🧠 ভাবুন তো: পানির pH কত হলে তা নিরপেক্ষ? (ইঙ্গিত: ৭)",
  "💡 টিপস: ভিডিও ক্লাসের পরপরই সেই অধ্যায়ের প্রশ্ন প্র্যাকটিস করলে মনে থাকে বেশি।",
  "🧠 ভাবুন তো: বাংলাদেশের সংবিধান কার্যকর হয় কোন সালে? (ইঙ্গিত: ১৯৭২)",
];

function LoadingSkeleton() {
  const [tip, setTip] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTip((n) => (n + 1) % TIPS.length), 2800);
    return () => clearInterval(t);
  }, []);
  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)", padding: "16px 20px", fontFamily: "Roboto,'Hind Siliguri',sans-serif" }} aria-busy="true" aria-label="NoorEducation লোড হচ্ছে">
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div className="skeleton" style={{ width: 40, height: 40, borderRadius: 10 }} />
        <div className="skeleton" style={{ width: 150, height: 20 }} />
        <div className="skeleton" style={{ flex: 1, maxWidth: 560, height: 40, borderRadius: 999, margin: "0 auto" }} />
        <div className="skeleton" style={{ width: 36, height: 36, borderRadius: 999 }} />
      </div>
      <div style={{ margin: "22px auto 0", maxWidth: 640, textAlign: "center", background: "var(--surface2)", borderRadius: 16, padding: "14px 18px", fontSize: 15 }}>
        {TIPS[tip]}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(260px,1fr))", gap: "28px 16px", marginTop: 28 }}>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i}>
            <div className="skeleton" style={{ aspectRatio: "16/9", width: "100%" }} />
            <div style={{ display: "flex", gap: 10, marginTop: 12 }}>
              <div className="skeleton" style={{ width: 36, height: 36, borderRadius: 999, flexShrink: 0 }} />
              <div style={{ flex: 1 }}>
                <div className="skeleton" style={{ height: 16, width: "92%" }} />
                <div className="skeleton" style={{ height: 14, width: "55%", marginTop: 8 }} />
              </div>
            </div>
          </div>
        ))}
      </div>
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

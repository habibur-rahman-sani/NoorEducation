"use client";
import dynamic from "next/dynamic";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
const App = dynamic(() => import("@/client-src/App").then((m) => m.App), { ssr: false, loading: () => <div style={{padding:24}}>লোড হচ্ছে…</div> });
export default function Page() {
  const [qc] = useState(() => new QueryClient());
  return (<QueryClientProvider client={qc}><App /></QueryClientProvider>);
}

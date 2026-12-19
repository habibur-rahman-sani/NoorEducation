import type { Metadata } from "next";
import "@/client-src/theme.css";
export const metadata: Metadata = { title: "NoorEducation", description: "পড়াশোনার YouTube + প্রশ্নব্যাংক + প্রতিযোগিতা" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="bn"><head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Roboto:wght@400;500;700&display=swap" rel="stylesheet" />
        <link rel="preconnect" href="https://i.ytimg.com" />
        <link rel="preconnect" href="https://www.youtube-nocookie.com" />
        <link rel="dns-prefetch" href="https://www.youtube.com" />
      </head><body>{children}</body></html>);
}

import type { Metadata } from "next";
import "@/client-src/theme.css";
export const metadata: Metadata = { title: "NoorEducation", description: "পড়াশোনার YouTube + প্রশ্নব্যাংক + প্রতিযোগিতা" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="bn"><head>
        <link rel="preconnect" href="https://i.ytimg.com" />
        <link rel="preconnect" href="https://www.youtube-nocookie.com" />
        <link rel="dns-prefetch" href="https://www.youtube.com" />
      </head><body>{children}</body></html>);
}

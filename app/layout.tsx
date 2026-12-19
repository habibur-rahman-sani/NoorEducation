import type { Metadata } from "next";
import "@/client-src/theme.css";
export const metadata: Metadata = { title: "NoorEducation", description: "পড়াশোনার YouTube + প্রশ্নব্যাংক + প্রতিযোগিতা" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="bn"><body>{children}</body></html>);
}

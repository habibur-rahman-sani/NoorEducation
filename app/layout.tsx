import './globals.css';
export const metadata = { title: 'NoorEducation', description: 'SSC/HSC/Admission প্রশ্নব্যাংক, ভিডিও ক্লাস ও প্রতিযোগিতা' };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="bn"><body>{children}</body></html>;
}

import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Browserrata — Cloud Browser',
  description: 'Launch persistent, sandboxed Chromium sessions in the cloud. Cookies, history, and bookmarks survive across sessions.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-background text-content min-h-screen antialiased font-sans">
        {children}
      </body>
    </html>
  );
}

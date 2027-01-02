import type { Metadata } from 'next';
import './globals.css';
import { AppProvider } from '@/context/AppContext';
import { BRAND } from '@/lib/brand';

export const metadata: Metadata = {
  title: BRAND.pageTitle,
  description: BRAND.pageDescription,
  icons: {
    icon: BRAND.avatar,
    apple: BRAND.avatar
  }
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Noto+Sans+Thai:wght@400;500;600;700&family=Prompt:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        data-brand={BRAND.id}
        className="font-sans antialiased selection:bg-meekor-pink/40 selection:text-white"
      >
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}

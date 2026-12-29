import type { Metadata } from 'next';
import './globals.css';
import { AppProvider } from '@/context/AppContext';

export const metadata: Metadata = {
  title: 'MeekorMeekor Year-End Recap 2026 🐻💖',
  description: 'พื้นที่ของชาวแชท MeekorMeekor — Live Quiz, Message Wall, Q&A & Year-End Recap',
  icons: {
    icon: '/images/brand/meekor-icon.jpg',
    apple: '/images/brand/meekor-icon.jpg'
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
      <body className="font-sans antialiased selection:bg-meekor-pink/40 selection:text-white">
        <AppProvider>{children}</AppProvider>
      </body>
    </html>
  );
}

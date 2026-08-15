import type { Metadata } from 'next';
import './globals.css';
import { Providers } from './providers';
import { Navbar } from '@/components/layout/navbar';
import { Footer } from '@/components/layout/footer';
import { ChatWidget } from '@/components/layout/chat-widget';

export const metadata: Metadata = {
  title: 'AIFIP — Virtual Coin Gaming Platform',
  description:
    'Nine provably fair games, real-time leaderboards and a virtual coin economy. Deposit and withdraw coins at 1000 coins per USD.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased">
        <Providers>
          <div className="relative flex min-h-screen flex-col">
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
            <ChatWidget />
          </div>
        </Providers>
      </body>
    </html>
  );
}

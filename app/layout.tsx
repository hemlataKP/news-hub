/**
 * app/layout.tsx
 * Root layout — wraps entire app with SessionProvider so all pages
 * can access the logged-in user via useSession().
 */

import type { Metadata } from 'next';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'News Hub — Your Personalised Daily Briefing',
  description: 'Smart news aggregation personalised to your interests.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

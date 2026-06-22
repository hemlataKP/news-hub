'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { signOut, useSession } from 'next-auth/react';

export default function Header() {
  const pathname = usePathname();
  const { data: session } = useSession();

  const today = new Date().toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/dashboard" className="header-logo">
          News<span>Hub</span>
        </Link>

        <span className="header-date">{today}</span>

        <nav className="header-nav">
          <Link
            href="/dashboard"
            className={pathname === '/dashboard' ? 'active' : ''}
          >
            Feed
          </Link>
          <Link
            href="/preferences"
            className={pathname === '/preferences' ? 'active' : ''}
          >
            Preferences
          </Link>
          {session?.user?.name && (
            <span style={{
              fontSize: '0.68rem',
              fontFamily: 'var(--mono)',
              color: 'rgba(255,255,255,0.35)',
              letterSpacing: '0.06em',
              padding: '6px 0',
            }}>
              {session.user.name.split(' ')[0]}
            </span>
          )}
          <button onClick={() => signOut({ callbackUrl: '/login' })}>
            Sign out
          </button>
        </nav>
      </div>
    </header>
  );
}
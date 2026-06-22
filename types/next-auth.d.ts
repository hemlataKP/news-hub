/**
 * types/next-auth.d.ts
 * Augments NextAuth types so session.user.id is typed correctly.
 */

import 'next-auth';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}
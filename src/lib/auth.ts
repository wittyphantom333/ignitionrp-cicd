import NextAuth from 'next-auth';
import type { Provider } from 'next-auth/providers';
import Credentials from 'next-auth/providers/credentials';
import { compareSync } from 'bcryptjs';
import db, { getSetting } from '@/lib/db';

declare module 'next-auth' {
  interface Session {
    user: {
      id: string;
      name: string;
      role: string;
      image?: string | null;
    };
  }
  interface User {
    role: string;
  }
}

interface DBUser {
  id: string;
  username: string;
  password_hash: string | null;
  display_name: string;
  role: string;
  cfx_id: string | null;
  cfx_name: string | null;
  avatar_url: string | null;
  is_active: number;
}

export const { handlers, signIn, signOut, auth } = NextAuth(() => {
  const authSecret = getSetting('auth_secret') || 'fallback-secret-change-me';

  // Build providers list
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const providers: Provider[] = [
    Credentials({
      id: 'credentials',
      name: 'Master Account',
      credentials: {
        username: { label: 'Username', type: 'text' },
        password: { label: 'Password', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) return null;

        const user = db.prepare(
          'SELECT * FROM users WHERE username = ? AND is_active = 1'
        ).get(credentials.username as string) as DBUser | undefined;

        if (!user || !user.password_hash) return null;

        if (!compareSync(credentials.password as string, user.password_hash)) return null;

        return {
          id: user.id,
          name: user.display_name,
          role: user.role,
          image: user.avatar_url,
        };
      },
    }),
    // CFX Identifier login — checks the allowlist
    Credentials({
      id: 'cfx-identifier',
      name: 'CFX/FiveM Identifier',
      credentials: {
        cfx_identifier: { label: 'CFX Identifier', type: 'text' },
      },
      async authorize(credentials) {
        if (!credentials?.cfx_identifier) return null;
        const cfxId = (credentials.cfx_identifier as string).trim();
        if (!cfxId) return null;

        // Check allowlist
        const allowed = db.prepare(
          'SELECT * FROM allowed_cfx_users WHERE cfx_identifier = ?'
        ).get(cfxId) as { id: string; cfx_identifier: string; cfx_name: string; role: string } | undefined;

        if (!allowed) return null;

        // Find or create user record
        let user = db.prepare(
          'SELECT * FROM users WHERE cfx_id = ? AND is_active = 1'
        ).get(cfxId) as DBUser | undefined;

        if (!user) {
          const { v4: uuidv4 } = await import('uuid');
          const newId = uuidv4();
          const displayName = allowed.cfx_name || cfxId;
          db.prepare(
            'INSERT OR IGNORE INTO users (id, username, display_name, role, cfx_id, cfx_name) VALUES (?, ?, ?, ?, ?, ?)'
          ).run(newId, `cfx_${cfxId}`, displayName, allowed.role, cfxId, displayName);
          user = db.prepare('SELECT * FROM users WHERE id = ?').get(newId) as DBUser | undefined;
        }

        if (!user) return null;

        return {
          id: user.id,
          name: user.display_name,
          role: user.role || allowed.role,
          image: user.avatar_url,
        };
      },
    }),
  ];

  return {
    secret: authSecret,
    pages: {
      signIn: '/login',
      error: '/login',
    },
    session: {
      strategy: 'jwt' as const,
      maxAge: 24 * 60 * 60, // 24 hours
    },
    providers,
    callbacks: {
      async jwt({ token, user }) {
        if (user) {
          token.id = user.id;
          token.role = user.role;
        }
        return token;
      },
      async session({ session, token }) {
        if (session.user) {
          session.user.id = token.id as string;
          session.user.role = token.role as string;
        }
        return session;
      },
    },
  };
});

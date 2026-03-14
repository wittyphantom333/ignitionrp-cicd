'use client';

import { createContext, useContext, ReactNode } from 'react';

interface SessionUser {
  id: string;
  name: string;
  role: string;
  image?: string | null;
}

interface SessionData {
  user: SessionUser;
}

const SessionContext = createContext<SessionData | null>(null);

export function SessionProvider({
  children,
  session,
}: {
  children: ReactNode;
  session: SessionData;
}) {
  return (
    <SessionContext.Provider value={session}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const session = useContext(SessionContext);
  if (!session) {
    throw new Error('useSession must be used within a SessionProvider');
  }
  return session;
}

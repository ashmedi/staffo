import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import * as authApi from './api';

type AuthState = { session: Session | null; isLoading: boolean };

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, isLoading: true });
  const queryClient = useQueryClient();

  useEffect(() => {
    let active = true;
    let userId: string | undefined;

    const apply = (session: Session | null) => {
      if (!active) return;
      // Cached server data belongs to one account. Drop it however that session ends: "Sign out",
      // a revoked or expired refresh token, or another account taking its place.
      if (userId && userId !== session?.user.id) queryClient.clear();
      userId = session?.user.id;
      setState({ session, isLoading: false });
    };

    authApi
      .getSession()
      .then(apply)
      .catch(() => apply(null));

    const { data } = authApi.onAuthStateChange((_event, session) => apply(session));

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [queryClient]);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuthContext(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useSession must be used inside <AuthProvider>');
  return ctx;
}

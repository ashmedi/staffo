import type { Session } from '@supabase/supabase-js';
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import * as authApi from './api';
import { recoveryFlag } from './recovery';

type SessionState = { session: Session | null; isLoading: boolean };
type AuthState = SessionState & {
  /** A password reset is under way: the session must not open the app. */
  isRecovering: boolean;
  setRecovering: (on: boolean) => void;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>({ session: null, isLoading: true });
  const [isRecovering, setIsRecovering] = useState(recoveryFlag.isSet);
  const queryClient = useQueryClient();

  const setRecovering = useCallback((on: boolean) => {
    recoveryFlag.set(on);
    setIsRecovering(on);
  }, []);

  // The app was closed in the middle of a password reset: end that session.
  useEffect(() => {
    if (!recoveryFlag.isSet()) return;
    authApi
      .signOut()
      .then(() => setRecovering(false))
      // Stay locked out; the next start tries again.
      .catch(() => undefined);
  }, [setRecovering]);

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

  const value = useMemo(() => ({ ...state, isRecovering, setRecovering }), [state, isRecovering, setRecovering]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuthContext(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useSession must be used inside <AuthProvider>');
  return ctx;
}

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import { unregisterCurrentToken } from '@/features/push/unregister';

import * as authApi from './api';
import { useAuthContext } from './AuthProvider';
import { isSessionError } from './errors';

export function useSession() {
  return useAuthContext();
}

export function useSignIn() {
  return useMutation({ mutationFn: authApi.signIn });
}

export function useSignUp() {
  return useMutation({ mutationFn: authApi.signUp });
}

export function useSignOut() {
  const queryClient = useQueryClient();
  return useMutation({
    // The device token is removed first (best effort, 3 s at most) while the session still exists.
    mutationFn: async () => {
      await unregisterCurrentToken();
      await authApi.signOut();
    },
    // The auth listener clears the session; the route guard then shows the login screen.
    onSettled: () => queryClient.clear(),
  });
}

/**
 * Signs out when any query fails because the session is gone. Mutations handle this in their own
 * `onError`. Mounted once, at the root.
 */
export function useSignOutOnSessionError() {
  const queryClient = useQueryClient();
  const { mutate } = useSignOut();
  // Several queries usually fail together: sign out once.
  const signingOut = useRef(false);

  useEffect(
    () =>
      queryClient.getQueryCache().subscribe((event) => {
        if (event.type !== 'updated' || event.action.type !== 'error') return;
        if (signingOut.current || !isSessionError(event.action.error)) return;
        signingOut.current = true;
        mutate(undefined, { onSettled: () => (signingOut.current = false) });
      }),
    [queryClient, mutate],
  );
}

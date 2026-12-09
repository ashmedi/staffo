import { useMutation, useQueryClient } from '@tanstack/react-query';

import { unregisterCurrentToken } from '@/features/push/unregister';

import * as authApi from './api';
import { useAuthContext } from './AuthProvider';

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

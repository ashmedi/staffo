import { useMutation, useQueryClient } from '@tanstack/react-query';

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
    mutationFn: authApi.signOut,
    // The auth listener clears the session; the route guard then shows the login screen.
    onSettled: () => queryClient.clear(),
  });
}

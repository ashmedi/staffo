import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import * as authApi from '@/features/auth/api';
import { useSignOut } from '@/features/auth/hooks';

import * as accountApi from './api';
import { mapDeleteError } from './errors';

export function useVerifySignupCode() {
  return useMutation({ mutationFn: accountApi.verifySignupCode });
}

export function useResendSignupCode() {
  return useMutation({ mutationFn: accountApi.resendSignupCode });
}

/**
 * Seconds left until a new code may be requested. It starts running immediately (the screen is
 * only shown right after a code was sent) and follows the clock, so time in the background counts.
 */
export function useCountdown(seconds: number) {
  const [deadline, setDeadline] = useState(() => Date.now() + seconds * 1000);
  const [now, setNow] = useState(() => Date.now());
  const secondsLeft = Math.max(0, Math.ceil((deadline - now) / 1000));
  const running = secondsLeft > 0;

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [running, deadline]);

  const restart = useCallback(() => {
    const start = Date.now();
    setNow(start);
    setDeadline(start + seconds * 1000);
  }, [seconds]);

  return { secondsLeft, restart };
}

export function useSendResetCode() {
  return useMutation({ mutationFn: accountApi.sendResetCode });
}

/**
 * Checks the password again, deletes the account, then ends the session on this phone.
 * The push registration is removed by the root once the user is signed out.
 */
export function useDeleteAccount() {
  const queryClient = useQueryClient();
  const signOut = useSignOut();

  return useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) => {
      await authApi.signIn({ email, password });
      await accountApi.deleteAccount();
      // The account is gone: a failing server logout changes nothing.
      await authApi.signOut().catch(() => undefined);
      queryClient.clear();
      router.replace('/goodbye');
    },
    onError: (error) => {
      if (mapDeleteError(error).signOut) signOut.mutate();
    },
  });
}

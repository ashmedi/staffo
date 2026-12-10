import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DevicePushToken } from 'expo-notifications';
import { useCallback, useEffect } from 'react';

import { useSignOut, useSession } from '@/features/auth/hooks';

import { getPushEnabled, registerPushToken, setPushEnabled } from './api';
import { mapPushError } from './errors';
import { getNotifications } from './notifications';
import { getPermission, getPushToken, isPushSupported, requestPermission, type PermissionState } from './registration';
import { revocationSettled } from './revoke';
import { hasAnsweredPrompt, markPromptAnswered } from './storage';

export const pushEnabledKey = (userId: string) => ['pushEnabled', userId] as const;
export const pushPermissionKey = ['pushPermission'] as const;
export const pushPromptKey = (userId: string) => ['pushPrompt', userId] as const;

function useUserId() {
  return useSession().session?.user.id;
}

export function usePushEnabled() {
  const userId = useUserId();
  return useQuery({
    queryKey: pushEnabledKey(userId ?? ''),
    queryFn: () => getPushEnabled(userId as string),
    enabled: Boolean(userId),
    staleTime: 0,
  });
}

/** System permission. Refetched when the app comes back to the foreground (for example from the phone settings). */
export function usePushPermission() {
  return useQuery<PermissionState>({
    queryKey: pushPermissionKey,
    queryFn: getPermission,
    enabled: isPushSupported(),
    staleTime: 0,
  });
}

/** Switch on or off. The cached value changes at once and returns to the old one on failure. */
export function useSetPushEnabled() {
  const queryClient = useQueryClient();
  const userId = useUserId() ?? '';
  const signOut = useSignOut();
  return useMutation({
    mutationFn: (enabled: boolean) => setPushEnabled(enabled),
    onMutate: async (enabled: boolean) => {
      await queryClient.cancelQueries({ queryKey: pushEnabledKey(userId) });
      const previous = queryClient.getQueryData<boolean>(pushEnabledKey(userId));
      queryClient.setQueryData(pushEnabledKey(userId), enabled);
      return { previous };
    },
    onError: (error, _enabled, context) => {
      queryClient.setQueryData(pushEnabledKey(userId), context?.previous);
      if (mapPushError(error).signOut) signOut.mutate();
    },
  });
}

/**
 * Gets this device's token and stores it. Never shows a permission prompt, never throws:
 * a failure is logged by code only (never the token) and the UI carries on.
 */
export function useRegisterToken() {
  // `mutate` is stable (the mutation object is not), so the callback does not change on every render.
  const { mutate: signOut } = useSignOut();
  return useCallback(async (devicePushToken?: DevicePushToken) => {
    try {
      await revocationSettled();
      const token = await getPushToken(devicePushToken);
      await registerPushToken(token, 'android' /* only Android is supported (isPushSupported) */);
    } catch (error) {
      const info = mapPushError(error);
      if (info.signOut) signOut();
      else if (__DEV__)
        console.warn('[push] registration failed', {
          code: info.code ?? 'unknown',
        });
    }
  }, [signOut]);
}

/**
 * Spec 08, section 5.3: at every start, when permission is already granted and the switch is on.
 * Also when permission is granted later in the phone settings and the user returns to the app.
 */
export function usePushRegistration({ enabled }: { enabled: boolean }) {
  const register = useRegisterToken();
  const pushEnabled = usePushEnabled();
  const permission = usePushPermission();
  const active =
    enabled && isPushSupported() && pushEnabled.data === true && permission.data?.status === 'granted';

  useEffect(() => {
    if (!active) return;
    void register();

    // A new device token means a new Expo token: register again. The event also fires whenever the
    // token is merely fetched (including by sign-out, to remove it), so a repeat is ignored.
    let lastDeviceToken: unknown;
    const subscription = getNotifications()?.addPushTokenListener((devicePushToken) => {
      if (devicePushToken.data === lastDeviceToken) return;
      lastDeviceToken = devicePushToken.data;
      void register(devicePushToken);
    });
    return () => subscription?.remove();
  }, [active, register]);
}

/** Whether to show the permission prompt (once, after onboarding). `isChecking` avoids a flash of the home screen. */
export function usePushPrompt({ enabled }: { enabled: boolean }) {
  const userId = useUserId();
  const active = enabled && Boolean(userId) && isPushSupported();
  const query = useQuery({
    queryKey: pushPromptKey(userId ?? ''),
    queryFn: async () => {
      if (hasAnsweredPrompt(userId as string)) return false;
      const permission = await getPermission();
      return permission.status !== 'granted' && permission.canAskAgain;
    },
    enabled: active,
    staleTime: Infinity,
    retry: false,
  });
  return { needed: query.data === true, isChecking: active && query.isPending };
}

/** The two answers of the prompt screen. Both remember the choice and close the prompt. */
export function usePromptAnswer() {
  const queryClient = useQueryClient();
  const userId = useUserId() ?? '';
  const register = useRegisterToken();

  const close = useCallback(() => {
    markPromptAnswered(userId);
    queryClient.setQueryData(pushPromptKey(userId), false);
  }, [queryClient, userId]);

  const enable = useCallback(async () => {
    try {
      const permission = await requestPermission();
      if (permission.status === 'granted') {
        await setPushEnabled(true);
        queryClient.setQueryData(pushEnabledKey(userId), true);
        await register();
      }
    } catch {
      // Push problems never block the user.
    }
    void queryClient.invalidateQueries({ queryKey: pushPermissionKey });
    close();
  }, [close, queryClient, register, userId]);

  return { enable, later: close };
}

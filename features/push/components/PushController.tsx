import { useQueryClient } from '@tanstack/react-query';
import type { NotificationResponse } from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { invalidateForNotification, notificationTarget } from '../navigation';
import { getNotifications } from '../notifications';
import { usePushRegistration } from '../hooks';

/**
 * Renders nothing. Keeps the token registered, refreshes data when a push arrives while the app
 * is open, and opens the right screen when a notification is tapped (running or closed app).
 * `ready`: the signed-in area is on screen, so navigating is allowed (the route guards still decide).
 */
export function PushController({
  ready,
  signedIn,
  role,
}: {
  ready: boolean;
  signedIn: boolean;
  role: string | null | undefined;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const readyRef = useRef(ready);
  const roleRef = useRef(role);
  readyRef.current = ready;
  roleRef.current = role;

  usePushRegistration({ enabled: signedIn });

  useEffect(() => {
    const Notifications = getNotifications();
    if (!Notifications) return; // Expo Go: no push
    const open = (response: NotificationResponse) => {
      if (!readyRef.current) return;
      const target = notificationTarget(response.notification.request.content.data, roleRef.current);
      Notifications.clearLastNotificationResponse();
      if (target) router.push(target);
    };

    const received = Notifications.addNotificationReceivedListener((notification) =>
      invalidateForNotification(queryClient, notification.request.content.data),
    );
    const tapped = Notifications.addNotificationResponseReceivedListener(open);
    return () => {
      received.remove();
      tapped.remove();
    };
  }, [queryClient, router]);

  // Closed app: the tap that started it is handled once, when the area is ready, then cleared.
  useEffect(() => {
    const Notifications = getNotifications();
    if (!ready || !Notifications) return;
    const last = Notifications.getLastNotificationResponse();
    if (!last) return;
    const target = notificationTarget(last.notification.request.content.data, roleRef.current);
    Notifications.clearLastNotificationResponse();
    if (target) router.push(target);
  }, [ready, router]);

  return null;
}

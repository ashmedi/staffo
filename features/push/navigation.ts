import type { Href, useRouter } from 'expo-router';
import type { QueryClient } from '@tanstack/react-query';

import { invitationKey, invitationsKey as myInvitationsKey, matchContactsKey } from '@/features/invitations/hooks';
import { contactsKey, invitationsKey as requestInvitationsKey, workersKey } from '@/features/matching/hooks';
import { requestKey, requestsKey } from '@/features/requests/hooks';
import { shiftsKey } from '@/features/shifts/hooks';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const WORKER_KINDS = [
  'invitation_received',
  'invitation_withdrawn',
  'request_cancelled',
  'shift_removed',
  'shift_reminder_24h',
  'shift_reminder_2h',
  'invitation_expiring',
];
const EMPLOYER_KINDS = ['invitation_accepted', 'invitation_declined', 'shift_cancelled', 'shift_missing_workers'];

const uuid = (value: unknown): string | null => (typeof value === 'string' && UUID.test(value) ? value : null);

/** Spec 08, section 5.6. `null` means "open home". */
export function notificationTarget(data: unknown, role: string | null | undefined): Href | null {
  if (typeof data !== 'object' || data === null) return null;
  const { kind, match_id, request_id } = data as Record<string, unknown>;

  // Spec 12: the Start tab, with the availability card highlighted.
  if (role === 'worker' && kind === 'availability_stale') {
    return { pathname: '/', params: { highlight: 'availability' } };
  }
  if (role === 'worker' && typeof kind === 'string' && WORKER_KINDS.includes(kind)) {
    const id = uuid(match_id);
    return id ? `/invitations/${id}` : null;
  }
  if (role === 'employer' && typeof kind === 'string' && EMPLOYER_KINDS.includes(kind)) {
    const id = uuid(request_id);
    return id ? `/requests/${id}` : null;
  }
  return null;
}

/**
 * Opens a notification's screen. The Start tab already exists below the other screens, so it is
 * navigated to (not pushed again); everything else is pushed on top.
 */
export function openNotificationTarget(router: Pick<ReturnType<typeof useRouter>, 'push' | 'navigate'>, target: Href): void {
  if (typeof target === 'object' && target.pathname === '/') router.navigate(target);
  else router.push(target);
}

/** A push arrived while the app is open: refresh everything it can have changed. */
export function invalidateForNotification(queryClient: QueryClient, data: unknown): void {
  const { match_id, request_id } = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  const matchId = uuid(match_id);
  const requestId = uuid(request_id);

  void queryClient.invalidateQueries({ queryKey: myInvitationsKey });
  void queryClient.invalidateQueries({ queryKey: requestsKey });
  void queryClient.invalidateQueries({ queryKey: shiftsKey });
  if (matchId) {
    void queryClient.invalidateQueries({ queryKey: invitationKey(matchId) });
    void queryClient.invalidateQueries({ queryKey: matchContactsKey(matchId) });
  }
  if (requestId) {
    void queryClient.invalidateQueries({ queryKey: requestKey(requestId) });
    void queryClient.invalidateQueries({
      queryKey: requestInvitationsKey(requestId),
    });
    void queryClient.invalidateQueries({ queryKey: contactsKey(requestId) });
    void queryClient.invalidateQueries({ queryKey: workersKey(requestId) });
  }
}

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSignOut } from '@/features/auth/hooks';

import { getMatchContacts, getMyInvitation, listMyInvitations, respondMatch } from './api';
import { mapInvitationError } from './errors';
import type { MyInvitation } from './schemas';

export const invitationsKey = ['invitations'] as const;
export const invitationKey = (id: string) => ['invitation', id] as const;
export const matchContactsKey = (id: string) => ['matchContacts', id] as const;

/** What is on screen is the truth of the moment: always refetch when it is used again. */
const alwaysFresh = { staleTime: 0 } as const;

/** A rejected request (not found, no longer available, expired session) will not succeed on retry. */
const isRetryable = (error: unknown) => {
  const info = mapInvitationError(error);
  return !info.notFound && !info.hideContact && !info.signOut;
};
const retryOnce = (count: number, error: unknown) => count < 1 && isRetryable(error);

export function useMyInvitations({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({ queryKey: invitationsKey, queryFn: listMyInvitations, enabled, retry: retryOnce, ...alwaysFresh });
}

export function useInvitation(id: string | undefined) {
  return useQuery({
    queryKey: invitationKey(id ?? ''),
    queryFn: () => getMyInvitation(id as string),
    enabled: Boolean(id),
    retry: retryOnce,
    ...alwaysFresh,
  });
}

/**
 * The contact of an accepted match. If the server says it is no longer available (for example the
 * request was cancelled), the invitation is refetched, so the screen shows its real status.
 */
export function useMatchContacts(id: string | undefined, enabled: boolean) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: matchContactsKey(id ?? ''),
    queryFn: async () => {
      try {
        return await getMatchContacts(id as string);
      } catch (error) {
        if (mapInvitationError(error).hideContact) {
          void queryClient.invalidateQueries({ queryKey: invitationKey(id as string) });
          void queryClient.invalidateQueries({ queryKey: invitationsKey });
        }
        throw error;
      }
    },
    enabled: Boolean(id) && enabled,
    retry: retryOnce,
    ...alwaysFresh,
  });
}

/** Accept or decline. Both answers are final. */
export function useRespondMatch() {
  const queryClient = useQueryClient();
  const signOut = useSignOut();

  return useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) => respondMatch(id, accept),
    onSuccess: async (_data, { id, accept }) => {
      if (accept) {
        // Show the accepted view at once; the refetch below confirms it.
        queryClient.setQueryData<MyInvitation | null>(invitationKey(id), (old) =>
          old ? { ...old, status: 'accepted' } : old,
        );
        await queryClient.invalidateQueries({ queryKey: matchContactsKey(id) });
      }
    },
    onError: (error) => {
      if (mapInvitationError(error).signOut) signOut.mutate();
    },
    // Whatever the result, the status may have changed (expired, filled, cancelled...).
    onSettled: (_data, _error, { id }) =>
      Promise.all([
        // An accepted invitation is a new shift.
        queryClient.invalidateQueries({ queryKey: ['shifts'] }),
        queryClient.invalidateQueries({ queryKey: invitationsKey }),
        queryClient.invalidateQueries({ queryKey: invitationKey(id) }),
      ]),
  });
}

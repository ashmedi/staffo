import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSignOut } from '@/features/auth/hooks';
import { myCompanyKey } from '@/features/employer/hooks';
import { requestKey } from '@/features/requests/hooks';

import {
  dismissWorker,
  inviteWorker,
  listRequestContacts,
  listRequestInvitations,
  searchWorkers,
  withdrawInvitation,
} from './api';
import { mapMatchingError } from './errors';
import type { SearchWorker } from './schemas';

export const workersKey = (requestId: string) => ['request', requestId, 'workers'] as const;
export const invitationsKey = (requestId: string) => ['request', requestId, 'invitations'] as const;
export const contactsKey = (requestId: string) => ['request', requestId, 'contacts'] as const;

/** A rejected search (for example `not_open`) will not succeed on retry. */
const isRetryable = (error: unknown) => {
  const info = mapMatchingError(error);
  return !info.notOpen && !info.notFound && !info.signOut && !info.refetchCompany;
};

export function useSearchWorkers(requestId: string | undefined) {
  return useQuery({
    queryKey: workersKey(requestId ?? ''),
    queryFn: () => searchWorkers(requestId as string),
    enabled: Boolean(requestId),
    retry: (count, error) => count < 1 && isRetryable(error),
  });
}

export function useRequestInvitations(requestId: string | undefined) {
  return useQuery({
    queryKey: invitationsKey(requestId ?? ''),
    queryFn: () => listRequestInvitations(requestId as string),
    enabled: Boolean(requestId),
    retry: (count, error) => count < 1 && isRetryable(error),
  });
}

/** Contacts of the workers who accepted; fetched together with the invitations, always refetched on use. */
export function useRequestContacts(requestId: string | undefined) {
  return useQuery({
    queryKey: contactsKey(requestId ?? ''),
    queryFn: () => listRequestContacts(requestId as string),
    enabled: Boolean(requestId),
    retry: (count, error) => count < 1 && isRetryable(error),
    staleTime: 0,
  });
}

/** Side effects shared by the mutations: sign out, refresh the company, refetch what the error says. */
function useErrorHandler(requestId: string) {
  const queryClient = useQueryClient();
  const signOut = useSignOut();

  return async (error: unknown) => {
    const info = mapMatchingError(error);
    if (info.signOut) signOut.mutate();
    else if (info.refetchCompany) await queryClient.invalidateQueries({ queryKey: myCompanyKey });
    if (info.refetchWorkers || info.notOpen) await queryClient.invalidateQueries({ queryKey: workersKey(requestId) });
    if (info.refetchInvitations) await queryClient.invalidateQueries({ queryKey: invitationsKey(requestId) });
    if (info.notOpen) await queryClient.invalidateQueries({ queryKey: requestKey(requestId) });
  };
}

/** Success: the worker leaves the workers cache and the invitation shows up in the invitations. */
export function useInviteWorker(requestId: string) {
  const queryClient = useQueryClient();
  const onError = useErrorHandler(requestId);

  return useMutation({
    mutationFn: (workerId: string) => inviteWorker(requestId, workerId),
    onSuccess: (_matchId, workerId) => {
      queryClient.setQueryData<SearchWorker[]>(workersKey(requestId), (list) =>
        list?.filter((w) => w.worker_id !== workerId),
      );
      return queryClient.invalidateQueries({ queryKey: invitationsKey(requestId) });
    },
    onError,
  });
}

/** Optimistic: the worker leaves the list at once and comes back if the request fails. */
export function useDismissWorker(requestId: string) {
  const queryClient = useQueryClient();
  const onError = useErrorHandler(requestId);

  return useMutation({
    mutationFn: (workerId: string) => dismissWorker(requestId, workerId),
    onMutate: async (workerId) => {
      await queryClient.cancelQueries({ queryKey: workersKey(requestId) });
      const previous = queryClient.getQueryData<SearchWorker[]>(workersKey(requestId));
      queryClient.setQueryData<SearchWorker[]>(workersKey(requestId), (list) =>
        list?.filter((w) => w.worker_id !== workerId),
      );
      return { previous };
    },
    onError: async (error, _workerId, context) => {
      if (context?.previous) queryClient.setQueryData(workersKey(requestId), context.previous);
      await onError(error);
    },
  });
}

export function useWithdrawInvitation(requestId: string) {
  const queryClient = useQueryClient();
  const onError = useErrorHandler(requestId);

  return useMutation({
    mutationFn: withdrawInvitation,
    // Whatever the result, the invitation may have changed.
    onSettled: () => queryClient.invalidateQueries({ queryKey: invitationsKey(requestId) }),
    onError,
  });
}

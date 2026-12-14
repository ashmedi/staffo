import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSignOut } from '@/features/auth/hooks';
import { myCompanyKey } from '@/features/employer/hooks';

import { cancelRequest, createRequest, getMyRequest, listMyRequests, markRequestFilled } from './api';
import { mapRequestError } from './errors';

export const requestsKey = ['requests'] as const;
export const requestKey = (id: string) => ['request', id] as const;

export function useMyRequests({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({ queryKey: requestsKey, queryFn: listMyRequests, enabled });
}

export function useMyRequest(id: string | undefined) {
  return useQuery({
    queryKey: requestKey(id ?? ''),
    queryFn: () => getMyRequest(id as string),
    enabled: Boolean(id),
  });
}

function useRequestMutationHandlers() {
  const queryClient = useQueryClient();
  const signOut = useSignOut();

  return {
    // Invalidated after every mutation, whatever the result (the status may have changed).
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: requestsKey }),
        queryClient.invalidateQueries({ queryKey: ['request'] }),
        // The employer's upcoming shifts follow the request's status.
        queryClient.invalidateQueries({ queryKey: ['shifts'] }),
      ]),
    onError: async (error: unknown) => {
      const info = mapRequestError(error);
      if (info.signOut) signOut.mutate();
      // Not verified (any more): the refreshed company lets the route guard take over.
      else if (info.refetchCompany) await queryClient.invalidateQueries({ queryKey: myCompanyKey });
    },
  };
}

export function useCreateRequest() {
  return useMutation({ mutationFn: createRequest, ...useRequestMutationHandlers() });
}

export function useCancelRequest() {
  return useMutation({ mutationFn: cancelRequest, ...useRequestMutationHandlers() });
}

export function useMarkRequestFilled() {
  return useMutation({ mutationFn: markRequestFilled, ...useRequestMutationHandlers() });
}

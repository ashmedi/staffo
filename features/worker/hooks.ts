import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession, useSignOut } from '@/features/auth/hooks';

import { confirmAvailability, getMyWorkerProfile, saveWorkerProfile, setVisibility } from './api';
import { mapWorkerError } from './errors';
import type { WorkerProfileResponse } from './schemas';

export const workerProfileKey = ['workerProfile'] as const;

export function useMyWorkerProfile({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({ queryKey: workerProfileKey, queryFn: getMyWorkerProfile, enabled });
}

/** Signs the user out when the backend says the session is gone. */
function useSessionErrorHandler() {
  const signOut = useSignOut();
  return (error: unknown) => {
    if (mapWorkerError(error).signOut) signOut.mutate();
  };
}

export function useSaveWorkerProfile() {
  const queryClient = useQueryClient();
  const onSessionError = useSessionErrorHandler();
  return useMutation({
    mutationFn: saveWorkerProfile,
    // Returned so the mutation stays pending until the profile is refetched;
    // the route guard then moves the user on. No manual navigation.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: workerProfileKey }),
    onError: onSessionError,
  });
}

export function useConfirmAvailability() {
  const queryClient = useQueryClient();
  const onSessionError = useSessionErrorHandler();
  return useMutation({
    mutationFn: confirmAvailability,
    onSettled: () => queryClient.invalidateQueries({ queryKey: workerProfileKey }),
    onError: onSessionError,
  });
}

/** Optimistic: the switch moves at once and rolls back when the request fails. */
export function useSetVisibility() {
  const queryClient = useQueryClient();
  const { session } = useSession();
  const onSessionError = useSessionErrorHandler();
  const userId = session?.user.id ?? '';

  return useMutation({
    mutationFn: (isVisible: boolean) => setVisibility(userId, isVisible),
    onMutate: async (isVisible) => {
      await queryClient.cancelQueries({ queryKey: workerProfileKey });
      const previous = queryClient.getQueryData<WorkerProfileResponse | null>(workerProfileKey);
      queryClient.setQueryData<WorkerProfileResponse | null>(workerProfileKey, (old) =>
        old ? { ...old, is_visible: isVisible } : old,
      );
      return { previous };
    },
    onError: (error, _isVisible, context) => {
      queryClient.setQueryData(workerProfileKey, context?.previous);
      onSessionError(error);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: workerProfileKey }),
  });
}

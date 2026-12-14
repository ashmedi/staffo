import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSignOut } from '@/features/auth/hooks';

import { cancelShift, listMyShifts, listUpcomingShifts } from './api';
import { mapShiftError } from './errors';
import type { CancelReason, ShiftScope } from './schemas';

/** Prefix of every shifts query. */
export const shiftsKey = ['shifts'] as const;
export const myShiftsKey = (scope: ShiftScope) => ['shifts', 'mine', scope] as const;
export const upcomingShiftsKey = ['shifts', 'company'] as const;

const retryOnce = (count: number, error: unknown) => count < 1 && !mapShiftError(error).signOut;

export function useMyShifts(scope: ShiftScope) {
  // What is on screen is the truth of the moment: always refetch when it is used again.
  return useQuery({ queryKey: myShiftsKey(scope), queryFn: () => listMyShifts(scope), retry: retryOnce, staleTime: 0 });
}

export function useUpcomingShifts() {
  return useQuery({ queryKey: upcomingShiftsKey, queryFn: listUpcomingShifts, retry: retryOnce, staleTime: 0 });
}

export function useCancelShift() {
  const queryClient = useQueryClient();
  const signOut = useSignOut();

  return useMutation({
    mutationFn: ({ matchId, reason, note }: { matchId: string; reason: CancelReason; note: string }) =>
      cancelShift(matchId, reason, note),
    onError: (error) => {
      if (mapShiftError(error).signOut) signOut.mutate();
    },
    // Whatever the result, the shift may have changed. `request` also covers invitations, contacts and workers.
    onSettled: (_data, error, { matchId }) => {
      // The phone numbers are no longer ours to keep.
      if (!error) queryClient.removeQueries({ queryKey: ['matchContacts', matchId] });
      return Promise.all(
        [shiftsKey, ['invitations'], ['invitation'], ['requests'], ['request']].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
}

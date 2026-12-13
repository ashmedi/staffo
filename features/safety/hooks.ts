import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { useSignOut } from '@/features/auth/hooks';
import { invitationsKey as myInvitationsKey } from '@/features/invitations/hooks';

import { blockCompany, blockWorker, listMyBlocks, reportCompany, reportWorker, unblockCompany, unblockWorker } from './api';
import { mapSafetyError } from './errors';
import type { Block, ReportReason, SafetyTarget } from './schemas';

export const blocksKey = ['blocks'] as const;

/** A block or an unblock changes searches, invitations and the invitation screens. */
function invalidateAfterBlock(queryClient: QueryClient) {
  return Promise.all(
    [blocksKey, ['request'], myInvitationsKey, ['invitation']].map((queryKey) =>
      queryClient.invalidateQueries({ queryKey }),
    ),
  );
}

/** Signs out on a dead session; refreshes the lists when the target is gone. */
function useSafetyErrorHandler() {
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  return (error: unknown) => {
    const info = mapSafetyError(error);
    if (info.signOut) signOut.mutate();
    if (info.notFound) void invalidateAfterBlock(queryClient);
  };
}

export function useMyBlocks() {
  return useQuery({ queryKey: blocksKey, queryFn: listMyBlocks, staleTime: 0 });
}

export function useBlock() {
  const queryClient = useQueryClient();
  const onError = useSafetyErrorHandler();
  return useMutation({
    mutationFn: (target: SafetyTarget) =>
      target.type === 'worker' ? blockWorker(target.id) : blockCompany(target.matchId),
    onSuccess: () => invalidateAfterBlock(queryClient),
    onError,
  });
}

export function useUnblock() {
  const queryClient = useQueryClient();
  const onError = useSafetyErrorHandler();
  return useMutation({
    mutationFn: (block: Block) => (block.kind === 'worker' ? unblockWorker(block.id) : unblockCompany(block.id)),
    onSuccess: () => invalidateAfterBlock(queryClient),
    onError,
  });
}

export function useReport() {
  const onError = useSafetyErrorHandler();
  return useMutation({
    mutationFn: ({ target, reason, details }: { target: SafetyTarget; reason: ReportReason; details: string }) =>
      target.type === 'worker'
        ? reportWorker(target.id, reason, details)
        : reportCompany(target.matchId, reason, details),
    onError,
  });
}

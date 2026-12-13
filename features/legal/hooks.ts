import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSession } from '@/features/auth/hooks';
import { LEGAL_VERSION } from '@/lib/legal';

import { acceptLegal, getLegalAcceptance } from './api';

export const legalKey = (userId: string) => ['legalAcceptance', userId, LEGAL_VERSION] as const;

export function useLegalAcceptance({ enabled }: { enabled: boolean }) {
  const userId = useSession().session?.user.id;
  return useQuery({
    queryKey: legalKey(userId ?? ''),
    queryFn: () => getLegalAcceptance(userId as string),
    enabled: enabled && Boolean(userId),
    // Only the app's own "Accept" changes it during a session.
    staleTime: Infinity,
  });
}

export function useAcceptLegal() {
  const queryClient = useQueryClient();
  const userId = useSession().session?.user.id ?? '';
  return useMutation({
    mutationFn: acceptLegal,
    onSuccess: () => queryClient.setQueryData(legalKey(userId), true),
  });
}

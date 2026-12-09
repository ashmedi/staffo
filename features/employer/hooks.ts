import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useSignOut } from '@/features/auth/hooks';

import { getMyCompany, registerCompany, updateMyCompany } from './api';
import { mapEmployerError } from './errors';

export const myCompanyKey = ['myCompany'] as const;

export function useMyCompany({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({ queryKey: myCompanyKey, queryFn: getMyCompany, enabled });
}

function useErrorHandler() {
  const queryClient = useQueryClient();
  const signOut = useSignOut();
  return async (error: unknown) => {
    const info = mapEmployerError(error);
    if (info.signOut) signOut.mutate();
    // The company already exists: the refreshed query lets the route guard take over.
    else if (info.refetchCompany) await queryClient.invalidateQueries({ queryKey: myCompanyKey });
  };
}

export function useRegisterCompany() {
  const queryClient = useQueryClient();
  const onError = useErrorHandler();
  return useMutation({
    mutationFn: registerCompany,
    // Returned so the mutation stays pending until the company is refetched;
    // the route guard then moves the user on. No manual navigation.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: myCompanyKey }),
    onError,
  });
}

export function useUpdateMyCompany() {
  const queryClient = useQueryClient();
  const onError = useErrorHandler();
  return useMutation({
    mutationFn: updateMyCompany,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: myCompanyKey }),
    onError,
  });
}

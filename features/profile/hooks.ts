import { useQuery } from '@tanstack/react-query';

import { getProfile } from './api';

export const profileKeys = {
  detail: (userId: string) => ['profile', userId] as const,
};

export function useProfile(userId: string | undefined) {
  return useQuery({
    queryKey: profileKeys.detail(userId ?? ''),
    queryFn: () => getProfile(userId as string),
    enabled: Boolean(userId),
  });
}

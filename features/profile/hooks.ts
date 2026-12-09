import { useQuery } from '@tanstack/react-query';

import { useSession } from '@/features/auth/hooks';

import { getMyProfile } from './api';

/** The one query key for the profile. */
export const profileKeys = {
  detail: (userId: string) => ['profile', userId] as const,
};

export function useMyProfile() {
  const { session } = useSession();
  const userId = session?.user.id;
  return useQuery({
    queryKey: profileKeys.detail(userId ?? ''),
    queryFn: () => getMyProfile(userId as string),
    enabled: Boolean(userId),
  });
}

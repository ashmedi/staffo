import { useMutation, useQueryClient } from '@tanstack/react-query';

import { profileKeys } from '@/features/profile/hooks';
import { useSession, useSignOut } from '@/features/auth/hooks';

import { completeOnboarding } from './api';
import { mapOnboardingError } from './errors';
import type { Role } from './schemas';

export function useCompleteOnboarding() {
  const queryClient = useQueryClient();
  const { session } = useSession();
  const signOut = useSignOut();
  const userId = session?.user.id ?? '';

  const refetchProfile = () => queryClient.invalidateQueries({ queryKey: profileKeys.detail(userId) });

  return useMutation({
    mutationFn: (role: Role) => completeOnboarding(role),
    // Returned so the mutation stays pending until the profile has the new role;
    // the route guard then moves the user to the app. No manual navigation.
    onSuccess: refetchProfile,
    onError: async (error) => {
      const kind = mapOnboardingError(error);
      if (kind === 'unauthenticated') signOut.mutate();
      // If the role is already set, the refreshed profile lets the guard take over.
      else if (kind === 'roleSet') await refetchProfile();
    },
  });
}

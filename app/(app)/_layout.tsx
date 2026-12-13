import { Stack } from 'expo-router';

import { useMyProfile } from '@/features/profile/hooks';

/** Role-specific screens are protected: other roles are redirected to home (deep link, back navigation). */
export default function AppLayout() {
  const role = useMyProfile().data?.role;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="settings" />
      <Stack.Screen name="help" />
      <Stack.Screen name="blocked" />
      <Stack.Protected guard={role === 'worker'}>
        <Stack.Screen name="profile/edit" />
        <Stack.Screen name="invitations/[id]" />
        <Stack.Screen name="photo" />
      </Stack.Protected>
      <Stack.Protected guard={role === 'employer'}>
        <Stack.Screen name="company/edit" />
        <Stack.Screen name="requests/new" />
        <Stack.Screen name="requests/[id]/index" />
        <Stack.Screen name="requests/[id]/workers" />
      </Stack.Protected>
    </Stack>
  );
}

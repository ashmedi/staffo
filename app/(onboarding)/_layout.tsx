import { Stack } from 'expo-router';

export const unstable_settings = { anchor: 'role' };

export default function OnboardingLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="role" />
      <Stack.Screen name="consents" />
      <Stack.Screen name="legal/[doc]" />
    </Stack>
  );
}

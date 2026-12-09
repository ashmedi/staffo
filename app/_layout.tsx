import '../global.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { useLocales } from 'expo-localization';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AuthProvider } from '@/features/auth/AuthProvider';
import { useSession } from '@/features/auth/hooks';
import { resolveArea } from '@/features/auth/resolveArea';
import { ProfileErrorView } from '@/features/profile/components/ProfileErrorView';
import { useMyCompany } from '@/features/employer/hooks';
import { useMyProfile } from '@/features/profile/hooks';
import { useMyWorkerProfile } from '@/features/worker/hooks';
// Importing i18n also initialises it.
import i18n, { resolveLanguage } from '@/i18n';
import { queryClient } from '@/lib/queryClient';

export { ErrorBoundary } from 'expo-router';

// Keep the native splash screen until the stored session has been read,
// so signed-in users never see a flash of the login screen.
void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <LanguageSync />
        <RootNavigator />
        <StatusBar style="dark" />
      </AuthProvider>
    </QueryClientProvider>
  );
}

function RootNavigator() {
  const { session, isLoading } = useSession();
  const profile = useMyProfile();
  // The worker profile is loaded only for workers.
  const isWorker = profile.data?.role === 'worker';
  const workerProfile = useMyWorkerProfile({ enabled: isWorker });
  // The company is loaded only for employers.
  const isEmployer = profile.data?.role === 'employer';
  const company = useMyCompany({ enabled: isEmployer });
  const area = isLoading
    ? 'loading'
    : resolveArea(
        session,
        { isPending: profile.isPending, isError: profile.isError, data: profile.data },
        { isPending: workerProfile.isPending, isError: workerProfile.isError, data: workerProfile.data },
        { isPending: company.isPending, isError: company.isError, data: company.data },
      );

  // The splash screen doubles as the neutral loading view (session and profile).
  useEffect(() => {
    if (area !== 'loading') void SplashScreen.hideAsync();
  }, [area]);

  if (area === 'loading') return null;
  if (area === 'profile-error') {
    return (
      <ProfileErrorView
        onRetry={() => {
          void profile.refetch();
          if (isWorker) void workerProfile.refetch();
          if (isEmployer) void company.refetch();
        }}
        retrying={profile.isFetching || workerProfile.isFetching || company.isFetching}
      />
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={area === 'app'}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
      <Stack.Protected guard={area === 'onboarding'}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={area === 'worker-setup'}>
        <Stack.Screen name="(worker-setup)" />
      </Stack.Protected>
      <Stack.Protected guard={area === 'employer-setup'}>
        <Stack.Screen name="(employer-setup)" />
      </Stack.Protected>
      <Stack.Protected guard={area === 'awaiting-verification'}>
        <Stack.Screen name="(awaiting-verification)" />
      </Stack.Protected>
      <Stack.Protected guard={area === 'auth'}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
    </Stack>
  );
}

/** Follows the device language while the app is running (Android does not restart on change). */
function LanguageSync() {
  const locales = useLocales();
  const language = resolveLanguage(locales[0]?.languageCode);

  useEffect(() => {
    if (i18n.language !== language) void i18n.changeLanguage(language);
  }, [language]);

  return null;
}

import '../global.css';

import { QueryClientProvider } from '@tanstack/react-query';
import { useLocales } from 'expo-localization';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';

import { AuthProvider } from '@/features/auth/AuthProvider';
import { useSession, useSignOutOnSessionError } from '@/features/auth/hooks';
import { resolveArea } from '@/features/auth/resolveArea';
import { ProfileErrorView } from '@/features/profile/components/ProfileErrorView';
import { useMyCompany } from '@/features/employer/hooks';
import { useLegalAcceptance } from '@/features/legal/hooks';
import { useMyProfile } from '@/features/profile/hooks';
import { PushController } from '@/features/push/components/PushController';
import { usePushPrompt } from '@/features/push/hooks';
import { initPush } from '@/features/push/setup';
import { useMyWorkerProfile } from '@/features/worker/hooks';
// Importing i18n also initialises it.
import i18n, { resolveLanguage } from '@/i18n';
import { useSyncLanguage } from '@/features/language/hooks';
import { queryClient } from '@/lib/queryClient';

export { ErrorBoundary } from 'expo-router';

// Keep the native splash screen until the stored session has been read,
// so signed-in users never see a flash of the login screen.
void SplashScreen.preventAutoHideAsync();
initPush();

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
  const { session, isLoading, isRecovering } = useSession();
  useSignOutOnSessionError();
  useSyncLanguage(session?.user.id);
  const profile = useMyProfile();
  // The worker profile is loaded only for workers.
  const isWorker = profile.data?.role === 'worker';
  const workerProfile = useMyWorkerProfile({ enabled: isWorker });
  // The company is loaded only for employers.
  const isEmployer = profile.data?.role === 'employer';
  const company = useMyCompany({ enabled: isEmployer });
  const legal = useLegalAcceptance({ enabled: Boolean(profile.data?.role) });
  const baseArea = isLoading
    ? 'loading'
    : resolveArea(
        session,
        { isPending: profile.isPending, isError: profile.isError, data: profile.data },
        { isPending: workerProfile.isPending, isError: workerProfile.isError, data: workerProfile.data },
        { isPending: company.isPending, isError: company.isError, data: company.data },
        { isPending: legal.isPending, isError: legal.isError, data: legal.data },
        isRecovering,
      );

  // Once, after onboarding (worker profile saved, company registered), the notification prompt comes first.
  const promptCandidate = baseArea === 'app' || baseArea === 'awaiting-verification';
  const prompt = usePushPrompt({ enabled: promptCandidate });
  const area = prompt.isChecking ? 'loading' : promptCandidate && prompt.needed ? 'notifications' : baseArea;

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
          if (profile.data?.role) void legal.refetch();
        }}
        retrying={profile.isFetching || workerProfile.isFetching || company.isFetching || legal.isFetching}
      />
    );
  }

  const signedIn = area !== 'auth' && area !== 'recovery';

  return (
    <>
      <PushController
        ready={area === 'app'}
        signedIn={promptCandidate && area !== 'notifications'}
        signedOut={area === 'auth'}
        role={profile.data?.role}
      />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Protected guard={area === 'notifications'}>
          <Stack.Screen name="(notifications)" />
        </Stack.Protected>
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
        <Stack.Protected guard={area === 'legal-update'}>
          <Stack.Screen name="(legal-update)" />
        </Stack.Protected>
        {/* The reset screen stays mounted while its code has already created a session. */}
        <Stack.Protected guard={area === 'auth' || area === 'recovery'}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>
        <Stack.Protected guard={signedIn}>
          <Stack.Screen name="delete-account" />
        </Stack.Protected>
        <Stack.Screen name="legal/[doc]" />
        <Stack.Screen name="goodbye" />
      </Stack>
    </>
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

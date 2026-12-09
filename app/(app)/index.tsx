import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Button, Logo, Screen, Text } from '@/components/ui';
import { mapAuthError } from '@/features/auth/errors';
import { useSignOut } from '@/features/auth/hooks';
import { useMyProfile } from '@/features/profile/hooks';
import { WorkerHome } from '@/features/worker/components/WorkerHome';
import { colors } from '@/theme/tokens';

export default function HomeScreen() {
  const { t } = useTranslation();
  const profile = useMyProfile();
  const signOut = useSignOut();

  const firstName = profile.data?.first_name?.trim();
  const role = profile.data?.role;


  useEffect(() => {
    if (profile.isSuccess && !firstName) {
      // Expected only if the backend profile trigger did not run. Do not log user data.
      console.warn('[home] Profile row or first_name missing for the signed-in user');
    }
  }, [profile.isSuccess, firstName]);

  // Workers get the profile summary (spec 03); employers keep the placeholder until iteration 4.
  if (role === 'worker') return <WorkerHome firstName={firstName} role={role} />;

  return (
    <Screen scroll={false}>
      <Logo />
      <View className="flex-1 justify-center">
        {profile.isPending ? (
          <ActivityIndicator color={colors.primary} accessibilityLabel={t('common.loading')} />
        ) : (
          <Text variant="title" testID="home-greeting">
            {firstName ? t('home.greeting', { name: firstName }) : t('home.greetingFallback')}
          </Text>
        )}
        {role ? (
          <Text variant="caption" className="mt-1" testID="home-role">
            {t(`home.role.${role}`)}
          </Text>
        ) : null}
        {profile.isError ? (
          <View className="mt-4">
            <Text variant="error">{t(mapAuthError(profile.error))}</Text>
            <Button
              variant="ghost"
              title={t('common.retry')}
              onPress={() => void profile.refetch()}
              className="mt-2 self-start"
            />
          </View>
        ) : (
          <Text variant="caption" className="mt-2">
            {t('home.subtitle')}
          </Text>
        )}
      </View>
      {signOut.isError ? (
        <Text variant="error" className="mb-2">
          {t(mapAuthError(signOut.error))}
        </Text>
      ) : null}
      <Button
        testID="home-sign-out"
        variant="secondary"
        title={t('home.signOut')}
        loading={signOut.isPending}
        onPress={() => signOut.mutate()}
      />
    </Screen>
  );
}

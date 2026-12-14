import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { useSignOut } from '@/features/auth/hooks';

/** Settings, help and sign out, at the bottom of Profil and Firma. */
export function AccountMenu() {
  const { t } = useTranslation();
  const router = useRouter();
  const signOut = useSignOut();

  return (
    <View className="mt-8">
      <Button
        testID="open-settings"
        variant="secondary"
        title={t('notifications.settings.title')}
        onPress={() => router.push('/settings')}
        className="mb-2"
      />
      <Button testID="open-help" variant="secondary" title={t('help.title')} onPress={() => router.push('/help')} />
      {signOut.isError ? (
        <Text variant="error" className="mt-2">
          {t('common.errors.unknown')}
        </Text>
      ) : null}
      <Button
        testID="home-sign-out"
        variant="ghost"
        title={t('home.signOut')}
        loading={signOut.isPending}
        onPress={() => signOut.mutate()}
        className="mt-4"
      />
    </View>
  );
}

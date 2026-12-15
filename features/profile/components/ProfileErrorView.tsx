import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { useSignOut } from '@/features/auth/hooks';

/** Shown when a signed-in user's profile is missing or cannot be loaded. */
export function ProfileErrorView({ onRetry, retrying }: { onRetry: () => void; retrying: boolean }) {
  const { t } = useTranslation();
  const signOut = useSignOut();
  return (
    <Screen logo scroll={false} centered>
      <View testID="profile-error">
        <Text variant="title">{t('profile.error.title')}</Text>
        <Text variant="caption" className="mb-6 mt-2">
          {t('profile.error.body')}
        </Text>
        <Button testID="profile-retry" title={t('common.retry')} loading={retrying} onPress={onRetry} className="mb-2" />
        <Button
          testID="profile-sign-out"
          variant="secondary"
          title={t('home.signOut')}
          loading={signOut.isPending}
          onPress={() => signOut.mutate()}
        />
      </View>
    </Screen>
  );
}

import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button, Screen, Text } from '@/components/ui';

export default function GoodbyeScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Screen logo centered>
      <Text variant="title" className="mb-6" testID="goodbye-title">
        {t('account.delete.done')}
      </Text>
      <Button testID="goodbye-login" title={t('auth.register.goToLogin')} onPress={() => router.replace('/login')} />
    </Screen>
  );
}

import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Screen, Text } from '@/components/ui';
import { ResetPasswordForm } from '@/features/account/components/ResetPasswordForm';

export default function ResetPasswordScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { email } = useLocalSearchParams<{ email?: string }>();

  if (!email) return <Redirect href="/forgot-password" />;

  return (
    <Screen logo>
      <View className="mb-8">
        <Text variant="title">
          {t('account.forgot.title')}
        </Text>
        <Text variant="caption" className="mt-1" testID="reset-sent">
          {t('account.forgot.sent')}
        </Text>
      </View>
      <ResetPasswordForm email={email} onCancel={() => router.replace('/login')} />
    </Screen>
  );
}

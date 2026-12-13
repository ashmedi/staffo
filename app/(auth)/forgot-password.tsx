import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Logo, Screen, Text } from '@/components/ui';
import { ForgotPasswordForm } from '@/features/account/components/ForgotPasswordForm';

export default function ForgotPasswordScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <Screen centered>
      <View className="mb-8">
        <Logo />
        <Text variant="title" className="mt-6">
          {t('account.forgot.title')}
        </Text>
        <Text variant="caption" className="mt-1">
          {t('account.forgot.body')}
        </Text>
      </View>
      <ForgotPasswordForm onSent={(email) => router.replace({ pathname: '/reset-password', params: { email } })} />
      <Button
        testID="forgot-back"
        variant="ghost"
        title={t('auth.register.goToLogin')}
        onPress={() => router.replace('/login')}
        className="mt-2"
      />
    </Screen>
  );
}

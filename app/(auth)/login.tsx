import { Link, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Logo, Screen, Text } from '@/components/ui';
import { LoginForm } from '@/features/auth/components/LoginForm';
import { LegalLinks } from '@/features/legal/components/LegalLinks';

export default function LoginScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <Screen centered>
      <View className="mb-8">
        <Logo />
        <Text variant="title" className="mt-6">
          {t('auth.login.title')}
        </Text>
        <Text variant="caption" className="mt-1">
          {t('auth.login.subtitle')}
        </Text>
      </View>

      <LoginForm
        onUnconfirmed={(email) => router.replace({ pathname: '/verify-email', params: { email } })}
      />

      <Button
        testID="go-to-forgot"
        variant="ghost"
        title={t('account.forgot.link')}
        onPress={() => router.push('/forgot-password')}
        className="mt-2"
      />

      <View className="mt-4 flex-row flex-wrap items-center justify-center">
        <Text variant="caption">{t('auth.login.noAccount')} </Text>
        <Link href="/register" replace asChild>
          <Text
            testID="go-to-register"
            accessibilityRole="link"
            className="min-h-touch py-3 text-sm font-semibold text-text underline"
          >
            {t('auth.login.goToRegister')}
          </Text>
        </Link>
      </View>
      <LegalLinks testIdPrefix="login-legal" />
    </Screen>
  );
}

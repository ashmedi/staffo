import { Link, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Logo, Screen, Text } from '@/components/ui';
import { RegisterForm } from '@/features/auth/components/RegisterForm';
import { LegalLinks } from '@/features/legal/components/LegalLinks';

export default function RegisterScreen() {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <Screen centered>
      <View className="mb-8">
        <Logo />
        <Text variant="title" className="mt-6">
          {t('auth.register.title')}
        </Text>
        <Text variant="caption" className="mt-1">
          {t('auth.register.subtitle')}
        </Text>
      </View>

      <RegisterForm
        onConfirmationRequired={(email) => router.replace({ pathname: '/verify-email', params: { email } })}
      />

      <View className="mt-6 flex-row flex-wrap items-center justify-center">
        <Text variant="caption">{t('auth.register.haveAccount')} </Text>
        <Link href="/login" replace asChild>
          <Text
            testID="go-to-login"
            accessibilityRole="link"
            className="min-h-touch py-3 text-sm font-semibold text-text underline"
          >
            {t('auth.register.goToLogin')}
          </Text>
        </Link>
      </View>
      <LegalLinks testIdPrefix="register-legal" />
    </Screen>
  );
}

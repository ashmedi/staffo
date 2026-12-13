import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Logo, Screen, Text } from '@/components/ui';
import { VerifyEmailForm } from '@/features/account/components/VerifyEmailForm';

export default function VerifyEmailScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  // The address only: the password is never passed between screens.
  const { email } = useLocalSearchParams<{ email?: string }>();

  if (!email) return <Redirect href="/login" />;

  return (
    <Screen centered>
      <View className="mb-8">
        <Logo />
        <Text variant="title" className="mt-6">
          {t('account.verify.title')}
        </Text>
        <Text variant="caption" className="mt-1">
          {t('account.verify.body', { email })}
        </Text>
      </View>

      <VerifyEmailForm
        email={email}
        onChangeEmail={() => router.replace('/register')}
        onSignIn={() => router.replace('/login')}
      />
    </Screen>
  );
}

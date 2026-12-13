import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Platform, View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { SUPPORT_EMAIL } from '@/lib/config';

const questions = ['visibility', 'verification', 'phone', 'expiry'] as const;

/** The mail carries the app version and platform only: nothing that identifies the user. */
export function supportMailUrl(subject: string, version: string, platform: string): string {
  const body = `\n\n---\nStaffo ${version}, ${platform}`;
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

export function Help() {
  const { t } = useTranslation();
  const router = useRouter();
  const [mailFailed, setMailFailed] = useState(false);

  const contact = () => {
    setMailFailed(false);
    Linking.openURL(
      supportMailUrl(t('help.subject'), Constants.expoConfig?.version ?? '', `${Platform.OS} ${Platform.Version}`),
    ).catch(() => setMailFailed(true));
  };

  return (
    <Screen>
      <Button testID="help-back" variant="ghost" title={t('common.back')} onPress={() => router.back()} className="self-start" />
      <Text variant="title" className="mb-4">
        {t('help.title')}
      </Text>
      {questions.map((q) => (
        <View key={q} className="mb-4">
          <Text variant="heading">{t(`help.faq.${q}.question`)}</Text>
          <Text className="mt-1">{t(`help.faq.${q}.answer`)}</Text>
        </View>
      ))}
      <Button testID="help-contact" title={t('help.contact')} onPress={contact} />
      {mailFailed ? (
        <Text variant="error" className="mt-2" testID="help-mail-failed">
          {t('help.mailFailed', { email: SUPPORT_EMAIL })}
        </Text>
      ) : null}
    </Screen>
  );
}

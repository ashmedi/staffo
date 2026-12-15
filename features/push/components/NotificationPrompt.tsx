import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Screen, Text } from '@/components/ui';

import { usePromptAnswer } from '../hooks';

/** Soft prompt shown once after onboarding, before the system permission dialog. */
export function NotificationPrompt() {
  const { t } = useTranslation();
  const { enable, later } = usePromptAnswer();
  const [busy, setBusy] = useState(false);

  const onEnable = async () => {
    if (busy) return;
    setBusy(true);
    await enable();
  };

  return (
    <Screen logo scroll={false} centered>
      <Text variant="title" testID="prompt-title">
        {t('notifications.prompt.title')}
      </Text>
      <Text className="mt-3">{t('notifications.prompt.body')}</Text>
      <Button
        testID="prompt-enable"
        title={t('notifications.prompt.enable')}
        loading={busy}
        onPress={() => void onEnable()}
        className="mt-8"
      />
      <Button
        testID="prompt-later"
        variant="ghost"
        title={t('notifications.prompt.later')}
        disabled={busy}
        onPress={later}
      />
    </Screen>
  );
}

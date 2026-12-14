import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';

import { Button, Screen, Text } from '@/components/ui';

/** `children` are the settings sections. The notifications switch is on Profil / Firma (spec 11). */
export function SettingsScreen({ children }: { children?: ReactNode }) {
  const { t } = useTranslation();
  const router = useRouter();

  return (
    <Screen>
      <Text variant="title" testID="settings-title">
        {t('notifications.settings.title')}
      </Text>

      {children}

      <Button
        testID="settings-back"
        variant="ghost"
        title={t('common.back')}
        onPress={() => router.back()}
        className="mt-8 self-start"
      />
    </Screen>
  );
}

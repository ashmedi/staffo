import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { Text } from '@/components/ui';

/** Gear in the home header (both roles); opens the settings screen. */
export function SettingsButton() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Pressable
      testID="open-settings"
      accessibilityRole="button"
      accessibilityLabel={t('notifications.settings.title')}
      onPress={() => router.push('/settings')}
      className="min-h-touch min-w-touch items-center justify-center rounded-full border border-border bg-surface active:opacity-80"
    >
      <Text className="text-xl text-text">⚙</Text>
    </Pressable>
  );
}

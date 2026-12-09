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
      className="h-11 w-11 items-center justify-center"
    >
      <Text className="text-2xl">⚙</Text>
    </Pressable>
  );
}

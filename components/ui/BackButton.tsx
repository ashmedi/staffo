import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { Pressable } from 'react-native';

import { colors } from '@/theme/tokens';

import { Text } from './Text';

export type BackButtonProps = { onPress: () => void; testID?: string; disabled?: boolean };

/** The "back" link of a screen header. Used through the `back` prop of `Screen`. */
export function BackButton({ onPress, testID, disabled = false }: BackButtonProps) {
  const { t } = useTranslation();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={t('common.back')}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={disabled ? undefined : onPress}
      className={`min-h-touch flex-row items-center pr-4 active:opacity-80 ${disabled ? 'opacity-60' : ''}`}
    >
      <Ionicons name="chevron-back" size={20} color={colors.text} />
      <Text className="font-semibold text-text">{t('common.back')}</Text>
    </Pressable>
  );
}

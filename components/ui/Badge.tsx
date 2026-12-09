import { View } from 'react-native';

import { Text } from './Text';

export type BadgeTone = 'primary' | 'warning';

export type BadgeProps = { label: string; tone?: BadgeTone; testID?: string };

const toneClass: Record<BadgeTone, string> = {
  primary: 'bg-primary',
  warning: 'border border-warning bg-warning/20',
};

const labelClass: Record<BadgeTone, string> = {
  primary: 'text-primary-foreground',
  warning: 'text-text',
};

/** Small status pill (for example "Verified company" or "Awaiting verification"). */
export function Badge({ label, tone = 'primary', testID }: BadgeProps) {
  return (
    <View testID={testID} className={`self-start rounded-full px-3 py-1 ${toneClass[tone]}`}>
      <Text className={`text-xs font-semibold ${labelClass[tone]}`}>{label}</Text>
    </View>
  );
}

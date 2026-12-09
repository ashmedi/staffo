import { View } from 'react-native';

import { Text } from './Text';

export type BadgeTone = 'primary' | 'success' | 'info' | 'warning' | 'neutral';

export type BadgeProps = { label: string; tone?: BadgeTone; testID?: string };

const toneClass: Record<BadgeTone, string> = {
  primary: 'bg-primary',
  success: 'border border-success bg-success/20',
  info: 'border border-info bg-info/20',
  warning: 'border border-warning bg-warning/20',
  neutral: 'border border-border bg-surface',
};

/** Small status pill (for example "Verified company" or "Awaiting verification"). */
export function Badge({ label, tone = 'primary', testID }: BadgeProps) {
  return (
    <View testID={testID} className={`self-start rounded-full px-3 py-1 ${toneClass[tone]}`}>
      <Text className={`text-xs font-semibold ${tone === 'primary' ? 'text-primary-foreground' : 'text-text'}`}>
        {label}
      </Text>
    </View>
  );
}

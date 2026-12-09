import { Switch as RNSwitch, type SwitchProps as RNSwitchProps } from 'react-native';

import { colors } from '@/theme/tokens';

export type SwitchProps = Omit<RNSwitchProps, 'trackColor' | 'thumbColor'> & { accessibilityLabel: string };

export function Switch(props: SwitchProps) {
  return (
    <RNSwitch
      accessibilityRole="switch"
      trackColor={{ false: colors.border, true: colors.primary }}
      thumbColor={colors['primary-foreground']}
      ios_backgroundColor={colors.border}
      {...props}
    />
  );
}

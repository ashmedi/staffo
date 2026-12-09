import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from './Text';

export type CheckboxProps = {
  /** Visible label. May contain a nested tappable <Text> link (it does not toggle the box). */
  label: ReactNode;
  /** Plain-text label for screen readers. */
  accessibilityLabel: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  testID?: string;
  className?: string;
};

export function Checkbox({
  label,
  accessibilityLabel,
  checked,
  onCheckedChange,
  testID,
  className,
}: CheckboxProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ checked }}
      onPress={() => onCheckedChange(!checked)}
      className={`min-h-touch flex-row items-center py-2 active:opacity-80 ${className ?? ''}`}
    >
      <View
        className={`h-6 w-6 items-center justify-center rounded-control border-2 ${
          checked ? 'border-primary bg-primary' : 'border-border bg-background'
        }`}
      >
        {checked ? <Text className="text-xs font-bold text-primary-foreground">✓</Text> : null}
      </View>
      <Text className="ml-3 flex-1">{label}</Text>
    </Pressable>
  );
}

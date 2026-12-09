import { Pressable, type PressableProps } from 'react-native';

import { Text } from './Text';

export type ChipProps = Omit<PressableProps, 'children' | 'onPress'> & {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** `checkbox` for multi select, `radio` for single select. */
  role?: 'checkbox' | 'radio';
  className?: string;
};

export function Chip({ label, selected, onPress, role = 'checkbox', className, ...rest }: ChipProps) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, selected }}
      onPress={onPress}
      className={`min-h-touch min-w-touch items-center justify-center rounded-full border px-4 active:opacity-80 ${
        selected ? 'border-primary bg-primary' : 'border-border bg-background'
      } ${className ?? ''}`}
      {...rest}
    >
      <Text className={`text-sm font-medium ${selected ? 'text-primary-foreground' : 'text-text'}`}>{label}</Text>
    </Pressable>
  );
}

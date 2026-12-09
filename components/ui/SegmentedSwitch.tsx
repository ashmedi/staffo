import { Pressable, View } from 'react-native';

import { Text } from './Text';

export type SegmentOption<T extends string> = { value: T; label: string; testID?: string };

export type SegmentedSwitchProps<T extends string> = {
  options: [SegmentOption<T>, SegmentOption<T>];
  value: T;
  onChange: (value: T) => void;
};

/** Two-option switch (for example Active / Archive). */
export function SegmentedSwitch<T extends string>({ options, value, onChange }: SegmentedSwitchProps<T>) {
  return (
    <View accessibilityRole="tablist" className="flex-row rounded-control bg-surface p-1">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            testID={option.testID}
            accessibilityRole="tab"
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(option.value)}
            className={`min-h-touch flex-1 items-center justify-center rounded-control ${
              selected ? 'bg-background' : ''
            }`}
          >
            <Text className={`text-sm ${selected ? 'font-semibold text-text' : 'text-text-muted'}`}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

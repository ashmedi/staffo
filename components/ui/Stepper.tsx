import { Pressable, View } from 'react-native';

import { Text } from './Text';

export type StepperProps = {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  decrementLabel: string;
  incrementLabel: string;
  error?: string;
  /** Prefix of the test ids: `<id>-minus`, `<id>-plus`, `<id>-value`. */
  testID?: string;
};

export function Stepper({ label, value, min, max, onChange, decrementLabel, incrementLabel, error, testID }: StepperProps) {
  const canDecrement = value > min;
  const canIncrement = value < max;
  const buttonClass = 'min-h-touch min-w-touch items-center justify-center rounded-control border border-border bg-surface';

  return (
    <View className="mb-4">
      <Text className="mb-2 text-sm font-medium text-text">{label}</Text>
      <View className="flex-row items-center" accessibilityRole="adjustable" accessibilityLabel={label} accessibilityValue={{ min, max, now: value }}>
        <Pressable
          testID={testID ? `${testID}-minus` : undefined}
          accessibilityRole="button"
          accessibilityLabel={decrementLabel}
          accessibilityState={{ disabled: !canDecrement }}
          disabled={!canDecrement}
          onPress={() => onChange(value - 1)}
          className={`${buttonClass} ${canDecrement ? '' : 'opacity-40'}`}
        >
          <Text variant="heading">−</Text>
        </Pressable>
        <Text variant="heading" className="min-w-touch text-center" testID={testID ? `${testID}-value` : undefined}>
          {value}
        </Text>
        <Pressable
          testID={testID ? `${testID}-plus` : undefined}
          accessibilityRole="button"
          accessibilityLabel={incrementLabel}
          accessibilityState={{ disabled: !canIncrement }}
          disabled={!canIncrement}
          onPress={() => onChange(value + 1)}
          className={`${buttonClass} ${canIncrement ? '' : 'opacity-40'}`}
        >
          <Text variant="heading">+</Text>
        </Pressable>
      </View>
      {error ? (
        <Text variant="error" className="mt-1" testID={testID ? `${testID}-error` : undefined}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

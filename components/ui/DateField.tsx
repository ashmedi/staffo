import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { Text } from './Text';

export type DateFieldProps = {
  label: string;
  value: Date | null;
  onChange: (date: Date) => void;
  /** Text shown while no date is chosen. */
  placeholder: string;
  minimumDate?: Date;
  maximumDate?: Date;
  error?: string;
  /** Formats the chosen date for display (localised by the caller). */
  formatDate: (date: Date) => string;
  testID?: string;
};

export function DateField({
  label,
  value,
  onChange,
  placeholder,
  minimumDate,
  maximumDate,
  error,
  formatDate,
  testID,
}: DateFieldProps) {
  const [iosOpen, setIosOpen] = useState(false);
  const current = value ?? minimumDate ?? new Date();

  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode: 'date',
        minimumDate,
        maximumDate,
        onValueChange: (_event, date) => onChange(date),
      });
    } else {
      setIosOpen((o) => !o);
    }
  };

  return (
    <View className="mb-4">
      <Text className="mb-2 text-sm font-medium text-text">{label}</Text>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ? formatDate(value) : placeholder}`}
        onPress={open}
        className={`min-h-touch justify-center rounded-control border bg-background px-4 py-3 ${
          error ? 'border-danger' : 'border-border'
        }`}
      >
        <Text className={value ? 'text-text' : 'text-text-muted'}>{value ? formatDate(value) : placeholder}</Text>
      </Pressable>
      {Platform.OS === 'ios' && iosOpen ? (
        <DateTimePicker
          value={current}
          mode="date"
          display="inline"
          minimumDate={minimumDate}
          maximumDate={maximumDate}
          onValueChange={(_event, date) => onChange(date)}
        />
      ) : null}
      {error ? (
        <Text variant="error" className="mt-1" testID={testID ? `${testID}-error` : undefined}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

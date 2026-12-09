import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { Text } from './Text';

export type TimeFieldProps = {
  label: string;
  /** Only the hours and minutes matter. */
  value: Date | null;
  onChange: (time: Date) => void;
  placeholder: string;
  error?: string;
  /** Formats the chosen time for display (localised by the caller). */
  formatTime: (time: Date) => string;
  testID?: string;
};

const DEFAULT_TIME = () => {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  return d;
};

/** Same pattern as `DateField`, in time mode (24-hour). */
export function TimeField({ label, value, onChange, placeholder, error, formatTime, testID }: TimeFieldProps) {
  const [iosOpen, setIosOpen] = useState(false);
  const current = value ?? DEFAULT_TIME();

  const open = () => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({
        value: current,
        mode: 'time',
        is24Hour: true,
        onValueChange: (_event, time) => onChange(time),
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
        accessibilityLabel={`${label}: ${value ? formatTime(value) : placeholder}`}
        onPress={open}
        className={`min-h-touch justify-center rounded-control border bg-background px-4 py-3 ${
          error ? 'border-danger' : 'border-border'
        }`}
      >
        <Text className={value ? 'text-text' : 'text-text-muted'}>{value ? formatTime(value) : placeholder}</Text>
      </Pressable>
      {Platform.OS === 'ios' && iosOpen ? (
        <DateTimePicker
          value={current}
          mode="time"
          display="spinner"
          is24Hour
          onValueChange={(_event, time) => onChange(time)}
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

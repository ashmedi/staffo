import { useEffect } from 'react';
import { View } from 'react-native';

import { Text } from './Text';

export type ToastProps = {
  message: string;
  /** Called when the message should disappear (after `duration`). */
  onHide: () => void;
  duration?: number;
  testID?: string;
};

/** Short confirmation. A polite live region, so screen readers announce it without moving focus. */
export function Toast({ message, onHide, duration = 4000, testID }: ToastProps) {
  useEffect(() => {
    const timer = setTimeout(onHide, duration);
    return () => clearTimeout(timer);
  }, [message, duration, onHide]);

  return (
    <View
      testID={testID}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      className="rounded-control bg-text px-4 py-3"
    >
      <Text className="text-sm font-semibold text-background">{message}</Text>
    </View>
  );
}

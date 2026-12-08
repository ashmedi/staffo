import { View } from 'react-native';

import { Text } from '@/components/ui';

export function FormError({ message, testID }: { message?: string; testID?: string }) {
  if (!message) return null;
  return (
    <View
      className="mb-4 rounded-control border border-danger bg-surface px-4 py-3"
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
    >
      <Text variant="error" testID={testID}>
        {message}
      </Text>
    </View>
  );
}

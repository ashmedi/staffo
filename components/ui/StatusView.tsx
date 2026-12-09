import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Text } from './Text';

export type StatusViewProps = {
  /** Placeholder glyph shown in the circle until real icons exist. */
  icon: string;
  title: string;
  body: string;
  /** Optional status pill shown above the title. */
  badge?: ReactNode;
  titleTestID?: string;
  /** Extra content (summary) between the text and the actions. */
  children?: ReactNode;
  /** Buttons. */
  actions?: ReactNode;
};

export function StatusView({ icon, title, body, badge, titleTestID, children, actions }: StatusViewProps) {
  return (
    <View>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        className="mb-6 h-16 w-16 items-center justify-center rounded-full bg-primary"
      >
        <Text className="text-xl font-bold text-primary-foreground">{icon}</Text>
      </View>
      {badge ? <View className="mb-3">{badge}</View> : null}
      <Text variant="title" testID={titleTestID}>
        {title}
      </Text>
      <Text variant="caption" className="mb-6 mt-2">
        {body}
      </Text>
      {children}
      {actions ? <View className="mt-6">{actions}</View> : null}
    </View>
  );
}

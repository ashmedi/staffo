import type { ReactElement, ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View, type RefreshControlProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export type ScreenProps = {
  children: ReactNode;
  /** Wrap content in a ScrollView (default). Use false for screens that must not scroll. */
  scroll?: boolean;
  /** Vertically centre content (useful for short forms). */
  centered?: boolean;
  /** Pull-to-refresh (scrolling screens only). */
  refreshControl?: ReactElement<RefreshControlProps>;
  /** A bottom-tab screen: the tab bar already takes the bottom safe area. */
  tab?: boolean;
};

export function Screen({ children, scroll = true, centered = false, refreshControl, tab = false }: ScreenProps) {
  const content = scroll ? (
    <ScrollView
      contentContainerClassName={`grow px-6 py-8 ${centered ? 'justify-center' : ''}`}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      refreshControl={refreshControl}
    >
      {children}
    </ScrollView>
  ) : (
    <View className={`flex-1 px-6 py-8 ${centered ? 'justify-center' : ''}`}>{children}</View>
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={tab ? ['top', 'left', 'right'] : undefined}>
      {/* `padding` on both platforms: Android is edge-to-edge, so the window does not shrink for the
          keyboard and `height` leaves the lower fields covered. */}
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        {content}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

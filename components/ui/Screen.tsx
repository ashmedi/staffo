import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export type ScreenProps = {
  children: ReactNode;
  /** Wrap content in a ScrollView (default). Use false for screens that must not scroll. */
  scroll?: boolean;
  /** Vertically centre content (useful for short forms). */
  centered?: boolean;
};

export function Screen({ children, scroll = true, centered = false }: ScreenProps) {
  const content = scroll ? (
    <ScrollView
      contentContainerClassName={`grow px-6 py-8 ${centered ? 'justify-center' : ''}`}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
    >
      {children}
    </ScrollView>
  ) : (
    <View className={`flex-1 px-6 py-8 ${centered ? 'justify-center' : ''}`}>{children}</View>
  );

  return (
    <SafeAreaView className="flex-1 bg-background">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {content}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

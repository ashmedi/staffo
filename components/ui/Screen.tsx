import { useEffect, useRef, type ComponentRef, type ReactElement, type ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, View, type RefreshControlProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton, type BackButtonProps } from './BackButton';
import { Logo } from './Logo';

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
  /*
   * Header rule: a screen shows either the back link (it was opened from another screen) or the
   * logo (it was not), in the same place. Never both.
   */
  /** Back link, pinned above the content. */
  back?: BackButtonProps;
  /** Status or menu on the right side of the back link's row. */
  headerRight?: ReactNode;
  /** Logo at the top of the content. */
  logo?: boolean;
  /** Scrolls the content to this offset when it is set (scrolling screens only). */
  scrollToY?: number | null;
};

export function Screen({ children, scroll = true, centered = false, refreshControl, tab = false, back, headerRight, logo = false, scrollToY = null }: ScreenProps) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => {
    if (scrollToY !== null) scrollRef.current?.scrollTo({ y: scrollToY, animated: true });
  }, [scrollToY]);

  const padding = `px-6 pb-8 ${back ? 'pt-2' : 'pt-8'}`;
  // With a logo, only what is under it is centred: the logo stays at the top.
  const align = centered && !logo ? 'justify-center' : '';
  const body = logo ? (
    <>
      <View className="mb-6">
        <Logo />
      </View>
      {centered ? <View className="grow justify-center">{children}</View> : children}
    </>
  ) : (
    children
  );
  const content = scroll ? (
    <ScrollView
      ref={scrollRef}
      contentContainerClassName={`grow ${padding} ${align}`}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="interactive"
      refreshControl={refreshControl}
    >
      {body}
    </ScrollView>
  ) : (
    <View className={`flex-1 ${padding} ${align}`}>{body}</View>
  );

  return (
    <SafeAreaView className="flex-1 bg-background" edges={tab ? ['top', 'left', 'right'] : undefined}>
      {/* `padding` on both platforms: Android is edge-to-edge, so the window does not shrink for the
          keyboard and `height` leaves the lower fields covered. */}
      {back ? (
        <View className="flex-row items-center justify-between px-6 pt-2">
          <BackButton {...back} />
          {headerRight}
        </View>
      ) : null}
      <KeyboardAvoidingView className="flex-1" behavior="padding">
        {content}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

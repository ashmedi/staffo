import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import type { ColorValue } from 'react-native';

import { useMyInvitations } from '@/features/invitations/hooks';
import { pendingCount } from '@/features/invitations/mappers';
import { useMyProfile } from '@/features/profile/hooks';
import { colors, touchTarget } from '@/theme/tokens';

type IconName = ComponentProps<typeof Ionicons>['name'];

const icon = (name: IconName) =>
  function TabIcon({ color, size }: { color: ColorValue; size: number }) {
    // The navigator passes our token strings; its type also allows platform colour objects.
    return <Ionicons name={name} color={color as string} size={size} />;
  };

/** Bottom tabs by role (spec 11, section 3). The other role's tabs are hidden with `href: null`. */
export default function TabsLayout() {
  const { t } = useTranslation();
  const role = useMyProfile().data?.role;
  const isWorker = role === 'worker';
  const invitations = useMyInvitations({ enabled: isWorker });
  const pending = isWorker ? pendingCount(invitations.data ?? []) : 0;

  const options = (label: string, iconName: IconName, testID: string, visible: boolean) => ({
    title: label,
    tabBarIcon: icon(iconName),
    tabBarButtonTestID: testID,
    ...(visible ? {} : { href: null }),
  });

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarHideOnKeyboard: true,
        // The lime primary marks the active tab as a background: as text on white it cannot be read.
        tabBarActiveBackgroundColor: colors.primary,
        tabBarActiveTintColor: colors['primary-foreground'],
        tabBarInactiveTintColor: colors['text-muted'],
        tabBarItemStyle: { minHeight: touchTarget },
      }}
    >
      <Tabs.Screen name="index" options={options(t('tabs.start'), 'home-outline', 'tab-start', true)} />
      <Tabs.Screen name="shifts" options={options(t('tabs.shifts'), 'calendar-outline', 'tab-shifts', isWorker)} />
      <Tabs.Screen
        name="invitations"
        options={{
          ...options(t('tabs.invitations'), 'mail-outline', 'tab-invitations', isWorker),
          tabBarBadge: pending > 0 ? pending : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.danger, color: colors.background },
        }}
      />
      <Tabs.Screen name="profile" options={options(t('tabs.profile'), 'person-outline', 'tab-profile', isWorker)} />
      <Tabs.Screen name="requests" options={options(t('tabs.requests'), 'list-outline', 'tab-requests', !isWorker)} />
      <Tabs.Screen name="company" options={options(t('tabs.company'), 'business-outline', 'tab-company', !isWorker)} />
    </Tabs>
  );
}

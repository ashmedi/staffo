import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, RefreshControl, View } from 'react-native';

import { Button, HomeHeader, Screen, Text } from '@/components/ui';
import { useRefreshAvatars } from '@/features/avatars/hooks';
import { UpcomingShiftsSection } from '@/features/shifts/components/UpcomingShiftsSection';
import { useUpcomingShifts } from '@/features/shifts/hooks';
import { useRefetchOnFocus } from '@/lib/useRefetchOnFocus';
import { colors } from '@/theme/tokens';

import { useMyCompany } from '../hooks';
import { CompanySummary } from './CompanySummary';

/** The employer's Start tab: company card, "New request" and the upcoming shifts. */
export function EmployerStart({ firstName }: { firstName: string | undefined }) {
  const { t } = useTranslation();
  const router = useRouter();
  const company = useMyCompany();
  const shifts = useUpcomingShifts();
  const refreshAvatars = useRefreshAvatars();
  useRefetchOnFocus(shifts.refetch);

  return (
    <Screen
      tab
      logo
      refreshControl={
        <RefreshControl
          refreshing={shifts.isRefetching || company.isRefetching}
          onRefresh={() => {
            void company.refetch();
            void shifts.refetch();
            void refreshAvatars();
          }}
        />
      }
    >
      <HomeHeader firstName={firstName} role="employer" />

      {company.isPending ? (
        <ActivityIndicator color={colors.text} className="mt-8" accessibilityLabel={t('common.loading')} />
      ) : company.isError || !company.data ? (
        <View className="mt-6">
          <Text variant="error">{t('common.errors.unknown')}</Text>
          <Button variant="ghost" title={t('common.retry')} onPress={() => void company.refetch()} className="self-start" />
        </View>
      ) : (
        <>
          <View className="mt-6">
            <CompanySummary testID="employer-home-company" company={company.data} showVerifiedBadge />
          </View>
          <Button
            testID="new-request"
            title={t('requests.home.new')}
            onPress={() => router.push('/requests/new')}
            className="mt-6"
          />
          <View className="mt-8">
            <UpcomingShiftsSection />
          </View>
        </>
      )}
    </Screen>
  );
}

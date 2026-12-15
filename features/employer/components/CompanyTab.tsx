import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, RefreshControl, View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';
import { AccountMenu } from '@/features/account/components/AccountMenu';
import { PushSettings } from '@/features/push/components/PushSettings';
import { colors } from '@/theme/tokens';

import { useMyCompany } from '../hooks';
import { CompanySummary } from './CompanySummary';

/** The employer's Firma tab: company, blocked workers, notifications, settings, help, sign out. */
export function CompanyTab() {
  const { t } = useTranslation();
  const router = useRouter();
  const company = useMyCompany();

  return (
    <Screen
      tab
      logo
      refreshControl={<RefreshControl refreshing={company.isRefetching} onRefresh={() => void company.refetch()} />}
    >
      <Text variant="title">{t('tabs.company')}</Text>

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
            <CompanySummary testID="company-tab-summary" company={company.data} showVerifiedBadge />
          </View>
          <Button
            testID="company-edit"
            title={t('employer.home.edit')}
            onPress={() => router.push('/company/edit')}
            className="mt-4"
          />
          <Button
            testID="company-blocked"
            variant="secondary"
            title={t('safety.blockedTitle')}
            onPress={() => router.push('/blocked')}
            className="mt-2"
          />
        </>
      )}

      <PushSettings />
      <AccountMenu />
    </Screen>
  );
}

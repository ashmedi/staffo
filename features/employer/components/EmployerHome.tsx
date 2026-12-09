import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, RefreshControl, View } from 'react-native';

import { Button, Logo, Screen, Text } from '@/components/ui';
import { useSignOut } from '@/features/auth/hooks';
import { SettingsButton } from '@/features/push/components/SettingsButton';
import { colors } from '@/theme/tokens';

import { RequestsSection } from '@/features/requests/components/RequestsSection';
import { useMyRequests } from '@/features/requests/hooks';

import { useMyCompany } from '../hooks';
import { CompanySummary } from './CompanySummary';

export function EmployerHome({ firstName, role }: { firstName: string | undefined; role: 'employer' }) {
  const { t } = useTranslation();
  const router = useRouter();
  const company = useMyCompany();
  const requests = useMyRequests();
  const signOut = useSignOut();

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={requests.isRefetching || company.isRefetching}
          onRefresh={() => {
            void company.refetch();
            void requests.refetch();
          }}
        />
      }
    >
      <View>
        <Logo />
        <View className="absolute right-0 top-0">
          <SettingsButton />
        </View>
      </View>
      <Text variant="title" className="mt-6" testID="home-greeting">
        {firstName ? t('home.greeting', { name: firstName }) : t('home.greetingFallback')}
      </Text>
      <Text variant="caption" className="mt-1" testID="home-role">
        {t(`home.role.${role}`)}
      </Text>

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
            <RequestsSection />
          </View>
          <Button
            testID="company-edit"
            variant="secondary"
            title={t('employer.home.edit')}
            onPress={() => router.push('/company/edit')}
            className="mt-8"
          />
        </>
      )}

      {signOut.isError ? (
        <Text variant="error" className="mt-2">
          {t('common.errors.unknown')}
        </Text>
      ) : null}
      <Button
        testID="home-sign-out"
        variant="ghost"
        title={t('home.signOut')}
        loading={signOut.isPending}
        onPress={() => signOut.mutate()}
        className="mt-4"
      />
    </Screen>
  );
}

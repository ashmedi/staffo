import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, AppState, RefreshControl } from 'react-native';

import { Badge, Button, Screen, StatusView, Text } from '@/components/ui';
import { DeleteAccountLink } from '@/features/account/components/DeleteAccountLink';
import { useSignOut } from '@/features/auth/hooks';
import { SUPPORT_EMAIL } from '@/lib/config';
import { colors } from '@/theme/tokens';

import { useMyCompany } from '../hooks';
import { CompanySummary } from './CompanySummary';

/** Refetches whenever the app returns to the foreground (no polling). */
function useRefetchOnForeground(refetch: () => unknown) {
  const refetchRef = useRef(refetch);
  refetchRef.current = refetch;
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refetchRef.current();
    });
    return () => sub.remove();
  }, []);
}

export function AwaitingVerification() {
  const { t } = useTranslation();
  const router = useRouter();
  const company = useMyCompany();
  const signOut = useSignOut();

  const refetch = useCallback(() => company.refetch(), [company]);
  useRefetchOnForeground(refetch);

  return (
    <Screen logo refreshControl={<RefreshControl refreshing={company.isRefetching} onRefresh={() => void company.refetch()} />}>
      <StatusView
        icon="…"
        title={t('employer.awaiting.title')}
        badge={<Badge tone="warning" testID="awaiting-status" label={t('employer.awaiting.status')} />}
        titleTestID="awaiting-title"
        body={t('employer.awaiting.body')}
        actions={
          <>
            <Button
              testID="awaiting-check"
              title={t('employer.awaiting.check')}
              loading={company.isRefetching}
              onPress={() => void company.refetch()}
              className="mb-2"
            />
            <Button
              testID="awaiting-edit"
              variant="secondary"
              title={t('employer.awaiting.edit')}
              onPress={() => router.push('/edit')}
              className="mb-2"
            />
            <Button
              testID="awaiting-sign-out"
              variant="ghost"
              title={t('home.signOut')}
              loading={signOut.isPending}
              onPress={() => signOut.mutate()}
            />
            <DeleteAccountLink />
          </>
        }
      >
        {company.data ? (
          <CompanySummary testID="awaiting-summary" company={company.data} />
        ) : company.isPending ? (
          <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
        ) : null}
        {company.isError ? (
          <Text variant="error" className="mt-2">
            {t('common.errors.unknown')}
          </Text>
        ) : null}
      </StatusView>
      <Text variant="caption" className="mt-6" testID="awaiting-support">
        {t('employer.awaiting.support', { email: SUPPORT_EMAIL })}
      </Text>
    </Screen>
  );
}

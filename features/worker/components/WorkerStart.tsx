import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, RefreshControl, View } from 'react-native';

import { Button, HomeHeader, Screen, Text } from '@/components/ui';
import { useMyInvitations } from '@/features/invitations/hooks';
import { pendingCount } from '@/features/invitations/mappers';
import { ShiftCard } from '@/features/shifts/components/ShiftCard';
import { mapShiftError } from '@/features/shifts/errors';
import { useMyShifts } from '@/features/shifts/hooks';
import { pluralForm } from '@/features/shifts/mappers';
import { useRefetchOnFocus } from '@/lib/useRefetchOnFocus';
import { colors } from '@/theme/tokens';

import { mapWorkerError } from '../errors';
import { useConfirmAvailability, useMyWorkerProfile } from '../hooks';
import { AvailabilityStatus } from './AvailabilityStatus';

/** The worker's Start tab: availability, the next shift and pending invitations. */
export function WorkerStart({ firstName }: { firstName: string | undefined }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const profile = useMyWorkerProfile();
  const confirm = useConfirmAvailability();
  const invitations = useMyInvitations();
  const shifts = useMyShifts('upcoming');
  useRefetchOnFocus(shifts.refetch);

  const data = profile.data;
  const next = shifts.data?.[0];
  const pending = pendingCount(invitations.data ?? []);

  return (
    <Screen
      tab
      logo
      refreshControl={
        <RefreshControl
          refreshing={profile.isRefetching || invitations.isRefetching || shifts.isRefetching}
          onRefresh={() => {
            void profile.refetch();
            void invitations.refetch();
            void shifts.refetch();
          }}
        />
      }
    >
      <HomeHeader firstName={firstName} role="worker" />

      {profile.isPending ? (
        <ActivityIndicator color={colors.text} className="mt-8" accessibilityLabel={t('common.loading')} />
      ) : profile.isError || !data ? (
        <View className="mt-6">
          <Text variant="error">{t('common.errors.unknown')}</Text>
          <Button variant="ghost" title={t('common.retry')} onPress={() => void profile.refetch()} className="self-start" />
        </View>
      ) : (
        <View testID="availability-card" className="mt-6 rounded-card border border-border bg-surface p-4">
          <AvailabilityStatus data={data} />
          {data.status !== 'unavailable' ? (
            <View className="mt-4">
              <Button
                testID="confirm-availability"
                title={t('worker.home.confirm')}
                loading={confirm.isPending}
                onPress={() => confirm.mutate()}
              />
              {confirm.isError ? (
                <Text variant="error" className="mt-2">
                  {t(mapWorkerError(confirm.error).key)}
                </Text>
              ) : null}
            </View>
          ) : null}
          <Text variant="caption" className="mt-2" testID="last-confirmed">
            {t('worker.home.lastConfirmed', {
              date: new Date(data.availability_confirmed_at).toLocaleString(i18n.language, {
                dateStyle: 'medium',
                timeStyle: 'short',
              }),
            })}
          </Text>
        </View>
      )}

      <View className="mt-6">
        <Text variant="heading" className="mb-3">
          {t('shifts.next.title')}
        </Text>
        {shifts.isPending ? (
          <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
        ) : shifts.isError ? (
          <View testID="next-shift-error">
            <Text variant="error">{t(mapShiftError(shifts.error).key)}</Text>
            <Button variant="ghost" title={t('common.retry')} onPress={() => void shifts.refetch()} className="self-start" />
          </View>
        ) : next ? (
          <ShiftCard shift={next} testID="next-shift" />
        ) : (
          <Text variant="caption" testID="next-shift-empty">
            {t('shifts.next.empty')}
          </Text>
        )}
      </View>

      {pending > 0 ? (
        <Button
          testID="invitations-teaser"
          variant="secondary"
          title={t(`shifts.invitationsTeaser.${pluralForm(pending)}`, { count: pending })}
          onPress={() => router.push('/invitations')}
          className="mt-4"
        />
      ) : null}
    </Screen>
  );
}

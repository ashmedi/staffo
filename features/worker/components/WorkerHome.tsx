import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, RefreshControl, View } from 'react-native';

import { Avatar, Button, Logo, Screen, Switch, Text } from '@/components/ui';
import { useSession, useSignOut } from '@/features/auth/hooks';
import { useAvatarUrls, useRefreshAvatars } from '@/features/avatars/hooks';
import { usePositions } from '@/features/catalog/hooks';
import { WorkerInvitations } from '@/features/invitations/components/WorkerInvitations';
import { useMyInvitations } from '@/features/invitations/hooks';
import { SettingsButton } from '@/features/push/components/SettingsButton';
import { colors } from '@/theme/tokens';

import { mapWorkerError } from '../errors';
import { useConfirmAvailability, useMyWorkerProfile, useSetVisibility } from '../hooks';
import { experienceMonthsToKey, fromDateString } from '../mappers';
import type { WorkerProfileResponse } from '../schemas';

const statusColor = {
  now: colors.success,
  from_date: colors.info,
  side_jobs: colors.warning,
  unavailable: colors['text-muted'],
} as const;

export function WorkerHome({ firstName, role }: { firstName: string | undefined; role: 'worker' }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const profile = useMyWorkerProfile();
  const signOut = useSignOut();
  const setVisibility = useSetVisibility();
  const confirm = useConfirmAvailability();
  const invitations = useMyInvitations();
  const refreshAvatars = useRefreshAvatars();

  const data = profile.data;
  const formatDateTime = (iso: string) =>
    new Date(iso).toLocaleString(i18n.language, { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={profile.isRefetching || invitations.isRefetching}
          onRefresh={() => {
            void profile.refetch();
            void invitations.refetch();
            void refreshAvatars();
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

      {profile.isPending ? (
        <ActivityIndicator color={colors.text} className="mt-8" accessibilityLabel={t('common.loading')} />
      ) : profile.isError || !data ? (
        <View className="mt-6">
          <Text variant="error">{t('common.errors.unknown')}</Text>
          <Button variant="ghost" title={t('common.retry')} onPress={() => void profile.refetch()} className="self-start" />
        </View>
      ) : (
        <>
          <View className="mt-6">
            <WorkerInvitations />
          </View>
          <Summary data={data} firstName={firstName ?? ''} />

          <View className="mt-6 flex-row items-center justify-between">
            <View className="mr-4 flex-1">
              <Text variant="heading">{t('worker.home.visible')}</Text>
              <Text variant="caption">{t('worker.home.visibleHelp')}</Text>
            </View>
            <Switch
              testID="visibility-switch"
              accessibilityLabel={t('worker.home.visible')}
              value={data.is_visible}
              onValueChange={(value) => setVisibility.mutate(value)}
            />
          </View>
          {setVisibility.isError ? (
            <Text variant="error" className="mt-2" testID="visibility-error">
              {t('worker.home.visibilityError')}
            </Text>
          ) : null}

          {data.status !== 'unavailable' ? (
            <View className="mt-6">
              <Button
                testID="confirm-availability"
                variant="secondary"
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
            {t('worker.home.lastConfirmed', { date: formatDateTime(data.availability_confirmed_at) })}
          </Text>

          <Button
            testID="edit-profile"
            title={t('worker.home.edit')}
            onPress={() => router.push('/profile/edit')}
            className="mt-6"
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

function Summary({ data, firstName }: { data: WorkerProfileResponse; firstName: string }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const userId = useSession().session?.user.id ?? '';
  const photo = useAvatarUrls([userId])[userId];
  const positions = usePositions();
  const positionName = (id: number) => {
    const p = positions.data?.find((x) => x.id === id);
    return p ? t(`positions.${p.slug}`, { defaultValue: p.name }) : '…';
  };
  const details =
    data.status === 'from_date' && data.available_from
      ? t('worker.home.fromDate', {
          date: fromDateString(data.available_from).toLocaleDateString(i18n.language, { dateStyle: 'long' }),
        })
      : data.status === 'side_jobs'
        ? data.weekdays.map((d) => t(`worker.weekdays.short.${d}`)).join(', ')
        : null;

  return (
    <View testID="worker-summary" className="mt-6 rounded-card border border-border bg-surface p-4">
      <Pressable
        testID="avatar-edit"
        accessibilityRole="button"
        accessibilityLabel={t(photo ? 'photo.change' : 'photo.add')}
        onPress={() => router.push('/photo')}
        className="mb-3 self-center active:opacity-80"
      >
        <Avatar testID="home-avatar" uri={photo} name={firstName} size="lg" />
        <View className="absolute bottom-0 right-0 h-8 w-8 items-center justify-center rounded-full border border-border bg-primary">
          <Text className="text-sm text-primary-foreground">✎</Text>
        </View>
      </Pressable>
      <Text variant="heading">{data.city}</Text>
      <Text variant="caption">{t('worker.home.distance', { km: data.max_distance_km })}</Text>

      <View className="mt-3 flex-row items-center">
        <View
          testID={`status-dot-${data.status}`}
          style={{ backgroundColor: statusColor[data.status] }}
          className="mr-2 h-3 w-3 rounded-full"
        />
        <Text className="font-semibold">{t(`worker.status.${data.status}`)}</Text>
      </View>
      {details ? <Text variant="caption">{details}</Text> : null}

      <View className="mt-3">
        {data.positions.map((p) => (
          <Text key={p.position_id}>
            {positionName(p.position_id)} · {t(`worker.experience.${experienceMonthsToKey(p.experience_months)}`)}
          </Text>
        ))}
      </View>

      <Text className="mt-3">
        {data.rate_min === null ? t('worker.home.rateNone') : t('worker.home.rate', { rate: data.rate_min })}
      </Text>
      {data.bio ? (
        <Text variant="caption" className="mt-3">
          {data.bio}
        </Text>
      ) : null}
    </View>
  );
}

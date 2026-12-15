import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, RefreshControl, View } from 'react-native';

import { Avatar, Button, Screen, Switch, Text } from '@/components/ui';
import { AccountMenu } from '@/features/account/components/AccountMenu';
import { useSession } from '@/features/auth/hooks';
import { useAvatarUrls, useRefreshAvatars } from '@/features/avatars/hooks';
import { usePositions } from '@/features/catalog/hooks';
import { PushSettings } from '@/features/push/components/PushSettings';
import { colors } from '@/theme/tokens';

import { useMyWorkerProfile, useSetVisibility } from '../hooks';
import { experienceMonthsToKey } from '../mappers';
import type { WorkerProfileResponse } from '../schemas';
import { AvailabilityStatus } from './AvailabilityStatus';

/** The worker's Profil tab: summary, edit, visibility, photo, notifications, settings, help, sign out. */
export function WorkerProfileTab({ firstName }: { firstName: string | undefined }) {
  const { t } = useTranslation();
  const router = useRouter();
  const profile = useMyWorkerProfile();
  const setVisibility = useSetVisibility();
  const refreshAvatars = useRefreshAvatars();
  const data = profile.data;

  return (
    <Screen
      tab
      logo
      refreshControl={
        <RefreshControl
          refreshing={profile.isRefetching}
          onRefresh={() => {
            void profile.refetch();
            void refreshAvatars();
          }}
        />
      }
    >
      <Text variant="title">{t('tabs.profile')}</Text>

      {profile.isPending ? (
        <ActivityIndicator color={colors.text} className="mt-8" accessibilityLabel={t('common.loading')} />
      ) : profile.isError || !data ? (
        <View className="mt-6">
          <Text variant="error">{t('common.errors.unknown')}</Text>
          <Button variant="ghost" title={t('common.retry')} onPress={() => void profile.refetch()} className="self-start" />
        </View>
      ) : (
        <>
          <Summary data={data} firstName={firstName ?? ''} />

          <Button
            testID="edit-profile"
            title={t('worker.home.edit')}
            onPress={() => router.push('/profile/edit')}
            className="mt-4"
          />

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
        </>
      )}

      {/* Outside the profile states: notifications and sign out must work even if the profile does not load. */}
      <PushSettings />
      <AccountMenu />
    </Screen>
  );
}

function Summary({ data, firstName }: { data: WorkerProfileResponse; firstName: string }) {
  const { t } = useTranslation();
  const router = useRouter();
  const userId = useSession().session?.user.id ?? '';
  const photo = useAvatarUrls([userId])[userId];
  const positions = usePositions();
  const positionName = (id: number) => {
    const p = positions.data?.find((x) => x.id === id);
    return p ? t(`positions.${p.slug}`, { defaultValue: p.name }) : '…';
  };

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

      <View className="mt-3">
        <AvailabilityStatus data={data} />
      </View>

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

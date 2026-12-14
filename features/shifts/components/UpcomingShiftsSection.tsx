import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Avatar, Badge, Button, Text } from '@/components/ui';
import { useAvatarUrls } from '@/features/avatars/hooks';
import { usePositionLabel } from '@/features/catalog/usePositionLabel';
import { formatSchedule } from '@/features/requests/format';
import { colors } from '@/theme/tokens';

import { mapShiftError } from '../errors';
import { useUpcomingShifts } from '../hooks';
import type { UpcomingShift } from '../schemas';

/** "Upcoming shifts" on the employer's Start: the next 7 days, who is coming, what is missing. */
export function UpcomingShiftsSection() {
  const { t } = useTranslation();
  const shifts = useUpcomingShifts();
  const avatars = useAvatarUrls(shifts.data?.flatMap((s) => s.accepted.map((w) => w.worker_id)) ?? []);

  return (
    <View testID="upcoming-shifts">
      <Text variant="heading" className="mb-3">
        {t('shifts.company.title')}
      </Text>
      {shifts.isPending ? (
        <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
      ) : shifts.isError ? (
        <View testID="upcoming-shifts-error">
          <Text variant="error">{t(mapShiftError(shifts.error).key)}</Text>
          <Button variant="ghost" title={t('common.retry')} onPress={() => void shifts.refetch()} className="self-start" />
        </View>
      ) : shifts.data.length === 0 ? (
        <Text variant="caption" testID="upcoming-shifts-empty">
          {t('shifts.company.empty')}
        </Text>
      ) : (
        shifts.data.map((shift) => <Card key={shift.request.id} shift={shift} avatars={avatars} />)
      )}
    </View>
  );
}

function Card({ shift, avatars }: { shift: UpcomingShift; avatars: Record<string, string | undefined> }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const position = usePositionLabel()(shift.request.position_id);
  const schedule = formatSchedule(shift.request, i18n.language, t('requests.format.from'));

  return (
    <Pressable
      testID={`upcoming-shift-${shift.request.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${position}, ${schedule}`}
      onPress={() => router.push({ pathname: '/requests/[id]', params: { id: shift.request.id } })}
      className="mb-3 rounded-card border border-border bg-background p-4 active:opacity-80"
    >
      {shift.phase === 'in_progress' ? (
        <View className="mb-2">
          <Badge tone="success" label={t('shifts.inProgress')} />
        </View>
      ) : null}
      <Text className="font-semibold">{schedule}</Text>
      <Text variant="heading" className="mt-1">
        {position}
      </Text>
      <Text variant="caption">{shift.request.location.name}</Text>
      {shift.accepted.map((worker) => (
        <View key={worker.match_id} className="mt-2 flex-row items-center">
          <View className="mr-3">
            <Avatar uri={avatars[worker.worker_id]} name={worker.first_name} size="sm" />
          </View>
          <Text>{worker.first_name}</Text>
        </View>
      ))}
      {shift.missing > 0 ? (
        <Text className="mt-2 font-semibold" testID={`upcoming-missing-${shift.request.id}`}>
          {t('shifts.missing', { count: shift.missing })}
        </Text>
      ) : null}
    </Pressable>
  );
}

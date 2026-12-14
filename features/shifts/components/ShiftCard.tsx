import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Badge, Text } from '@/components/ui';
import { usePositionLabel } from '@/features/catalog/usePositionLabel';
import { formatSchedule } from '@/features/requests/format';

import { pastShiftLabel } from '../mappers';
import type { Shift } from '../schemas';

/** One of the worker's shifts: time, position, company and venue; a label for in progress or past ones. */
export function ShiftCard({ shift, past = false, testID }: { shift: Shift; past?: boolean; testID?: string }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const positionLabel = usePositionLabel();
  const position = positionLabel(shift.request.position_id);
  const label = past
    ? t(`shifts.past.${pastShiftLabel(shift)}`)
    : shift.phase === 'in_progress'
      ? t('shifts.inProgress')
      : null;

  return (
    <Pressable
      testID={testID ?? `shift-card-${shift.match_id}`}
      accessibilityRole="button"
      accessibilityLabel={`${position}, ${shift.company.name}`}
      onPress={() => router.push({ pathname: '/invitations/[id]', params: { id: shift.match_id } })}
      className="mb-3 min-h-touch rounded-card border border-border bg-background p-4 active:opacity-80"
    >
      {label ? (
        <View className="mb-2">
          <Badge tone={past ? 'neutral' : 'success'} label={label} />
        </View>
      ) : null}
      <Text className="font-semibold">{formatSchedule(shift.request, i18n.language, t('requests.format.from'))}</Text>
      <Text variant="heading" className="mt-1">
        {position}
      </Text>
      <Text>{shift.company.name}</Text>
      <Text variant="caption">{`${shift.location.name}, ${shift.location.city}`}</Text>
    </Pressable>
  );
}

import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/components/ui';
import { colors } from '@/theme/tokens';

import { fromDateString } from '../mappers';
import type { WorkerProfileResponse } from '../schemas';

const statusColor = {
  now: colors.success,
  from_date: colors.info,
  side_jobs: colors.warning,
  unavailable: colors['text-muted'],
} as const;

/** The availability status with its dot and detail (start date or weekdays). */
export function AvailabilityStatus({ data }: { data: WorkerProfileResponse }) {
  const { t, i18n } = useTranslation();
  const details =
    data.status === 'from_date' && data.available_from
      ? t('worker.home.fromDate', {
          date: fromDateString(data.available_from).toLocaleDateString(i18n.language, { dateStyle: 'long' }),
        })
      : data.status === 'side_jobs'
        ? data.weekdays.map((d) => t(`worker.weekdays.short.${d}`)).join(', ')
        : null;

  return (
    <View>
      <View className="flex-row items-center">
        <View
          testID={`status-dot-${data.status}`}
          style={{ backgroundColor: statusColor[data.status] }}
          className="mr-2 h-3 w-3 rounded-full"
        />
        <Text className="font-semibold">{t(`worker.status.${data.status}`)}</Text>
      </View>
      {details ? <Text variant="caption">{details}</Text> : null}
    </View>
  );
}

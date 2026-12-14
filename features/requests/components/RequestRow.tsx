import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui';
import { usePositionLabel } from '@/features/catalog/usePositionLabel';
import { missingCount } from '@/features/shifts/mappers';

import { formatSchedule } from '../format';
import type { MyRequest } from '../schemas';
import { StatusBadge } from './StatusBadge';

export function RequestRow({ request }: { request: MyRequest }) {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const positionLabel = usePositionLabel();
  const position = positionLabel(request.position_id);
  const cooperation = t(`requests.cooperation.${request.cooperation}`);
  const missing = missingCount(request);

  return (
    <Pressable
      testID={`request-row-${request.id}`}
      accessibilityRole="button"
      accessibilityLabel={`${position}, ${cooperation}`}
      onPress={() => router.push({ pathname: '/requests/[id]', params: { id: request.id } })}
      className="mb-3 rounded-card border border-border bg-background p-4 active:opacity-80"
    >
      <View className="mb-2 flex-row items-start justify-between">
        <View className="mr-3 flex-1">
          <Text variant="heading">{position}</Text>
          <Text variant="caption">{cooperation}</Text>
        </View>
        <StatusBadge status={request.status} />
      </View>
      <Text>{formatSchedule(request, i18n.language, t('requests.format.from'))}</Text>
      <Text variant="caption" className="mt-1">
        {t('requests.format.rateAndPeople', { rate: request.rate, count: request.headcount })}
      </Text>
      {missing > 0 ? (
        <Text className="mt-1 text-sm font-semibold" testID={`request-missing-${request.id}`}>
          {t('shifts.missing', { count: missing })}
        </Text>
      ) : null}
    </Pressable>
  );
}

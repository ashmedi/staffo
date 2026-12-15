import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, RefreshControl, View } from 'react-native';

import { Button, Screen, SegmentedSwitch, Text } from '@/components/ui';
import { useRefetchOnFocus } from '@/lib/useRefetchOnFocus';
import { colors } from '@/theme/tokens';

import { mapShiftError } from '../errors';
import { useMyShifts } from '../hooks';
import type { ShiftScope } from '../schemas';
import { ShiftCard } from './ShiftCard';

/** The worker's "Zmiany" tab: Upcoming / Past. */
export function MyShifts() {
  const { t } = useTranslation();
  const [scope, setScope] = useState<ShiftScope>('upcoming');
  const shifts = useMyShifts(scope);
  useRefetchOnFocus(shifts.refetch);

  return (
    <Screen
      tab
      logo
      refreshControl={<RefreshControl refreshing={shifts.isRefetching} onRefresh={() => void shifts.refetch()} />}
    >
      <Text variant="title" className="mb-4">
        {t('tabs.shifts')}
      </Text>
      <SegmentedSwitch
        options={[
          { value: 'upcoming', label: t('shifts.upcoming'), testID: 'shifts-segment-upcoming' },
          { value: 'past', label: t('shifts.pastTitle'), testID: 'shifts-segment-past' },
        ]}
        value={scope}
        onChange={setScope}
      />
      <View className="mt-4">
        {shifts.isPending ? (
          <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
        ) : shifts.isError ? (
          <View testID="shifts-error">
            <Text variant="error">{t(mapShiftError(shifts.error).key)}</Text>
            <Button
              testID="shifts-retry"
              variant="ghost"
              title={t('common.retry')}
              onPress={() => void shifts.refetch()}
              className="self-start"
            />
          </View>
        ) : shifts.data.length === 0 ? (
          <Text variant="caption" testID={`shifts-empty-${scope}`}>
            {t(scope === 'upcoming' ? 'shifts.emptyUpcoming' : 'shifts.emptyPast')}
          </Text>
        ) : (
          shifts.data.map((shift) => <ShiftCard key={shift.match_id} shift={shift} past={scope === 'past'} />)
        )}
      </View>
    </Screen>
  );
}

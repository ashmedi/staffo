import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { addToCalendar, type CalendarEventInput } from '@/lib/calendar';
import { openInMaps } from '@/lib/maps';

/** Actions of an accepted shift that has not started: calendar, maps, cancel. */
export function ShiftActions({
  event,
  address,
  onCancel,
}: {
  event: CalendarEventInput;
  address: string;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [errorKey, setErrorKey] = useState<'shifts.calendarFailed' | 'shifts.mapsFailed' | null>(null);

  const run = (action: () => Promise<void>, failed: NonNullable<typeof errorKey>) => {
    setErrorKey(null);
    action().catch(() => setErrorKey(failed));
  };

  return (
    <View testID="shift-actions" className="mt-4">
      <Button
        testID="shift-calendar"
        variant="secondary"
        title={t('shifts.addToCalendar')}
        onPress={() => run(() => addToCalendar(event), 'shifts.calendarFailed')}
        className="mb-2"
      />
      <Button
        testID="shift-maps"
        variant="secondary"
        title={t('shifts.openInMaps')}
        onPress={() => run(() => openInMaps(address), 'shifts.mapsFailed')}
        className="mb-2"
      />
      {errorKey ? (
        <Text variant="error" className="mb-2" testID="shift-action-error">
          {t(errorKey)}
        </Text>
      ) : null}
      <Button testID="shift-cancel" variant="ghost" title={t('cancel.confirm.worker')} onPress={onCancel} />
    </View>
  );
}

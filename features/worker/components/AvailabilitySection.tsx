import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Chip, DateField, SelectableCard, Text } from '@/components/ui';

import { statuses, weekdays } from '../constants';
import { dateRange, type WorkerFormValues } from '../schemas';
import { errorKey } from './fieldError';

export function AvailabilitySection() {
  const { t, i18n } = useTranslation();
  const { watch, setValue, clearErrors, formState } = useFormContext<WorkerFormValues>();
  const status = watch('status');
  const availableFrom = watch('availableFrom');
  const selectedDays = watch('weekdays');
  const { min, max } = dateRange();

  const dateError = errorKey(formState.errors.availableFrom);
  const daysError = errorKey(formState.errors.weekdays);

  const toggleDay = (day: number) => {
    clearErrors('weekdays');
    const next = selectedDays.includes(day) ? selectedDays.filter((d) => d !== day) : [...selectedDays, day];
    setValue('weekdays', next, { shouldDirty: true });
  };

  return (
    <View>
      <View accessibilityRole="radiogroup">
        {statuses.map((key) => (
          <SelectableCard
            key={key}
            testID={`status-${key}`}
            title={t(`worker.status.${key}`)}
            selected={status === key}
            onSelect={() => {
              clearErrors(['availableFrom', 'weekdays']);
              setValue('status', key, { shouldDirty: true });
            }}
            className="mb-3"
          />
        ))}
      </View>

      {status === 'from_date' ? (
        <DateField
          testID="date-field"
          label={t('worker.setup.availability.from')}
          placeholder={t('worker.setup.availability.datePlaceholder')}
          value={availableFrom}
          minimumDate={min}
          maximumDate={max}
          formatDate={(d) => d.toLocaleDateString(i18n.language, { dateStyle: 'long' })}
          onChange={(date) => {
            clearErrors('availableFrom');
            setValue('availableFrom', date, { shouldDirty: true });
          }}
          error={dateError ? t(dateError) : undefined}
        />
      ) : null}

      {status === 'side_jobs' ? (
        <View>
          <Text className="mb-2 text-sm font-medium text-text">{t('worker.setup.availability.days')}</Text>
          <View className="flex-row flex-wrap gap-2">
            {weekdays.map((day) => (
              <Chip
                key={day}
                testID={`weekday-${day}`}
                label={t(`worker.weekdays.short.${day}`)}
                selected={selectedDays.includes(day)}
                onPress={() => toggleDay(day)}
              />
            ))}
          </View>
          {daysError ? (
            <Text variant="error" className="mt-2" testID="weekdays-error">
              {t(daysError)}
            </Text>
          ) : null}
        </View>
      ) : null}

      {status === 'unavailable' ? (
        <Text variant="caption" testID="unavailable-note">
          {t('worker.setup.availability.unavailableNote')}
        </Text>
      ) : null}
    </View>
  );
}

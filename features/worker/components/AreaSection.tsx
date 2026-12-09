import { useCallback } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Chip, Text, TextField } from '@/components/ui';
import { CityPicker } from '@/features/catalog/components/CityPicker';

import { distanceOptions } from '../constants';
import type { WorkerFormValues } from '../schemas';
import { errorKey } from './fieldError';

export function AreaSection() {
  const { t } = useTranslation();
  const { control, watch, setValue, formState } = useFormContext<WorkerFormValues>();
  const cityId = watch('cityId');
  const distance = watch('maxDistanceKm');

  const setCity = useCallback((id: number) => setValue('cityId', id, { shouldDirty: true }), [setValue]);

  return (
    <View>
      <CityPicker label={t('worker.setup.area.city')} value={cityId} onChange={setCity} />

      <Text className="mb-2 mt-6 text-sm font-medium text-text">{t('worker.setup.area.distance')}</Text>
      <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
        {distanceOptions.map((km) => (
          <Chip
            key={km}
            testID={`distance-${km}`}
            role="radio"
            label={t('worker.setup.area.km', { km })}
            selected={distance === km}
            onPress={() => setValue('maxDistanceKm', km, { shouldDirty: true })}
          />
        ))}
      </View>

      <Controller
        control={control}
        name="rateMin"
        render={({ field }) => (
          <TextField
            testID="rate-input"
            label={t('worker.setup.area.rate')}
            containerClassName="mt-6"
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            keyboardType="decimal-pad"
            error={errorKey(formState.errors.rateMin) ? t(errorKey(formState.errors.rateMin) as string) : undefined}
          />
        )}
      />
    </View>
  );
}

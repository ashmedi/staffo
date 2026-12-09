import { useEffect } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Button, Chip, Text, TextField } from '@/components/ui';
import { useCities } from '@/features/catalog/hooks';
import { colors } from '@/theme/tokens';

import { distanceOptions } from '../constants';
import type { WorkerFormValues } from '../schemas';
import { errorKey } from './fieldError';

export function AreaSection() {
  const { t } = useTranslation();
  const { control, watch, setValue, formState } = useFormContext<WorkerFormValues>();
  const cities = useCities();
  const cityId = watch('cityId');
  const distance = watch('maxDistanceKm');

  // Only one city exists today: preselect it (it is still shown).
  const onlyCity = cities.data?.length === 1 ? cities.data[0].id : null;
  useEffect(() => {
    if (onlyCity !== null && cityId === null) setValue('cityId', onlyCity);
  }, [onlyCity, cityId, setValue]);

  return (
    <View>
      <Text className="mb-2 text-sm font-medium text-text">{t('worker.setup.area.city')}</Text>
      {cities.isPending ? (
        <ActivityIndicator color={colors.primary} accessibilityLabel={t('common.loading')} />
      ) : cities.isError ? (
        <View>
          <Text variant="error">{t('common.errors.unknown')}</Text>
          <Button variant="ghost" title={t('common.retry')} onPress={() => void cities.refetch()} className="self-start" />
        </View>
      ) : (
        <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
          {cities.data.map((city) => (
            <Chip
              key={city.id}
              testID={`city-${city.id}`}
              role="radio"
              label={city.name}
              selected={cityId === city.id}
              onPress={() => setValue('cityId', city.id, { shouldDirty: true })}
            />
          ))}
        </View>
      )}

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

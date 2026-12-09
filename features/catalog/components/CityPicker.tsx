import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Button, Chip, Text } from '@/components/ui';
import { colors } from '@/theme/tokens';

import { useCities } from '../hooks';

type Props = {
  label: string;
  value: number | null;
  onChange: (cityId: number) => void;
};

/** Single choice from the `cities` table. Preselects the city when there is only one (still shown). */
export function CityPicker({ label, value, onChange }: Props) {
  const { t } = useTranslation();
  const cities = useCities();

  const onlyCity = cities.data?.length === 1 ? cities.data[0].id : null;
  useEffect(() => {
    if (onlyCity !== null && value === null) onChange(onlyCity);
  }, [onlyCity, value, onChange]);

  return (
    <View>
      <Text className="mb-2 text-sm font-medium text-text">{label}</Text>
      {cities.isPending ? (
        <ActivityIndicator color={colors.text} accessibilityLabel={t('common.loading')} />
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
              selected={value === city.id}
              onPress={() => onChange(city.id)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

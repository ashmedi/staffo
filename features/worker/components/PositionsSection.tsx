import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Button, Chip, Text } from '@/components/ui';
import { usePositions } from '@/features/catalog/hooks';
import { colors } from '@/theme/tokens';

import { experienceKeys, type ExperienceKey } from '../constants';
import type { WorkerFormValues } from '../schemas';
import { errorKey } from './fieldError';

export function PositionsSection() {
  const { t } = useTranslation();
  const { watch, setValue, clearErrors, formState } = useFormContext<WorkerFormValues>();
  const positions = usePositions();
  const selected = watch('positions');
  const serverError = errorKey(formState.errors.positions);

  const label = (slug: string, name: string) => t(`positions.${slug}`, { defaultValue: name });

  const toggle = (id: number) => {
    clearErrors('positions');
    const next = selected.some((p) => p.positionId === id)
      ? selected.filter((p) => p.positionId !== id)
      : [...selected, { positionId: id, experience: null }];
    setValue('positions', next, { shouldDirty: true });
  };

  const setExperience = (id: number, experience: ExperienceKey) => {
    clearErrors('positions');
    setValue(
      'positions',
      selected.map((p) => (p.positionId === id ? { ...p, experience } : p)),
      { shouldDirty: true },
    );
  };

  if (positions.isPending) {
    return <ActivityIndicator color={colors.primary} accessibilityLabel={t('common.loading')} />;
  }
  if (positions.isError) {
    return (
      <View>
        <Text variant="error">{t('common.errors.unknown')}</Text>
        <Button variant="ghost" title={t('common.retry')} onPress={() => void positions.refetch()} className="self-start" />
      </View>
    );
  }
  if (positions.data.length === 0) {
    return <Text variant="caption">{t('worker.setup.positions.empty')}</Text>;
  }

  return (
    <View>
      <View className="flex-row flex-wrap gap-2">
        {positions.data.map((p) => (
          <Chip
            key={p.id}
            testID={`position-chip-${p.slug}`}
            label={label(p.slug, p.name)}
            selected={selected.some((s) => s.positionId === p.id)}
            onPress={() => toggle(p.id)}
          />
        ))}
      </View>
      {selected.map((sel) => {
        const position = positions.data.find((p) => p.id === sel.positionId);
        if (!position) return null;
        return (
          <View key={sel.positionId} className="mt-6">
            <Text variant="heading">
              {label(position.slug, position.name)}: {t('worker.setup.positions.experience')}
            </Text>
            <View accessibilityRole="radiogroup" className="mt-2 flex-row flex-wrap gap-2">
              {experienceKeys.map((key) => (
                <Chip
                  key={key}
                  testID={`experience-${key}`}
                  role="radio"
                  label={t(`worker.experience.${key}`)}
                  selected={sel.experience === key}
                  onPress={() => setExperience(sel.positionId, key)}
                />
              ))}
            </View>
          </View>
        );
      })}
      {serverError ? (
        <Text variant="error" className="mt-4" testID="positions-error">
          {t(serverError)}
        </Text>
      ) : null}
    </View>
  );
}

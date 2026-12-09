import { useCallback } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text, TextField } from '@/components/ui';
import { CityPicker } from '@/features/catalog/components/CityPicker';

import type { CompanyFormValues } from '../schemas';
import { errorKey } from './fieldError';

type FieldName = keyof CompanyFormValues;

function useFieldError() {
  const { t } = useTranslation();
  const { formState } = useFormContext<CompanyFormValues>();
  return (name: FieldName) => {
    const key = errorKey(formState.errors[name]);
    return key ? t(key) : undefined;
  };
}

/** Name, NIP and the read-only industry. `lockIdentity` disables name and NIP (verified company). */
export function CompanySection({ lockIdentity = false }: { lockIdentity?: boolean }) {
  const { t } = useTranslation();
  const { control } = useFormContext<CompanyFormValues>();
  const fieldError = useFieldError();

  return (
    <View>
      <Controller
        control={control}
        name="name"
        render={({ field }) => (
          <TextField
            testID="company-name"
            label={t('employer.setup.company.name')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            editable={!lockIdentity}
            autoCapitalize="words"
            error={fieldError('name')}
          />
        )}
      />
      <Controller
        control={control}
        name="taxId"
        render={({ field }) => (
          <TextField
            testID="company-tax-id"
            label={t('employer.setup.company.taxId')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            editable={!lockIdentity}
            keyboardType="number-pad"
            error={fieldError('taxId')}
          />
        )}
      />
      {lockIdentity ? (
        <Text variant="caption" className="-mt-2 mb-4" testID="company-locked-note">
          {t('employer.edit.locked')}
        </Text>
      ) : null}
      <Text className="mb-2 text-sm font-medium text-text">{t('employer.setup.company.industry')}</Text>
      <Text testID="company-industry">{t('employer.setup.company.industryValue')}</Text>
    </View>
  );
}

export function VenueSection() {
  const { t } = useTranslation();
  const { control, watch, setValue } = useFormContext<CompanyFormValues>();
  const fieldError = useFieldError();
  const cityId = watch('cityId');
  const setCity = useCallback((id: number) => setValue('cityId', id, { shouldDirty: true }), [setValue]);

  return (
    <View>
      <Controller
        control={control}
        name="locationName"
        render={({ field }) => (
          <TextField
            testID="venue-name"
            label={t('employer.setup.location.name')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            autoCapitalize="words"
            error={fieldError('locationName')}
          />
        )}
      />
      <Controller
        control={control}
        name="address"
        render={({ field }) => (
          <TextField
            testID="venue-address"
            label={t('employer.setup.location.address')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            autoComplete="street-address"
            error={fieldError('address')}
          />
        )}
      />
      <CityPicker label={t('employer.setup.location.city')} value={cityId} onChange={setCity} />
    </View>
  );
}

export function EmployerContactSection() {
  const { t } = useTranslation();
  const { control } = useFormContext<CompanyFormValues>();
  const fieldError = useFieldError();

  return (
    <Controller
      control={control}
      name="phone"
      render={({ field }) => (
        <TextField
          testID="employer-phone"
          label={t('employer.setup.contact.phone')}
          helper={t('employer.setup.contact.phoneHelp')}
          value={field.value}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          error={fieldError('phone')}
        />
      )}
    />
  );
}

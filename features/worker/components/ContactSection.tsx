import { Controller, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { TextField } from '@/components/ui';

import { BIO_MAX_LENGTH } from '../constants';
import type { WorkerFormValues } from '../schemas';
import { errorKey } from './fieldError';

export function ContactSection() {
  const { t } = useTranslation();
  const { control, formState } = useFormContext<WorkerFormValues>();
  const phoneError = errorKey(formState.errors.phone);
  const bioError = errorKey(formState.errors.bio);

  return (
    <View>
      <Controller
        control={control}
        name="phone"
        render={({ field }) => (
          <TextField
            testID="phone-input"
            label={t('worker.setup.contact.phone')}
            helper={t('worker.setup.contact.phoneHelp')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            keyboardType="phone-pad"
            textContentType="telephoneNumber"
            autoComplete="tel"
            error={phoneError ? t(phoneError) : undefined}
          />
        )}
      />
      <Controller
        control={control}
        name="bio"
        render={({ field }) => (
          <TextField
            testID="bio-input"
            label={t('worker.setup.contact.bio')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            multiline
            counter={{ max: BIO_MAX_LENGTH }}
            error={bioError ? t(bioError) : undefined}
          />
        )}
      />
    </View>
  );
}

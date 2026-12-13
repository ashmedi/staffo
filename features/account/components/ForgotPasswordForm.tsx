import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button, TextField } from '@/components/ui';
import { FormError } from '@/features/auth/components/FormError';

import { mapCodeError, type CodeErrorKey } from '../errors';
import { useSendResetCode } from '../hooks';
import { forgotSchema, type ForgotInput, type ForgotValues } from '../schemas';

/** The result is the same whether or not the address is registered. */
export function ForgotPasswordForm({ onSent }: { onSent: (email: string) => void }) {
  const { t } = useTranslation();
  const send = useSendResetCode();
  const [formError, setFormError] = useState<CodeErrorKey | null>(null);
  const { control, handleSubmit, formState } = useForm<ForgotInput, unknown, ForgotValues>({
    resolver: zodResolver(forgotSchema),
    defaultValues: { email: '' },
  });
  const busy = formState.isSubmitting || send.isPending;

  const submit = handleSubmit(async ({ email }) => {
    setFormError(null);
    try {
      await send.mutateAsync(email);
      onSent(email);
    } catch (error) {
      setFormError(mapCodeError(error));
    }
  });

  return (
    <>
      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <TextField
            testID="forgot-email"
            label={t('auth.fields.email')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message ? t(fieldState.error.message) : undefined}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
          />
        )}
      />
      <FormError testID="forgot-error" message={formError ? t(formError) : undefined} />
      <Button testID="forgot-submit" title={t('account.forgot.send')} loading={busy} onPress={() => void submit()} />
    </>
  );
}

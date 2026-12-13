import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button, Text, TextField } from '@/components/ui';
import { FormError } from '@/features/auth/components/FormError';

import { mapCodeError, type CodeErrorKey } from '../errors';
import { useCountdown, useResendSignupCode, useVerifySignupCode } from '../hooks';
import { codeSchema, sanitizeCode, type CodeValues } from '../schemas';

export const RESEND_SECONDS = 60;

export type VerifyEmailFormProps = {
  email: string;
  onChangeEmail: () => void;
  onSignIn: () => void;
};

export function VerifyEmailForm({ email, onChangeEmail, onSignIn }: VerifyEmailFormProps) {
  const { t } = useTranslation();
  const verify = useVerifySignupCode();
  const resend = useResendSignupCode();
  const { secondsLeft, restart } = useCountdown(RESEND_SECONDS);
  const [formError, setFormError] = useState<CodeErrorKey | null>(null);

  const { control, handleSubmit, formState } = useForm<CodeValues>({
    resolver: zodResolver(codeSchema),
    defaultValues: { code: '' },
  });

  // Stays busy after success: the route guard replaces this screen once the session arrives.
  const busy = formState.isSubmitting || verify.isPending || verify.isSuccess;

  const submit = handleSubmit(async ({ code }) => {
    setFormError(null);
    try {
      await verify.mutateAsync({ email, code });
    } catch (error) {
      setFormError(mapCodeError(error));
    }
  });

  const onResend = async () => {
    if (resend.isPending) return;
    setFormError(null);
    try {
      await resend.mutateAsync(email);
      restart();
    } catch (error) {
      const key = mapCodeError(error);
      setFormError(key);
      // The server is still counting: wait again before the next try.
      if (key === 'account.errors.tooManyRequests') restart();
    }
  };

  return (
    <>
      <Controller
        control={control}
        name="code"
        render={({ field, fieldState }) => (
          <TextField
            testID="verify-code"
            label={t('account.verify.code')}
            helper={t('account.verify.hint')}
            value={field.value}
            onChangeText={(text) => field.onChange(sanitizeCode(text))}
            onBlur={field.onBlur}
            error={fieldState.error?.message ? t(fieldState.error.message) : undefined}
            autoFocus
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            returnKeyType="done"
            onSubmitEditing={() => void submit()}
          />
        )}
      />
      <FormError testID="verify-error" message={formError ? t(formError) : undefined} />
      <Button
        testID="verify-submit"
        title={t('account.verify.confirm')}
        loading={busy}
        onPress={() => void submit()}
      />
      {secondsLeft > 0 ? (
        <Text variant="caption" testID="verify-countdown" className="mt-4 py-3 text-center">
          {t('account.verify.resendIn', { seconds: secondsLeft })}
        </Text>
      ) : (
        <Button
          testID="verify-resend"
          variant="secondary"
          title={t('account.verify.resend')}
          loading={resend.isPending}
          onPress={() => void onResend()}
          className="mt-4"
        />
      )}
      <Button
        testID="verify-change-email"
        variant="ghost"
        title={t('account.verify.changeEmail')}
        onPress={onChangeEmail}
        className="mt-2"
      />
      <Button testID="verify-sign-in" variant="ghost" title={t('auth.register.goToLogin')} onPress={onSignIn} />
    </>
  );
}

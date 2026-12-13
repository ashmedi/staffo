import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button, TextField, type TextFieldHandle } from '@/components/ui';
import { mapCodeError, type CodeErrorKey } from '@/features/account/errors';
import { useResendSignupCode } from '@/features/account/hooks';

import { mapAuthError, type AuthErrorKey } from '../errors';
import { useSignIn } from '../hooks';
import { loginSchema, type LoginInput, type LoginValues } from '../schemas';
import { FormError } from './FormError';

export type LoginFormProps = {
  /** Called when the address is not confirmed yet, after a new code was requested. */
  onUnconfirmed?: (email: string) => void;
};

export function LoginForm({ onUnconfirmed }: LoginFormProps) {
  const { t } = useTranslation();
  const signIn = useSignIn();
  const resend = useResendSignupCode();
  const [formError, setFormError] = useState<AuthErrorKey | CodeErrorKey | null>(null);
  const passwordRef = useRef<TextFieldHandle>(null);

  const { control, handleSubmit, formState } = useForm<LoginInput, unknown, LoginValues>({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await signIn.mutateAsync(values);
      // On success the auth listener updates the session and the route guard opens the app.
    } catch (error) {
      if ((error as { code?: unknown } | null)?.code === 'email_not_confirmed') {
        await confirmAddress(values.email);
      } else {
        setFormError(mapAuthError(error));
      }
    }
  });

  const confirmAddress = async (email: string) => {
    try {
      await resend.mutateAsync(email);
    } catch (error) {
      const key = mapCodeError(error);
      // Rate limited means a code went out moments ago: the user can still type it.
      if (key !== 'account.errors.tooManyRequests') {
        setFormError(key);
        return;
      }
    }
    onUnconfirmed?.(email);
  };

  const onSubmit = () => void submit();

  const busy = formState.isSubmitting || signIn.isPending || resend.isPending;

  return (
    <>
      <Controller
        control={control}
        name="email"
        render={({ field, fieldState }) => (
          <TextField
            testID="login-email"
            label={t('auth.fields.email')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message ? t(fieldState.error.message) : undefined}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            textContentType="emailAddress"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
          />
        )}
      />
      <Controller
        control={control}
        name="password"
        render={({ field, fieldState }) => (
          <TextField
            ref={passwordRef}
            testID="login-password"
            password
            label={t('auth.fields.password')}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message ? t(fieldState.error.message) : undefined}
            autoCapitalize="none"
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={onSubmit}
          />
        )}
      />
      <FormError testID="login-error" message={formError ? t(formError) : undefined} />
      <Button testID="login-submit" title={t('auth.login.submit')} loading={busy} onPress={onSubmit} />
    </>
  );
}

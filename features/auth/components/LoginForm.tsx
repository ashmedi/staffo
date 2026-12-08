import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button, TextField, type TextFieldHandle } from '@/components/ui';

import { mapAuthError, type AuthErrorKey } from '../errors';
import { useSignIn } from '../hooks';
import { loginSchema, type LoginInput, type LoginValues } from '../schemas';
import { FormError } from './FormError';

export function LoginForm() {
  const { t } = useTranslation();
  const signIn = useSignIn();
  const [formError, setFormError] = useState<AuthErrorKey | null>(null);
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
      setFormError(mapAuthError(error));
    }
  });

  const onSubmit = () => void submit();

  const busy = formState.isSubmitting || signIn.isPending;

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

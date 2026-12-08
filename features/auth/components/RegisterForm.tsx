import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { Controller, useForm, type FieldPath } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { View, type TextInputProps } from 'react-native';

import { Button, Text, TextField, type TextFieldHandle } from '@/components/ui';

import { mapAuthError, type AuthErrorKey } from '../errors';
import { useSignUp } from '../hooks';
import { registerSchema, type RegisterInput, type RegisterValues } from '../schemas';
import { FormError } from './FormError';

export type RegisterFormProps = {
  /** Called when sign-up succeeded but no session was returned (email confirmation enabled). */
  onConfirmationRequired?: () => void;
};

type FieldConfig = {
  name: FieldPath<RegisterInput>;
  testID: string;
  labelKey: string;
  helperKey?: string;
  password?: boolean;
  inputProps: TextInputProps;
};

const fields: FieldConfig[] = [
  {
    name: 'firstName',
    testID: 'register-first-name',
    labelKey: 'auth.fields.firstName',
    inputProps: { autoCapitalize: 'words', autoComplete: 'given-name', textContentType: 'givenName' },
  },
  {
    name: 'email',
    testID: 'register-email',
    labelKey: 'auth.fields.email',
    inputProps: {
      autoCapitalize: 'none',
      autoComplete: 'email',
      keyboardType: 'email-address',
      textContentType: 'emailAddress',
    },
  },
  {
    name: 'password',
    testID: 'register-password',
    labelKey: 'auth.fields.password',
    helperKey: 'auth.fields.passwordHelper',
    password: true,
    inputProps: { autoCapitalize: 'none', autoComplete: 'new-password', textContentType: 'newPassword' },
  },
  {
    name: 'passwordRepeat',
    testID: 'register-password-repeat',
    labelKey: 'auth.fields.passwordRepeat',
    password: true,
    inputProps: { autoCapitalize: 'none', autoComplete: 'new-password', textContentType: 'newPassword' },
  },
];

export function RegisterForm({ onConfirmationRequired }: RegisterFormProps) {
  const { t } = useTranslation();
  const signUp = useSignUp();
  const [formError, setFormError] = useState<AuthErrorKey | null>(null);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const refs = useRef<(TextFieldHandle | null)[]>([]);

  const { control, handleSubmit, formState } = useForm<RegisterInput, unknown, RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: { firstName: '', email: '', password: '', passwordRepeat: '' },
  });

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const { session } = await signUp.mutateAsync(values);
      if (!session) {
        setNeedsConfirmation(true);
        onConfirmationRequired?.();
      }
      // With a session, the auth listener updates state and the route guard opens the app.
    } catch (error) {
      setFormError(mapAuthError(error));
    }
  });

  const onSubmit = () => void submit();

  if (needsConfirmation) {
    return (
      <View testID="register-confirm-email" accessibilityLiveRegion="polite">
        <Text variant="heading" className="mb-2">
          {t('auth.register.confirmEmailTitle')}
        </Text>
        <Text variant="body">{t('auth.register.confirmEmailBody')}</Text>
      </View>
    );
  }

  const busy = formState.isSubmitting || signUp.isPending;

  return (
    <>
      {fields.map((f, index) => {
        const isLast = index === fields.length - 1;
        return (
          <Controller
            key={f.name}
            control={control}
            name={f.name}
            render={({ field, fieldState }) => (
              <TextField
                ref={(el) => {
                  refs.current[index] = el;
                }}
                testID={f.testID}
                label={t(f.labelKey)}
                helper={f.helperKey ? t(f.helperKey) : undefined}
                password={f.password}
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message ? t(fieldState.error.message) : undefined}
                returnKeyType={isLast ? 'done' : 'next'}
                submitBehavior={isLast ? 'blurAndSubmit' : 'submit'}
                onSubmitEditing={isLast ? onSubmit : () => refs.current[index + 1]?.focus()}
                {...f.inputProps}
              />
            )}
          />
        );
      })}
      <FormError testID="register-error" message={formError ? t(formError) : undefined} />
      <Button testID="register-submit" title={t('auth.register.submit')} loading={busy} onPress={onSubmit} />
    </>
  );
}

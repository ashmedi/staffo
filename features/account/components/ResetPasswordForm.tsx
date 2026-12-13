import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Button, Text, TextField } from '@/components/ui';
import * as authApi from '@/features/auth/api';
import { FormError } from '@/features/auth/components/FormError';
import { useSession } from '@/features/auth/hooks';

import * as accountApi from '../api';
import { isRefusedPassword, mapCodeError, type CodeErrorKey } from '../errors';
import { useCountdown, useSendResetCode } from '../hooks';
import { resetSchema, sanitizeCode, type ResetValues } from '../schemas';
import { RESEND_SECONDS } from './VerifyEmailForm';

type ErrorKey = CodeErrorKey | 'account.errors.password';

/**
 * Two steps behind one button: the code creates a session, then the password is changed. While in
 * between, the recovery flag keeps the app closed. A refused password can be retried; anything
 * else after the code ends the session.
 */
export function ResetPasswordForm({ email, onCancel }: { email: string; onCancel: () => void }) {
  const { t } = useTranslation();
  const { setRecovering } = useSession();
  const resend = useSendResetCode();
  const { secondsLeft, restart } = useCountdown(RESEND_SECONDS);
  const [formError, setFormError] = useState<ErrorKey | null>(null);
  const [verified, setVerified] = useState(false);
  const [done, setDone] = useState(false);
  // True while there is a session with the old password.
  const openSession = useRef(false);

  const { control, handleSubmit, setError, formState } = useForm<ResetValues>({
    resolver: zodResolver(resetSchema),
    defaultValues: { code: '', password: '', passwordRepeat: '' },
  });
  const busy = formState.isSubmitting || done;

  const abandon = useRef(async () => {});
  abandon.current = async () => {
    if (!openSession.current) return;
    openSession.current = false;
    await authApi.signOut().catch(() => undefined);
    setVerified(false);
    setRecovering(false);
  };
  // Leaving the screen midway must not leave the session behind.
  useEffect(() => () => void abandon.current(), []);

  const submit = handleSubmit(async ({ code, password }) => {
    setFormError(null);
    if (!openSession.current) {
      // Before the call: the session arrives while it is still running.
      setRecovering(true);
      try {
        await accountApi.verifyRecoveryCode({ email, code });
      } catch (error) {
        setRecovering(false);
        setFormError(mapCodeError(error));
        return;
      }
      openSession.current = true;
      setVerified(true);
    }
    try {
      await accountApi.updatePassword(password);
    } catch (error) {
      if (isRefusedPassword(error)) {
        setError('password', { message: 'account.errors.password' });
        return;
      }
      setFormError(mapCodeError(error));
      await abandon.current();
      return;
    }
    openSession.current = false;
    setDone(true);
    // The guard now opens the app.
    setRecovering(false);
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
      if (key === 'account.errors.tooManyRequests') restart();
    }
  };

  const fields = [
    { name: 'code', testID: 'reset-code', label: t('account.verify.code') },
    { name: 'password', testID: 'reset-password-new', label: t('account.reset.password') },
    { name: 'passwordRepeat', testID: 'reset-password-repeat', label: t('auth.fields.passwordRepeat') },
  ] as const;

  return (
    <>
      <TextField testID="reset-email" label={t('auth.fields.email')} value={email} editable={false} />
      {fields.map(({ name, testID, label }) => (
        <Controller
          key={name}
          control={control}
          name={name}
          render={({ field, fieldState }) => (
            <TextField
              testID={testID}
              label={label}
              value={field.value}
              onBlur={field.onBlur}
              error={fieldState.error?.message ? t(fieldState.error.message) : undefined}
              {...(name === 'code'
                ? {
                    onChangeText: (text: string) => field.onChange(sanitizeCode(text)),
                    keyboardType: 'number-pad' as const,
                    autoComplete: 'one-time-code' as const,
                    textContentType: 'oneTimeCode' as const,
                    // The code is already used up once it was accepted.
                    editable: !verified,
                  }
                : {
                    onChangeText: field.onChange,
                    password: true,
                    autoCapitalize: 'none' as const,
                    autoComplete: 'new-password' as const,
                    textContentType: 'newPassword' as const,
                  })}
            />
          )}
        />
      ))}
      <FormError testID="reset-error" message={formError ? t(formError) : undefined} />
      <Button testID="reset-submit" title={t('account.reset.submit')} loading={busy} onPress={() => void submit()} />
      {verified ? null : secondsLeft > 0 ? (
        <Text variant="caption" testID="reset-countdown" className="mt-4 py-3 text-center">
          {t('account.verify.resendIn', { seconds: secondsLeft })}
        </Text>
      ) : (
        <Button
          testID="reset-resend"
          variant="secondary"
          title={t('account.verify.resend')}
          loading={resend.isPending}
          onPress={() => void onResend()}
          className="mt-4"
        />
      )}
      <Button
        testID="reset-cancel"
        variant="ghost"
        title={t('account.reset.cancel')}
        disabled={busy}
        onPress={() => void abandon.current().then(onCancel)}
        className="mt-2"
      />
    </>
  );
}

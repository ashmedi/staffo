import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import * as authApi from '@/features/auth/api';
import { LoginForm } from '@/features/auth/components/LoginForm';

import * as api from '../api';
import { VerifyEmailForm } from '../components/VerifyEmailForm';
import { mapCodeError } from '../errors';
import { codeSchema, sanitizeCode } from '../schemas';

jest.mock('../api');
jest.mock('@/features/auth/api');
const verifyCode = jest.mocked(api.verifySignupCode);
const resendCode = jest.mocked(api.resendSignupCode);
const signIn = jest.mocked(authApi.signIn);

function Wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: Infinity } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const renderForm = (props: Partial<{ onChangeEmail: () => void; onSignIn: () => void }> = {}) =>
  render(<VerifyEmailForm email="ania@example.com" onChangeEmail={jest.fn()} onSignIn={jest.fn()} {...props} />, {
    wrapper: Wrapper,
  });

const enter = async (code: string) => {
  await fireEvent.changeText(screen.getByTestId('verify-code'), code);
  await fireEvent.press(screen.getByTestId('verify-submit'));
};

const wait = (seconds: number) => act(() => jest.advanceTimersByTimeAsync(seconds * 1000));

beforeEach(() => {
  jest.resetAllMocks();
});

describe('code rules', () => {
  it('keeps at most 6 digits of what was typed or pasted', () => {
    expect(sanitizeCode('123 456')).toBe('123456');
    expect(sanitizeCode('12-34-56-78')).toBe('123456');
    expect(sanitizeCode('ab1')).toBe('1');
  });

  it('requires exactly 6 digits', () => {
    expect(codeSchema.safeParse({ code: '12345' }).success).toBe(false);
    expect(codeSchema.safeParse({ code: '123456' }).success).toBe(true);
  });

  it.each([
    [{ code: 'otp_expired', status: 403 }, 'account.errors.codeInvalid'],
    [{ code: 'over_email_send_rate_limit', status: 429 }, 'account.errors.tooManyRequests'],
    [{ code: 'over_request_rate_limit', status: 429 }, 'account.errors.tooManyRequests'],
    [{ name: 'AuthRetryableFetchError' }, 'common.errors.network'],
  ])('maps %j', (error, key) => {
    expect(mapCodeError(error)).toBe(key);
  });
});

describe('VerifyEmailForm', () => {
  it('does not send a code that is too short', async () => {
    await renderForm();
    await enter('123');
    await waitFor(() => expect(screen.getByTestId('verify-code-error')).toHaveTextContent('Kod ma 6 cyfr'));
    expect(verifyCode).not.toHaveBeenCalled();
  });

  it('sends the address with a pasted code', async () => {
    verifyCode.mockResolvedValue(undefined);
    await renderForm();
    await enter('123 456');
    await waitFor(() => expect(verifyCode).toHaveBeenCalledTimes(1));
    expect(verifyCode.mock.calls[0]?.[0]).toEqual({ email: 'ania@example.com', code: '123456' });
  });

  it('shows a message for a wrong or expired code and allows another try', async () => {
    verifyCode.mockRejectedValue({ code: 'otp_expired', status: 403 });
    await renderForm();
    await enter('000000');
    await waitFor(() =>
      expect(screen.getByTestId('verify-error')).toHaveTextContent('Kod jest nieprawidłowy lub wygasł.'),
    );
    expect(screen.getByTestId('verify-submit')).not.toBeDisabled();
  });

  it('offers to change the address or sign in', async () => {
    const onChangeEmail = jest.fn();
    const onSignIn = jest.fn();
    await renderForm({ onChangeEmail, onSignIn });
    await fireEvent.press(screen.getByTestId('verify-change-email'));
    await fireEvent.press(screen.getByTestId('verify-sign-in'));
    expect(onChangeEmail).toHaveBeenCalledTimes(1);
    expect(onSignIn).toHaveBeenCalledTimes(1);
  });

  describe('resend', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('is available after 60 seconds, and the countdown restarts after sending', async () => {
      resendCode.mockResolvedValue(undefined);
      await renderForm();
      expect(screen.getByTestId('verify-countdown')).toHaveTextContent('Ponownie za 60 s');
      expect(screen.queryByTestId('verify-resend')).toBeNull();

      await wait(60);
      await fireEvent.press(screen.getByTestId('verify-resend'));
      await wait(0);

      expect(resendCode.mock.calls[0]?.[0]).toBe('ania@example.com');
      expect(screen.getByTestId('verify-countdown')).toHaveTextContent('Ponownie za 60 s');
    });

    it('shows the rate limit and counts down again', async () => {
      resendCode.mockRejectedValue({ code: 'over_email_send_rate_limit', status: 429 });
      await renderForm();
      await wait(60);
      await fireEvent.press(screen.getByTestId('verify-resend'));
      await wait(0);

      expect(screen.getByTestId('verify-error')).toHaveTextContent(/Zbyt wiele prób/);
      expect(screen.getByTestId('verify-countdown')).toBeOnTheScreen();
    });
  });
});

describe('login with an unconfirmed address', () => {
  const logIn = async (onUnconfirmed: (email: string) => void) => {
    signIn.mockRejectedValue({ code: 'email_not_confirmed', status: 400 });
    await render(<LoginForm onUnconfirmed={onUnconfirmed} />, { wrapper: Wrapper });
    await fireEvent.changeText(screen.getByTestId('login-email'), 'ania@example.com');
    await fireEvent.changeText(screen.getByTestId('login-password'), 'password1');
    await fireEvent.press(screen.getByTestId('login-submit'));
  };

  it('sends a new code and opens the code screen', async () => {
    const onUnconfirmed = jest.fn();
    resendCode.mockResolvedValue(undefined);
    await logIn(onUnconfirmed);
    await waitFor(() => expect(onUnconfirmed.mock.calls).toEqual([['ania@example.com']]));
    expect(resendCode.mock.calls[0]?.[0]).toBe('ania@example.com');
  });

  it('opens the code screen when a code was sent moments ago', async () => {
    const onUnconfirmed = jest.fn();
    resendCode.mockRejectedValue({ code: 'over_email_send_rate_limit', status: 429 });
    await logIn(onUnconfirmed);
    await waitFor(() => expect(onUnconfirmed).toHaveBeenCalled());
  });

  it('stays on login with a message when the code cannot be sent', async () => {
    const onUnconfirmed = jest.fn();
    resendCode.mockRejectedValue({ name: 'AuthRetryableFetchError' });
    await logIn(onUnconfirmed);
    await waitFor(() => expect(screen.getByTestId('login-error')).toHaveTextContent(/Brak połączenia/));
    expect(onUnconfirmed).not.toHaveBeenCalled();
  });
});

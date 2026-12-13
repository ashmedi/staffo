import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import * as authApi from '@/features/auth/api';

import * as api from '../api';
import { ForgotPasswordForm } from '../components/ForgotPasswordForm';
import { ResetPasswordForm } from '../components/ResetPasswordForm';

jest.mock('../api');
jest.mock('@/features/auth/api');
const sendReset = jest.mocked(api.sendResetCode);
const verify = jest.mocked(api.verifyRecoveryCode);
const update = jest.mocked(api.updatePassword);
const signOut = jest.mocked(authApi.signOut);

const mockSetRecovering = jest.fn();
jest.mock('@/features/auth/hooks', () => ({
  useSession: () => ({ session: null, setRecovering: mockSetRecovering }),
  useSignOut: () => ({ mutate: jest.fn() }),
}));

function Wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: Infinity } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  jest.resetAllMocks();
  signOut.mockResolvedValue(undefined);
});

describe('ForgotPasswordForm', () => {
  const ask = async (onSent: (email: string) => void) => {
    await render(<ForgotPasswordForm onSent={onSent} />, { wrapper: Wrapper });
    await fireEvent.changeText(screen.getByTestId('forgot-email'), ' Ania@Example.com ');
    await fireEvent.press(screen.getByTestId('forgot-submit'));
  };

  it('sends the code and continues', async () => {
    const onSent = jest.fn();
    sendReset.mockResolvedValue(undefined);
    await ask(onSent);
    await waitFor(() => expect(onSent.mock.calls).toEqual([['ania@example.com']]));
  });

  it('shows the rate limit and stays', async () => {
    const onSent = jest.fn();
    sendReset.mockRejectedValue({ code: 'over_email_send_rate_limit', status: 429 });
    await ask(onSent);
    await waitFor(() => expect(screen.getByTestId('forgot-error')).toHaveTextContent(/Zbyt wiele prób/));
    expect(onSent).not.toHaveBeenCalled();
  });
});

describe('ResetPasswordForm', () => {
  const submit = async (code = '123456', password = 'new-password', repeat = password) => {
    await fireEvent.changeText(screen.getByTestId('reset-code'), code);
    await fireEvent.changeText(screen.getByTestId('reset-password-new'), password);
    await fireEvent.changeText(screen.getByTestId('reset-password-repeat'), repeat);
    await fireEvent.press(screen.getByTestId('reset-submit'));
  };
  const open = () => render(<ResetPasswordForm email="ania@example.com" onCancel={jest.fn()} />, { wrapper: Wrapper });
  const flag = () => mockSetRecovering.mock.calls.map((c) => c[0]);

  it('validates before calling anything', async () => {
    await open();
    await submit('123456', 'short', 'other');
    await waitFor(() => expect(screen.getByTestId('reset-password-new-error')).toBeOnTheScreen());
    expect(verify).not.toHaveBeenCalled();
  });

  it('sets the recovery flag before the code and clears it after the new password', async () => {
    verify.mockImplementation(async () => {
      expect(flag()).toEqual([true]);
    });
    update.mockResolvedValue(undefined);
    await open();
    await submit();
    await waitFor(() => expect(flag()).toEqual([true, false]));
    expect(update).toHaveBeenCalledWith('new-password');
    expect(signOut).not.toHaveBeenCalled();
  });

  it('clears the flag and keeps the form when the code is wrong', async () => {
    verify.mockRejectedValue({ code: 'otp_expired', status: 403 });
    await open();
    await submit();
    await waitFor(() => expect(screen.getByTestId('reset-error')).toHaveTextContent(/nieprawidłowy lub wygasł/));
    expect(flag()).toEqual([true, false]);
    expect(update).not.toHaveBeenCalled();
  });

  it('lets a refused password be retried without using the code again', async () => {
    verify.mockResolvedValue(undefined);
    update.mockRejectedValueOnce({ code: 'same_password', status: 422 }).mockResolvedValue(undefined);
    await open();
    await submit();
    await waitFor(() => expect(screen.getByTestId('reset-password-new-error')).toHaveTextContent(/silniejsze/));
    expect(flag()).toEqual([true]);
    expect(signOut).not.toHaveBeenCalled();

    await submit('123456', 'another-password');
    await waitFor(() => expect(flag()).toEqual([true, false]));
    expect(verify).toHaveBeenCalledTimes(1);
  });

  it('signs out on any other failure after the code', async () => {
    verify.mockResolvedValue(undefined);
    update.mockRejectedValue({ message: 'Network request failed' });
    await open();
    await submit();
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(flag()).toEqual([true, false]));
    expect(screen.getByTestId('reset-error')).toHaveTextContent(/Brak połączenia/);
  });

  it('signs out when the screen is left midway', async () => {
    verify.mockResolvedValue(undefined);
    update.mockRejectedValue({ code: 'weak_password', status: 422 });
    const view = await open();
    await submit();
    await waitFor(() => expect(screen.getByTestId('reset-password-new-error')).toBeOnTheScreen());
    await view.unmount();
    await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
  });
});

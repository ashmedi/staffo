import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import * as api from '../api';
import { RegisterForm } from '../components/RegisterForm';

jest.mock('../api');
const signUp = jest.mocked(api.signUp);

function Wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: Infinity } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

async function fill(values: Partial<Record<'name' | 'email' | 'password' | 'repeat', string>>) {
  if (values.name !== undefined) await fireEvent.changeText(screen.getByTestId('register-first-name'), values.name);
  if (values.email !== undefined) await fireEvent.changeText(screen.getByTestId('register-email'), values.email);
  if (values.password !== undefined)
    await fireEvent.changeText(screen.getByTestId('register-password'), values.password);
  if (values.repeat !== undefined)
    await fireEvent.changeText(screen.getByTestId('register-password-repeat'), values.repeat);
}

describe('RegisterForm', () => {
  beforeEach(() => signUp.mockReset());

  it('shows validation errors on submit and does not call the API', async () => {
    await render(<RegisterForm />, { wrapper: Wrapper });
    await fill({ email: 'bad', password: 'short', repeat: 'other' });
    await fireEvent.press(screen.getByTestId('register-submit'));

    await waitFor(() => expect(screen.getByTestId('register-first-name-error')).toBeOnTheScreen());
    expect(screen.getByTestId('register-first-name-error')).toHaveTextContent('To pole jest wymagane');
    expect(screen.getByTestId('register-email-error')).toHaveTextContent('Podaj poprawny adres e-mail');
    expect(screen.getByTestId('register-password-error')).toHaveTextContent(
      'Hasło musi mieć co najmniej 8 znaków',
    );
    expect(screen.getByTestId('register-password-repeat-error')).toHaveTextContent('Hasła nie są takie same');
    expect(signUp).not.toHaveBeenCalled();
  });

  it('shows an error after the first blur', async () => {
    await render(<RegisterForm />, { wrapper: Wrapper });
    expect(screen.queryByTestId('register-email-error')).toBeNull();
    await fill({ email: 'bad' });
    expect(screen.queryByTestId('register-email-error')).toBeNull();
    await fireEvent(screen.getByTestId('register-email'), 'blur');
    await waitFor(() =>
      expect(screen.getByTestId('register-email-error')).toHaveTextContent('Podaj poprawny adres e-mail'),
    );
  });

  it('calls sign-up with the normalised payload', async () => {
    signUp.mockResolvedValue({ user: null, session: { access_token: 'x' } } as never);
    await render(<RegisterForm />, { wrapper: Wrapper });
    await fill({ name: ' Ania ', email: ' Ania@Example.com ', password: 'password1', repeat: 'password1' });
    await fireEvent.press(screen.getByTestId('register-submit'));

    await waitFor(() => expect(signUp).toHaveBeenCalledTimes(1));
    expect(signUp.mock.calls[0]?.[0]).toEqual({
      firstName: 'Ania',
      email: 'ania@example.com',
      password: 'password1',
      passwordRepeat: 'password1',
    });
  });

  it('asks for the confirmation code when no session is returned', async () => {
    signUp.mockResolvedValue({ user: { id: 'u1' }, session: null } as never);
    const onConfirmationRequired = jest.fn();
    await render(<RegisterForm onConfirmationRequired={onConfirmationRequired} />, { wrapper: Wrapper });
    await fill({ name: 'Ania', email: ' Ania@Example.com ', password: 'password1', repeat: 'password1' });
    await fireEvent.press(screen.getByTestId('register-submit'));

    // The address only, never the password.
    await waitFor(() => expect(onConfirmationRequired.mock.calls).toEqual([['ania@example.com']]));
  });

  it('shows a translated, mapped API error', async () => {
    signUp.mockRejectedValue({ code: 'user_already_exists', status: 422 });
    await render(<RegisterForm />, { wrapper: Wrapper });
    await fill({ name: 'Ania', email: 'ania@example.com', password: 'password1', repeat: 'password1' });
    await fireEvent.press(screen.getByTestId('register-submit'));

    await waitFor(() =>
      expect(screen.getByTestId('register-error')).toHaveTextContent('Konto z tym adresem e-mail już istnieje.'),
    );
  });

  it('cannot be submitted twice while the request is pending', async () => {
    signUp.mockReturnValue(new Promise(() => {}));
    await render(<RegisterForm />, { wrapper: Wrapper });
    await fill({ name: 'Ania', email: 'ania@example.com', password: 'password1', repeat: 'password1' });
    await fireEvent.press(screen.getByTestId('register-submit'));
    await waitFor(() => expect(screen.getByTestId('register-submit-loading')).toBeOnTheScreen());
    await fireEvent.press(screen.getByTestId('register-submit'));
    expect(signUp).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('register-submit')).toBeDisabled();
  });
});

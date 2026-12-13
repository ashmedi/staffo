import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Alert } from 'react-native';

import * as authApi from '@/features/auth/api';

import * as api from '../api';
import { DeleteAccountForm } from '../components/DeleteAccountForm';
import { supportMailUrl } from '../components/Help';
import { mapDeleteError } from '../errors';

jest.mock('../api');
jest.mock('@/features/auth/api');
const remove = jest.mocked(api.deleteAccount);
const signIn = jest.mocked(authApi.signIn);
const signOut = jest.mocked(authApi.signOut);

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ router: { replace: (...a: unknown[]) => mockReplace(...a) }, useRouter: () => ({}) }));
const mockForcedSignOut = jest.fn();
jest.mock('@/features/auth/hooks', () => ({
  useSession: () => ({ session: { user: { email: 'ania@example.com' } } }),
  useSignOut: () => ({ mutate: mockForcedSignOut }),
}));
jest.mock('@/features/profile/hooks', () => ({ useMyProfile: () => ({ data: { role: 'worker' } }) }));

const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((c) => c.clear()));
function Wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

/** Fills the password, presses the button and confirms the dialog. */
async function deleteWith(password: string) {
  await fireEvent.changeText(screen.getByTestId('delete-password'), password);
  await fireEvent.press(screen.getByTestId('delete-submit'));
  const buttons = jest.mocked(Alert.alert).mock.calls.at(-1)?.[2];
  buttons?.[1]?.onPress?.();
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  signIn.mockResolvedValue({} as never);
  signOut.mockResolvedValue(undefined);
  remove.mockResolvedValue(undefined);
});

const open = () => render(<DeleteAccountForm onCancel={jest.fn()} />, { wrapper: Wrapper });

describe('DeleteAccountForm', () => {
  it('needs a password and a confirmation', async () => {
    await open();
    expect(screen.getByTestId('delete-submit')).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId('delete-password'), 'secret-password');
    await fireEvent.press(screen.getByTestId('delete-submit'));
    expect(remove).not.toHaveBeenCalled();
  });

  it('checks the password, deletes, signs out and says goodbye', async () => {
    await open();
    await deleteWith('secret-password');
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/goodbye'));
    expect(signIn).toHaveBeenCalledWith({ email: 'ania@example.com', password: 'secret-password' });
    expect(signOut).toHaveBeenCalledTimes(1);
  });

  it('does not delete with a wrong password', async () => {
    signIn.mockRejectedValue({ code: 'invalid_credentials', status: 400 });
    await open();
    await deleteWith('wrong');
    await waitFor(() => expect(screen.getByTestId('delete-error')).toHaveTextContent('Nieprawidłowe hasło.'));
    expect(remove).not.toHaveBeenCalled();
  });

  it('can be retried after a server failure', async () => {
    remove.mockRejectedValueOnce({ name: 'FunctionsHttpError', context: { status: 500 } });
    await open();
    await deleteWith('secret-password');
    await waitFor(() => expect(screen.getByTestId('delete-error')).toHaveTextContent(/Nie udało się usunąć konta/));
    expect(signOut).not.toHaveBeenCalled();
    await deleteWith('secret-password');
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/goodbye'));
  });

  it('signs out when the session is refused', async () => {
    remove.mockRejectedValue({ name: 'FunctionsHttpError', context: { status: 401 } });
    await open();
    await deleteWith('secret-password');
    await waitFor(() => expect(mockForcedSignOut).toHaveBeenCalled());
  });

  it('maps a failed connection', () => {
    expect(mapDeleteError({ name: 'FunctionsFetchError' }).key).toBe('common.errors.network');
  });
});

describe('support mail', () => {
  it('carries the version and platform only', () => {
    const url = supportMailUrl('Staffo: pomoc', '1.0.0', 'android 34');
    expect(url).toContain('mailto:support@example.com?subject=Staffo%3A%20pomoc');
    expect(decodeURIComponent(url.split('body=')[1] ?? '')).toBe('\n\n---\nStaffo 1.0.0, android 34');
  });
});

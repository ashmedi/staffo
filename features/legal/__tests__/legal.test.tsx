import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { resolveArea } from '@/features/auth/resolveArea';
import { legalContent } from '@/content/legal';

import * as api from '../api';
import { LegalDocument } from '../components/LegalDocument';
import { LegalUpdate } from '../components/LegalUpdate';

jest.mock('../api');
const acceptLegal = jest.mocked(api.acceptLegal);
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('@/features/auth/hooks', () => ({
  useSession: () => ({ session: { user: { id: 'u1' } } }),
  useSignOut: () => ({ mutate: jest.fn(), isPending: false }),
}));

const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((c) => c.clear()));
function Wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

const session = { user: { id: 'u1' } } as never;
const profile = (role: string | null) => ({ isPending: false, isError: false, data: { role } });
const ready = { isPending: false, isError: false, data: { is_verified: true } };
const legal = (data: boolean | undefined, isError = false) => ({ isPending: data === undefined && !isError, isError, data });

describe('resolveArea: legal gate and recovery', () => {
  it.each([
    ['worker', legal(false), 'legal-update'],
    ['employer', legal(false), 'legal-update'],
    ['employer', legal(undefined), 'loading'],
    ['employer', legal(undefined, true), 'profile-error'],
    ['employer', legal(true), 'app'],
  ])('%s with %j goes to %s', (role, state, area) => {
    expect(resolveArea(session, profile(role), undefined, ready, state)).toBe(area);
  });

  it('does not gate a user without a role: onboarding records the consents', () => {
    expect(resolveArea(session, profile(null), undefined, undefined, legal(false))).toBe('onboarding');
  });

  it('keeps a session that is being recovered out of the app', () => {
    expect(resolveArea(session, profile('employer'), undefined, ready, legal(true), true)).toBe('recovery');
    expect(resolveArea(null, profile('employer'), undefined, ready, legal(true), true)).toBe('auth');
  });
});

describe('legal documents', () => {
  it('has both documents in both languages', () => {
    for (const docs of Object.values(legalContent)) {
      expect(docs.terms).toMatch(/^\s*# /);
      expect(docs.privacy).toMatch(/^\s*# /);
    }
  });

  it('renders headings and paragraphs without the markdown marks', async () => {
    await render(<LegalDocument doc="terms" />);
    expect(screen.getByText('Regulamin (wersja robocza)')).toBeOnTheScreen();
    expect(screen.getByText('Czym jest Staffo')).toBeOnTheScreen();
    expect(screen.queryByText(/#/)).toBeNull();
  });
});

describe('LegalUpdate', () => {
  beforeEach(() => acceptLegal.mockReset());

  it('records the acceptance', async () => {
    acceptLegal.mockResolvedValue(undefined);
    await render(<LegalUpdate />, { wrapper: Wrapper });
    await fireEvent.press(screen.getByTestId('legal-accept'));
    await waitFor(() => expect(acceptLegal).toHaveBeenCalledTimes(1));
  });

  it('shows an error and stays when it cannot be saved', async () => {
    acceptLegal.mockRejectedValue({ message: 'Network request failed' });
    await render(<LegalUpdate />, { wrapper: Wrapper });
    await fireEvent.press(screen.getByTestId('legal-accept'));
    await waitFor(() => expect(screen.getByTestId('legal-update-error')).toHaveTextContent(/Brak połączenia/));
  });
});

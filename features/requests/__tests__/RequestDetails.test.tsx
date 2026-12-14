import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { RequestDetails } from '../components/RequestDetails';
import type { Invitation } from '@/features/matching/schemas';

import type { MyRequest } from '../schemas';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }),
  useFocusEffect: (callback: () => void) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('react').useEffect(callback, [callback]);
  },
}));
let mockInvitations: Invitation[] = [];
const mockWithdraw = jest.fn();
let mockAvatars: Record<string, string> = {};
jest.mock('@/features/avatars/hooks', () => ({
  useAvatarUrls: () => mockAvatars,
  useRefreshAvatars: () => jest.fn(),
}));
let mockContacts: { match_id: string; worker_id: string; first_name: string; phone: string }[] = [];
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));
jest.mock('@/features/matching/hooks', () => ({
  invitationsKey: (id: string) => ['request', id, 'invitations'],
  contactsKey: (id: string) => ['request', id, 'contacts'],
  useRequestContacts: () => ({ data: mockContacts, isError: false, refetch: jest.fn() }),
  useRequestInvitations: () => ({ data: mockInvitations, isPending: false, isError: false, refetch: jest.fn() }),
  useWithdrawInvitation: () => ({ mutateAsync: mockWithdraw, isPending: false, variables: undefined }),
}));
jest.mock('@/features/catalog/hooks', () => ({
  usePositions: () => ({ isPending: false, isError: false, data: [{ id: 1, slug: 'waiter', name: 'Kelner' }] }),
}));
let mockRequest: { data: MyRequest | null | undefined; isPending: boolean; isError: boolean; error?: unknown } = {
  data: undefined, isPending: false, isError: false,
};
const mockRefetch = jest.fn();
const mockMarkFilled = jest.fn();
const mockCancel = jest.fn();
jest.mock('../hooks', () => ({
  useMyRequest: () => ({ ...mockRequest, refetch: mockRefetch }),
  useMarkRequestFilled: () => ({ mutateAsync: mockMarkFilled, isPending: false }),
  useCancelRequest: () => ({ mutateAsync: mockCancel, isPending: false }),
}));

const ID = '3f2b8d1e-6c1a-4b53-9a8e-2f6d1c0b7a11';
const request = (over: Partial<MyRequest> = {}): MyRequest => ({
  id: ID, position_id: 1, cooperation: 'single_shift', starts_at: '2030-03-05T15:00:00+01:00', ends_at: '2030-03-05T23:00:00+01:00',
  rate: 35, headcount: 2, accepted_count: 0, min_experience_months: 12, status: 'open', created_at: '2030-01-01T00:00:00Z',
  location: { id: 'l', name: 'Kazimierz', address: 'ul. Długa 1', city: 'Kraków' }, ...over,
});

/** Presses the confirm button of the last Alert. */
const confirmAlert = async () => {
  const buttons = (Alert.alert as jest.Mock).mock.calls.at(-1)?.[2] as { text: string; onPress?: () => void }[];
  buttons.find((b) => b.onPress)?.onPress?.();
};

const renderDetails = (id: string | undefined) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RequestDetails id={id} />
    </QueryClientProvider>,
  );

const invitation = (over: Partial<Invitation> = {}): Invitation => ({
  match_id: 'm1', worker_id: 'w1', first_name: 'Michał', initiated_by: 'company', status: 'pending',
  expires_at: '2030-03-05T10:00:00+01:00', created_at: '2030-03-04T10:00:00+01:00', responded_at: null, cancel_reason: null, ...over,
});

describe('RequestDetails', () => {
  beforeEach(() => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockMarkFilled.mockReset();
    mockCancel.mockReset();
    mockPush.mockReset();
    mockWithdraw.mockReset();
    mockRefetch.mockReset();
    mockInvitations = [];
    mockContacts = [];
    mockAvatars = {};
    mockRequest = { data: request(), isPending: false, isError: false };
  });
  afterEach(() => jest.restoreAllMocks());

  it('shows the photo on an invitation row, and initials without one', async () => {
    mockAvatars = { w1: 'https://signed/w1' };
    mockInvitations = [
      invitation({ status: 'accepted' }),
      invitation({ match_id: 'm2', worker_id: 'w2', first_name: 'Ola' }),
    ];
    await renderDetails(ID);
    expect(screen.getByLabelText('Zdjęcie: Michał')).toBeOnTheScreen();
    expect(screen.getByTestId('invitation-avatar-m2-initial', { includeHiddenElements: true })).toHaveTextContent('O');
  });

  it('shows the request data and the status', async () => {
    await renderDetails(ID);
    expect(screen.getByTestId('request-position')).toHaveTextContent(/Kelner/);
    expect(screen.getByTestId('request-status')).toHaveTextContent(/Aktywne/);
    expect(screen.getByText('Kazimierz, ul. Długa 1, Kraków')).toBeOnTheScreen();
    expect(screen.getByText('Od 1 roku')).toBeOnTheScreen();
  });

  it('offers the actions only for an open request', async () => {
    await renderDetails(ID);
    expect(screen.getByTestId('request-mark-filled')).toBeOnTheScreen();
    expect(screen.getByTestId('request-cancel')).toBeOnTheScreen();
  });

  it.each(['filled', 'cancelled', 'expired'] as const)('offers no actions for a %s request', async (status) => {
    mockRequest = { data: request({ status }), isPending: false, isError: false };
    await renderDetails(ID);
    expect(screen.queryByTestId('request-mark-filled')).toBeNull();
    expect(screen.queryByTestId('request-cancel')).toBeNull();
    expect(screen.getByTestId('request-similar')).toBeOnTheScreen();
  });

  it('enables "Find workers" for an open request and opens the workers screen', async () => {
    await renderDetails(ID);
    expect(screen.getByTestId('request-find').props.accessibilityState.disabled).toBe(false);
    expect(screen.queryByText('Wkrótce')).toBeNull();
    await fireEvent.press(screen.getByTestId('request-find'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/requests/[id]/workers', params: { id: ID } });
  });

  it.each(['filled', 'cancelled', 'expired'] as const)('disables "Find workers" for a %s request', async (status) => {
    mockRequest = { data: request({ status }), isPending: false, isError: false };
    await renderDetails(ID);
    expect(screen.getByTestId('request-find').props.accessibilityState.disabled).toBe(true);
  });

  it('shows the invitations section with an empty state', async () => {
    await renderDetails(ID);
    expect(screen.getByTestId('invitations-empty')).toHaveTextContent(/Nie wysłano jeszcze zaproszeń/);
  });

  it('shows invitations with status, expiry and "Withdraw" only for a pending one from the company', async () => {
    mockInvitations = [
      invitation({ match_id: 'p1' }),
      invitation({ match_id: 'p2', initiated_by: 'worker' }),
      invitation({ match_id: 'a1', status: 'accepted' }),
      invitation({ match_id: 'd1', status: 'declined' }),
      invitation({ match_id: 'w1', status: 'withdrawn' }),
      invitation({ match_id: 'e1', status: 'expired' }),
    ];
    await renderDetails(ID);
    expect(screen.getByTestId('invitation-status-p1')).toHaveTextContent(/Oczekuje/);
    expect(screen.getByTestId('invitation-row-p1')).toHaveTextContent(/Wygasa:/);
    expect(screen.getByTestId('invitation-status-a1')).toHaveTextContent(/Zaakceptowano/);
    expect(screen.getByTestId('invitation-status-d1')).toHaveTextContent(/Odrzucono/);
    expect(screen.getByTestId('invitation-status-w1')).toHaveTextContent(/Wycofano/);
    expect(screen.getByTestId('invitation-status-e1')).toHaveTextContent(/Wygasło/);
    expect(screen.getByTestId('invitation-withdraw-p1')).toBeOnTheScreen();
    for (const id of ['p2', 'a1', 'd1', 'w1', 'e1']) expect(screen.queryByTestId(`invitation-withdraw-${id}`)).toBeNull();
  });

  it('shows "Accepted: n of N" under the invitations heading', async () => {
    mockInvitations = [invitation({ match_id: 'a1', status: 'accepted' }), invitation({ match_id: 'p1' })];
    await renderDetails(ID);
    // The headcount of the request is 2.
    expect(screen.getByTestId('invitations-accepted-count')).toHaveTextContent(/Zaakceptowało: 1 z 2/);
  });

  it('shows the worker\'s first name and phone on an accepted row, with Call, WhatsApp, SMS and Copy', async () => {
    mockInvitations = [invitation({ match_id: 'a1', status: 'accepted' }), invitation({ match_id: 'p1' })];
    mockContacts = [{ match_id: 'a1', worker_id: 'w1', first_name: 'Michał', phone: '+48500100200' }];
    await renderDetails(ID);
    expect(screen.getByTestId('contact-phone-a1')).toHaveTextContent('+48500100200');
    for (const name of ['call', 'whatsapp', 'sms', 'copy']) {
      expect(screen.getByTestId(`contact-${name}-a1`)).toBeOnTheScreen();
    }
    // Pending rows show no phone.
    expect(screen.queryByTestId('contact-phone-p1')).toBeNull();
  });

  it('shows no contact on an accepted row when the server returns none (cancelled request)', async () => {
    mockInvitations = [invitation({ match_id: 'a1', status: 'accepted' })];
    mockContacts = [];
    await renderDetails(ID);
    expect(screen.getByTestId('invitation-status-a1')).toHaveTextContent(/Zaakceptowano/);
    expect(screen.queryByTestId('contact-phone-a1')).toBeNull();
  });

  it('withdraws a pending invitation after confirmation', async () => {
    mockInvitations = [invitation({ match_id: 'p1' })];
    mockWithdraw.mockResolvedValue(undefined);
    await renderDetails(ID);
    await fireEvent.press(screen.getByTestId('invitation-withdraw-p1'));
    expect(Alert.alert).toHaveBeenCalledWith('Wycofać zaproszenie?', undefined, expect.any(Array));
    expect(mockWithdraw).not.toHaveBeenCalled();
    await confirmAlert();
    await waitFor(() => expect(mockWithdraw).toHaveBeenCalledWith('p1'));
  });

  it('shows a message when the invitation can no longer be withdrawn (not_pending)', async () => {
    mockInvitations = [invitation({ match_id: 'p1' })];
    mockWithdraw.mockRejectedValue({ message: 'not_pending' });
    await renderDetails(ID);
    await fireEvent.press(screen.getByTestId('invitation-withdraw-p1'));
    await confirmAlert();
    await waitFor(() => expect(screen.getByTestId('invitations-action-error')).toHaveTextContent(/nie można już wycofać/));
  });

  it('asks for confirmation before marking as filled, then calls the API', async () => {
    mockMarkFilled.mockResolvedValue(undefined);
    await renderDetails(ID);
    await fireEvent.press(screen.getByTestId('request-mark-filled'));
    expect(Alert.alert).toHaveBeenCalledWith('Oznaczyć zapytanie jako obsadzone?', undefined, expect.any(Array));
    expect(mockMarkFilled).not.toHaveBeenCalled();
    await confirmAlert();
    await waitFor(() => expect(mockMarkFilled).toHaveBeenCalledWith(ID));
  });

  it('asks for a destructive confirmation before cancelling', async () => {
    mockCancel.mockResolvedValue(undefined);
    await renderDetails(ID);
    await fireEvent.press(screen.getByTestId('request-cancel'));
    const buttons = (Alert.alert as jest.Mock).mock.calls[0][2] as { style?: string }[];
    expect(buttons.some((b) => b.style === 'destructive')).toBe(true);
    expect(mockCancel).not.toHaveBeenCalled();
    await confirmAlert();
    await waitFor(() => expect(mockCancel).toHaveBeenCalledWith(ID));
  });

  it('shows a message when the request is no longer open (not_open)', async () => {
    mockCancel.mockRejectedValue({ message: 'not_open' });
    await renderDetails(ID);
    await fireEvent.press(screen.getByTestId('request-cancel'));
    await confirmAlert();
    await waitFor(() => expect(screen.getByTestId('request-action-error')).toHaveTextContent(/Status zapytania zmienił się/));
  });

  it('opens "Create similar" with the source id', async () => {
    await renderDetails(ID);
    await fireEvent.press(screen.getByTestId('request-similar'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/requests/new', params: { from: ID } });
  });

  it.each([
    ['null (does not exist)', { data: null, isPending: false, isError: false }, ID],
    ['request_not_found', { data: undefined, isPending: false, isError: true, error: { message: 'request_not_found' } }, ID],
    ['an invalid id', { data: undefined, isPending: false, isError: false }, 'not-a-uuid'],
  ])('shows "Request not found" for %s', async (_name, state, id) => {
    mockRequest = state as typeof mockRequest;
    await renderDetails(id);
    expect(screen.getByTestId('request-not-found')).toBeOnTheScreen();
    expect(screen.getByTestId('request-back')).toBeOnTheScreen();
    expect(screen.queryByTestId('request-mark-filled')).toBeNull();
  });

  it.each([
    ['offline', { message: 'Network request failed' }, /Brak połączenia z internetem/],
    ['an unknown error', new Error('boom'), /./],
  ])('offers a retry instead of "not found" when loading fails (%s)', async (_name, error, text) => {
    mockRequest = { data: undefined, isPending: false, isError: true, error };
    await renderDetails(ID);
    expect(screen.getByTestId('request-load-error')).toHaveTextContent(text);
    expect(screen.queryByTestId('request-not-found')).toBeNull();
    expect(screen.getByTestId('request-back')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('request-retry'));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('keeps the loaded request and shows a message when a refresh fails', async () => {
    mockRequest = { data: request(), isPending: false, isError: true, error: { message: 'Network request failed' } };
    await renderDetails(ID);
    expect(screen.getByTestId('request-position')).toBeOnTheScreen();
    expect(screen.getByTestId('request-refresh-error')).toHaveTextContent(/Brak połączenia z internetem/);
  });
});

describe('RequestDetails: removing an accepted worker (spec 11)', () => {
  beforeEach(() => {
    mockInvitations = [
      invitation({ status: 'accepted' }),
      invitation({ match_id: 'm2', worker_id: 'w2', first_name: 'Ola', status: 'worker_cancelled', cancel_reason: 'sick' }),
      invitation({ match_id: 'm3', worker_id: 'w3', first_name: 'Jan', status: 'company_cancelled', cancel_reason: 'other' }),
    ];
    mockContacts = [];
    mockRequest = { data: request({ accepted_count: 1 }), isPending: false, isError: false };
  });

  it('offers "Odwołaj" on accepted rows only, and opens the company dialog', async () => {
    await renderDetails(ID);
    expect(screen.queryByTestId('invitation-remove-m2')).toBeNull();
    expect(screen.queryByTestId('invitation-remove-m3')).toBeNull();
    await fireEvent.press(screen.getByTestId('invitation-remove-m1'));
    expect(screen.getByTestId('cancel-reason-plans_changed')).toBeOnTheScreen();
  });

  it('shows who cancelled, why, and what is missing', async () => {
    await renderDetails(ID);
    expect(screen.getByTestId('invitation-status-m2')).toHaveTextContent('Odwołał(a) udział');
    expect(screen.getByTestId('invitation-status-m3')).toHaveTextContent('Odwołany(a) przez firmę');
    expect(screen.getByTestId('invitation-reason-m2')).toHaveTextContent('Powód: Choroba');
    expect(screen.getByTestId('request-missing')).toHaveTextContent('Brakuje: 1');
  });

  it.each([
    ['started', { status: 'expired' as const, starts_at: '2020-03-05T15:00:00+01:00' }],
    ['cancelled', { status: 'cancelled' as const }],
  ])('offers nothing for a %s request', async (_name, over) => {
    mockRequest = { data: request(over), isPending: false, isError: false };
    await renderDetails(ID);
    expect(screen.queryByTestId('invitation-remove-m1')).toBeNull();
  });
});

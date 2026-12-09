import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { invitation, MATCH_ID } from '../__fixtures__';
import { InvitationDetails } from '../components/InvitationDetails';
import type { Contact, MyInvitation } from '../schemas';

const mockBack = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, replace: mockReplace, push: jest.fn(), canGoBack: () => true }),
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));
jest.mock('@/features/catalog/hooks', () => ({
  usePositions: () => ({ isPending: false, isError: false, data: [{ id: 1, slug: 'waiter', name: 'Kelner' }] }),
}));
type Query<T> = { data: T | undefined; isPending: boolean; isError: boolean; error?: unknown; isRefetching: boolean; refetch: jest.Mock };
let mockInvitation: Query<MyInvitation | null>;
let mockContacts: Query<Contact[]>;
const mockRespond = jest.fn();
jest.mock('../hooks', () => ({
  useInvitation: () => mockInvitation,
  useMatchContacts: () => mockContacts,
  useRespondMatch: () => ({ mutateAsync: mockRespond, isPending: false, variables: undefined }),
}));

const ok = <T,>(data: T): Query<T> => ({ data, isPending: false, isError: false, isRefetching: false, refetch: jest.fn() });
const hours = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();
const pending = (over: Partial<MyInvitation> = {}) => invitation({ expires_at: hours(5), ...over });

const confirmAlert = () => {
  const buttons = (Alert.alert as jest.Mock).mock.calls.at(-1)?.[2] as { text: string; onPress?: () => void }[];
  buttons.find((b) => b.onPress)?.onPress?.();
};

describe('InvitationDetails', () => {
  beforeEach(() => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockBack.mockReset();
    mockReplace.mockReset();
    mockRespond.mockReset();
    mockInvitation = ok(pending());
    mockContacts = ok<Contact[]>([]);
  });
  afterEach(() => jest.restoreAllMocks());

  it('shows company, venue, address, position, cooperation, time, rate and expiry', async () => {
    await render(<InvitationDetails id={MATCH_ID} />);
    expect(screen.getByTestId('invitation-company')).toHaveTextContent(/Firma A/);
    expect(screen.getByTestId('invitation-position')).toHaveTextContent(/Kelner/);
    expect(screen.getByText('Jednorazowa zmiana')).toBeOnTheScreen();
    expect(screen.getByText('35 zł/h')).toBeOnTheScreen();
    expect(screen.getByText('Lokal A, ul. Długa 1, Kraków')).toBeOnTheScreen();
    expect(screen.getByTestId('invitation-expires')).toBeOnTheScreen();
    expect(screen.getByTestId('invitation-status')).toHaveTextContent(/Oczekuje/);
  });

  it('omits the end for permanent work', async () => {
    mockInvitation = ok(pending({ request: { ...invitation().request, cooperation: 'permanent', ends_at: null } }));
    await render(<InvitationDetails id={MATCH_ID} />);
    expect(screen.getByTestId('invitation-schedule')).toHaveTextContent(/^od /);
    expect(screen.getByTestId('invitation-schedule')).not.toHaveTextContent(/–/);
  });

  it('pending: both actions and no phone number or contact card', async () => {
    await render(<InvitationDetails id={MATCH_ID} />);
    expect(screen.getByTestId('invitation-accept')).toBeOnTheScreen();
    expect(screen.getByTestId('invitation-decline')).toBeOnTheScreen();
    expect(screen.queryByTestId('invitation-contacts')).toBeNull();
    expect(screen.queryByText(/\+48/)).toBeNull();
  });

  it('accept asks for confirmation about sharing the phone, then answers and shows a message', async () => {
    mockRespond.mockResolvedValue(undefined);
    await render(<InvitationDetails id={MATCH_ID} />);
    await fireEvent.press(screen.getByTestId('invitation-accept'));
    expect(Alert.alert).toHaveBeenCalledWith('Pracodawca zobaczy Twój numer telefonu.', undefined, expect.any(Array));
    expect(mockRespond).not.toHaveBeenCalled();
    confirmAlert();
    await waitFor(() => expect(mockRespond).toHaveBeenCalledWith({ id: MATCH_ID, accept: true }));
    await waitFor(() => expect(screen.getByTestId('invitation-toast')).toHaveTextContent(/Zaproszenie zaakceptowane/));
  });

  it('cancelling the confirmation sends nothing', async () => {
    await render(<InvitationDetails id={MATCH_ID} />);
    await fireEvent.press(screen.getByTestId('invitation-accept'));
    const buttons = (Alert.alert as jest.Mock).mock.calls[0][2] as { style?: string; onPress?: () => void }[];
    expect(buttons.find((b) => b.style === 'cancel')).toBeTruthy();
    expect(mockRespond).not.toHaveBeenCalled();
  });

  it('decline needs no dialog and goes back to the list', async () => {
    mockRespond.mockResolvedValue(undefined);
    await render(<InvitationDetails id={MATCH_ID} />);
    await fireEvent.press(screen.getByTestId('invitation-decline'));
    expect(Alert.alert).not.toHaveBeenCalled();
    await waitFor(() => expect(mockRespond).toHaveBeenCalledWith({ id: MATCH_ID, accept: false }));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
  });

  it.each([
    ['invitation_expired', /wygasło/],
    ['overlap', /zaakceptowaną zmianę w tym samym czasie/],
    ['request_not_open', /nie jest już aktywne/],
  ])('shows a clear message for %s and stays on the screen', async (message, text) => {
    mockRespond.mockRejectedValue({ message });
    await render(<InvitationDetails id={MATCH_ID} />);
    await fireEvent.press(screen.getByTestId('invitation-decline'));
    await waitFor(() => expect(screen.getByTestId('invitation-action-error')).toHaveTextContent(text));
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('goes back to the list when the invitation does not exist (match_not_found)', async () => {
    mockRespond.mockRejectedValue({ message: 'match_not_found' });
    await render(<InvitationDetails id={MATCH_ID} />);
    await fireEvent.press(screen.getByTestId('invitation-decline'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
  });

  it('accepted: status, shift details and the employer contact with Call and Copy', async () => {
    mockInvitation = ok(invitation({ status: 'accepted' }));
    mockContacts = ok<Contact[]>([
      { role: 'employer', first_name: 'Anna', phone: '+48500100200' },
      { role: 'employer', first_name: 'Piotr', phone: '+48600200300' },
    ]);
    await render(<InvitationDetails id={MATCH_ID} />);
    expect(screen.getByTestId('invitation-status')).toHaveTextContent(/Zaakceptowano/);
    expect(screen.getByTestId('invitation-schedule')).toBeOnTheScreen();
    expect(screen.getByTestId('contact-phone-0')).toHaveTextContent('+48500100200');
    expect(screen.getByTestId('contact-phone-1')).toHaveTextContent('+48600200300');
    for (const index of [0, 1]) {
      for (const name of ['call', 'whatsapp', 'sms', 'copy']) {
        expect(screen.getByTestId(`contact-${name}-${index}`)).toBeOnTheScreen();
      }
    }
    expect(screen.queryByTestId('invitation-accept')).toBeNull();
    expect(screen.queryByTestId('invitation-decline')).toBeNull();
  });

  it('accepted: shows the contact even when the shift has already ended', async () => {
    mockInvitation = ok(
      invitation({ status: 'accepted', request: { ...invitation().request, starts_at: '2020-01-01T10:00:00Z', ends_at: '2020-01-01T18:00:00Z' } }),
    );
    mockContacts = ok<Contact[]>([{ role: 'employer', first_name: 'Anna', phone: '+48500100200' }]);
    await render(<InvitationDetails id={MATCH_ID} />);
    expect(screen.getByTestId('contact-phone-0')).toBeOnTheScreen();
  });

  it('accepted: hides the contact card when the server says it is no longer available', async () => {
    mockInvitation = ok(invitation({ status: 'accepted' }));
    mockContacts = { ...ok<Contact[]>([]), data: undefined, isError: true, error: { message: 'contact_unavailable' } };
    await render(<InvitationDetails id={MATCH_ID} />);
    expect(screen.queryByTestId('invitation-contacts')).toBeNull();
  });

  it.each([
    ['declined', /Odrzucono to zaproszenie/],
    ['withdrawn', /Pracodawca wycofał/],
    ['expired', /To zaproszenie wygasło/],
    ['cancelled', /Pracodawca anulował zapytanie/],
  ] as const)('%s: a banner, no actions and no contact', async (status, text) => {
    mockInvitation = ok(invitation({ status }));
    await render(<InvitationDetails id={MATCH_ID} />);
    expect(screen.getByTestId('invitation-banner')).toHaveTextContent(text);
    expect(screen.queryByTestId('invitation-accept')).toBeNull();
    expect(screen.queryByTestId('invitation-decline')).toBeNull();
    expect(screen.queryByTestId('invitation-contacts')).toBeNull();
    expect(screen.queryByTestId('invitation-expires')).toBeNull();
  });

  it('treats a pending invitation past its expiry as expired: no actions', async () => {
    mockInvitation = ok(invitation({ expires_at: hours(-1) }));
    await render(<InvitationDetails id={MATCH_ID} />);
    expect(screen.queryByTestId('invitation-accept')).toBeNull();
    expect(screen.getByTestId('invitation-banner')).toHaveTextContent(/wygasło/);
  });

  it('shows "not found" for a null result and for an invalid id', async () => {
    mockInvitation = ok<MyInvitation | null>(null);
    const { unmount } = await render(<InvitationDetails id={MATCH_ID} />);
    expect(screen.getByTestId('invitation-not-found')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('invitation-back'));
    expect(mockBack).toHaveBeenCalled();
    await unmount();
    mockInvitation = ok(pending());
    await render(<InvitationDetails id="nope" />);
    expect(screen.getByTestId('invitation-not-found')).toBeOnTheScreen();
  });

  it('shows loading and an error with "Try again"', async () => {
    mockInvitation = { ...ok<MyInvitation | null>(null), data: undefined, isPending: true };
    const { unmount } = await render(<InvitationDetails id={MATCH_ID} />);
    expect(screen.getByLabelText('Ładowanie…')).toBeOnTheScreen();
    await unmount();
    mockInvitation = { ...ok<MyInvitation | null>(null), data: undefined, isError: true, error: { message: 'Network request failed' } };
    await render(<InvitationDetails id={MATCH_ID} />);
    expect(screen.getByTestId('invitation-error')).toHaveTextContent(/Brak połączenia z internetem/);
    await fireEvent.press(screen.getByTestId('invitation-retry'));
    expect(mockInvitation.refetch).toHaveBeenCalled();
    expect(screen.queryByTestId('invitation-not-found')).toBeNull();
  });
});

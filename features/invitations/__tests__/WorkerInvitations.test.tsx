import { fireEvent, render, screen } from '@testing-library/react-native';

import { invitation } from '../__fixtures__';
import { WorkerInvitations } from '../components/WorkerInvitations';
import type { MyInvitation } from '../schemas';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush }),
  useFocusEffect: (callback: () => void) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('react').useEffect(callback, [callback]);
  },
}));
jest.mock('@/features/catalog/hooks', () => ({
  usePositions: () => ({ isPending: false, isError: false, data: [{ id: 1, slug: 'waiter', name: 'Kelner' }] }),
}));
type State = { data: MyInvitation[] | undefined; isPending: boolean; isError: boolean; error?: unknown; refetch: jest.Mock };
let mockState: State;
jest.mock('../hooks', () => ({ useMyInvitations: () => mockState }));

const loaded = (data: MyInvitation[]): State => ({ data, isPending: false, isError: false, refetch: jest.fn() });
const hours = (h: number) => new Date(Date.now() + h * 3600_000).toISOString();

describe('WorkerInvitations', () => {
  beforeEach(() => mockPush.mockReset());

  it('shows the empty state for both segments', async () => {
    mockState = loaded([]);
    await render(<WorkerInvitations />);
    expect(screen.getByTestId('invitations-empty-pending')).toHaveTextContent(/Brak oczekujących zaproszeń/);
    expect(screen.queryByTestId('invitations-count')).toBeNull();
    await fireEvent.press(screen.getByTestId('invitations-segment-history'));
    expect(screen.getByTestId('invitations-empty-history')).toHaveTextContent(/Historia jest pusta/);
  });

  it('shows a loading state and an error with "Try again"', async () => {
    mockState = { ...loaded([]), data: undefined, isPending: true };
    const { unmount } = await render(<WorkerInvitations />);
    expect(screen.getByLabelText('Ładowanie…')).toBeOnTheScreen();
    await unmount();

    mockState = { ...loaded([]), data: undefined, isError: true, error: { message: 'Network request failed' } };
    await render(<WorkerInvitations />);
    expect(screen.getByTestId('invitations-error')).toHaveTextContent(/Brak połączenia z internetem/);
    await fireEvent.press(screen.getByTestId('invitations-retry'));
    expect(mockState.refetch).toHaveBeenCalled();
  });

  it('counts pending invitations, soonest expiry first, and keeps the rest in History', async () => {
    mockState = loaded([
      invitation({ match_id: 'late', expires_at: hours(10) }),
      invitation({ match_id: 'soon', expires_at: hours(2) }),
      invitation({ match_id: 'old', expires_at: hours(-2) }),
      invitation({ match_id: 'acc', status: 'accepted' }),
    ]);
    await render(<WorkerInvitations />);
    expect(screen.getByTestId('invitations-count')).toHaveTextContent('2');
    expect(screen.getByTestId('invitation-row-soon')).toBeOnTheScreen();
    expect(screen.getByTestId('invitation-row-late')).toBeOnTheScreen();
    expect(screen.queryByTestId('invitation-row-acc')).toBeNull();

    await fireEvent.press(screen.getByTestId('invitations-segment-history'));
    expect(screen.getByTestId('invitation-row-acc')).toHaveTextContent(/Zaakceptowano/);
    expect(screen.getByTestId('invitation-row-old')).toHaveTextContent(/Wygasło/);
    expect(screen.queryByTestId('invitation-row-soon')).toBeNull();
  });

  it('shows company, position, time, venue and expiry on a pending row and opens the details', async () => {
    mockState = loaded([invitation({ match_id: 'a', expires_at: hours(5) })]);
    await render(<WorkerInvitations />);
    const row = screen.getByTestId('invitation-row-a');
    expect(row).toHaveTextContent(/Firma A/);
    expect(row).toHaveTextContent(/Kelner/);
    expect(row).toHaveTextContent(/Lokal A/);
    expect(screen.getByTestId('invitation-expires-a')).toHaveTextContent(/Wygasa:/);
    expect(row).not.toHaveTextContent(/Oczekuje/);
    await fireEvent.press(row);
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/invitations/[id]', params: { id: 'a' } });
  });

  it('shows no phone number in the list', async () => {
    mockState = loaded([invitation({ match_id: 'a', expires_at: hours(5) })]);
    await render(<WorkerInvitations />);
    expect(screen.queryByText(/\+48/)).toBeNull();
  });
});

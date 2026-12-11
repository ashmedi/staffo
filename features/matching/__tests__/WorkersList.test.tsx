import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { WorkersList } from '../components/WorkersList';
import type { SearchWorker } from '../schemas';
import { worker } from '../__fixtures__';

const RID = '3f2b8d1e-6c1a-4b53-9a8e-2f6d1c0b7a11';
const mockReplace = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace, back: mockBack, push: jest.fn() }) }));
jest.mock('@/features/catalog/hooks', () => ({
  usePositions: () => ({ isPending: false, isError: false, data: [{ id: 1, slug: 'waiter', name: 'Kelner' }] }),
}));
jest.mock('@/features/requests/hooks', () => ({
  useMyRequest: () => ({
    data: {
      id: '3f2b8d1e-6c1a-4b53-9a8e-2f6d1c0b7a11', position_id: 1, cooperation: 'single_shift',
      starts_at: '2030-03-05T15:00:00+01:00', ends_at: '2030-03-05T23:00:00+01:00', rate: 35, headcount: 2,
      min_experience_months: 0, status: 'open', created_at: '2030-01-01T00:00:00Z',
      location: { id: 'l', name: 'Kazimierz', address: 'ul. Długa 1', city: 'Kraków' },
    },
  }),
}));

type Search = { data: SearchWorker[] | undefined; isPending: boolean; isError: boolean; error?: unknown; isRefetching: boolean; refetch: jest.Mock };
let mockSearch: Search;
const mockInvite = jest.fn();
let mockAvatars: Record<string, string> = {};
jest.mock('@/features/avatars/hooks', () => ({
  useAvatarUrls: () => mockAvatars,
  useRefreshAvatars: () => jest.fn(),
}));
const mockDismiss = jest.fn();
jest.mock('../hooks', () => ({
  useSearchWorkers: () => mockSearch,
  useInviteWorker: () => ({ mutateAsync: mockInvite }),
  useDismissWorker: () => ({ mutateAsync: mockDismiss }),
}));

const loaded = (data: SearchWorker[]): Search => ({ data, isPending: false, isError: false, isRefetching: false, refetch: jest.fn() });
const two = [worker({ worker_id: 'w1', first_name: 'Michał' }), worker({ worker_id: 'w2', first_name: 'Ola' })];

describe('WorkersList', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSearch = loaded(two);
    mockAvatars = {};
  });

  it('shows the photo of a worker who has one, and initials otherwise', async () => {
    mockAvatars = { w1: 'https://signed/w1' };
    await render(<WorkersList id={RID} />);
    expect(screen.getByLabelText('Zdjęcie: Michał')).toBeOnTheScreen();
    expect(screen.getByTestId('worker-avatar-w2-initial', { includeHiddenElements: true })).toHaveTextContent('O');
  });

  it('shows a summary of the request and a card per worker', async () => {
    await render(<WorkersList id={RID} />);
    expect(screen.getByTestId('workers-summary')).toHaveTextContent(/Kelner.*35 zł\/h/);
    expect(screen.getByTestId('worker-card-w1')).toBeOnTheScreen();
    expect(screen.getByTestId('worker-card-w2')).toBeOnTheScreen();
    expect(screen.queryByTestId('workers-limit-note')).toBeNull();
  });

  it('shows a loading state', async () => {
    mockSearch = { ...loaded([]), data: undefined, isPending: true };
    await render(<WorkersList id={RID} />);
    expect(screen.getByLabelText('Ładowanie…')).toBeOnTheScreen();
    expect(screen.queryByTestId('worker-card-w1')).toBeNull();
  });

  it('shows the empty state with a hint', async () => {
    mockSearch = loaded([]);
    await render(<WorkersList id={RID} />);
    expect(screen.getByTestId('workers-empty')).toHaveTextContent(/Brak pasujących pracowników/);
    expect(screen.getByTestId('workers-empty')).toHaveTextContent(/Obniż wymagane doświadczenie/);
  });

  it('shows an error with "Try again"', async () => {
    mockSearch = { ...loaded([]), data: undefined, isError: true, error: { message: 'Network request failed' } };
    await render(<WorkersList id={RID} />);
    expect(screen.getByTestId('workers-error')).toHaveTextContent(/Brak połączenia z internetem/);
    await fireEvent.press(screen.getByTestId('workers-retry'));
    expect(mockSearch.refetch).toHaveBeenCalled();
  });

  it('shows "no longer open" with a button back to the details (not_open)', async () => {
    mockSearch = { ...loaded([]), data: undefined, isError: true, error: { message: 'not_open' } };
    await render(<WorkersList id={RID} />);
    expect(screen.getByTestId('workers-not-open')).toBeOnTheScreen();
    expect(screen.queryByTestId('worker-card-w1')).toBeNull();
    await fireEvent.press(screen.getByTestId('workers-to-details'));
    expect(mockReplace).toHaveBeenCalledWith({ pathname: '/requests/[id]', params: { id: RID } });
  });

  it('goes back to the requests list when the request does not exist', async () => {
    mockSearch = { ...loaded([]), data: undefined, isError: true, error: { message: 'request_not_found' } };
    await render(<WorkersList id={RID} />);
    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it('shows the note when the list has exactly 50 workers', async () => {
    mockSearch = loaded(Array.from({ length: 50 }, (_, i) => worker({ worker_id: `w${i}` })));
    await render(<WorkersList id={RID} />);
    expect(screen.getByTestId('workers-limit-note')).toHaveTextContent(/Pokazujemy 50 najlepiej dopasowanych/);
  });

  it('invites a worker and confirms with a message', async () => {
    mockInvite.mockResolvedValue('match-1');
    await render(<WorkersList id={RID} />);
    await fireEvent.press(screen.getByTestId('worker-invite-w1'));
    expect(mockInvite).toHaveBeenCalledWith('w1');
    await waitFor(() => expect(screen.getByTestId('workers-toast')).toHaveTextContent(/Zaproszenie wysłane: Michał/));
  });

  it('sends one request even when "Invite" is pressed twice', async () => {
    let resolve: (id: string) => void = () => {};
    mockInvite.mockReturnValue(new Promise<string>((r) => (resolve = r)));
    await render(<WorkersList id={RID} />);
    await fireEvent.press(screen.getByTestId('worker-invite-w1'));
    await fireEvent.press(screen.getByTestId('worker-invite-w1'));
    expect(mockInvite).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('worker-dismiss-w1').props.accessibilityState.disabled).toBe(true);
    // The other card is not blocked.
    expect(screen.getByTestId('worker-invite-w2').props.accessibilityState.disabled).toBe(false);
    resolve('match-1');
    await waitFor(() => expect(screen.getByTestId('workers-toast')).toBeOnTheScreen());
  });

  it('dismisses a worker without a confirmation', async () => {
    mockDismiss.mockResolvedValue(undefined);
    await render(<WorkersList id={RID} />);
    await fireEvent.press(screen.getByTestId('worker-dismiss-w2'));
    expect(mockDismiss).toHaveBeenCalledWith('w2');
  });

  it('shows the invitation limit message and keeps the card', async () => {
    mockInvite.mockRejectedValue({ message: 'invitation_limit' });
    await render(<WorkersList id={RID} />);
    await fireEvent.press(screen.getByTestId('worker-invite-w1'));
    await waitFor(() => expect(screen.getByTestId('workers-action-error')).toHaveTextContent(/limit 30 zaproszeń/));
    expect(screen.getByTestId('worker-card-w1')).toBeOnTheScreen();
    expect(screen.getByTestId('worker-invite-w1').props.accessibilityState.disabled).toBe(false);
  });

  it.each(['invite', 'dismiss'])('goes back to the requests list when "%s" says the request is gone', async (action) => {
    mockInvite.mockRejectedValue({ message: 'request_not_found' });
    mockDismiss.mockRejectedValue({ message: 'request_not_found' });
    await render(<WorkersList id={RID} />);
    await fireEvent.press(screen.getByTestId(`worker-${action}-w1`));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
  });

  it('keeps the list and shows a message when a refresh fails', async () => {
    mockSearch = { ...loaded(two), isError: true, error: { message: 'Network request failed' } };
    await render(<WorkersList id={RID} />);
    expect(screen.getByTestId('worker-card-w1')).toBeOnTheScreen();
    expect(screen.getByTestId('workers-refresh-error')).toHaveTextContent(/Brak połączenia z internetem/);
    expect(screen.queryByTestId('workers-error')).toBeNull();
  });

  it('shows the network message when the dismissal fails', async () => {
    mockDismiss.mockRejectedValue({ message: 'Network request failed' });
    await render(<WorkersList id={RID} />);
    await fireEvent.press(screen.getByTestId('worker-dismiss-w1'));
    await waitFor(() => expect(screen.getByTestId('workers-action-error')).toHaveTextContent(/Brak połączenia z internetem/));
  });
});

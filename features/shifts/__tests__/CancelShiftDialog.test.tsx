import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import * as api from '../api';
import { CancelShiftDialog } from '../components/CancelShiftDialog';
import type { CancelSide } from '../schemas';

jest.mock('../api');
jest.mock('@/features/auth/hooks', () => ({ useSignOut: () => ({ mutate: jest.fn() }) }));
const cancelShift = jest.mocked(api.cancelShift);

const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString();
const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((c) => c.clear()));

const handlers = { onClose: jest.fn(), onCancelled: jest.fn(), onGone: jest.fn() };

async function open({ side = 'worker' as CancelSide, startsInHours = 48 } = {}) {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false, gcTime: Infinity } } });
  clients.push(client);
  await render(
    <QueryClientProvider client={client}>
      <CancelShiftDialog side={side} target={{ matchId: 'm1', startsAt: hoursFromNow(startsInHours) }} {...handlers} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  cancelShift.mockResolvedValue(undefined);
});

describe('CancelShiftDialog', () => {
  it('requires a reason', async () => {
    await open();
    expect(screen.getByTestId('cancel-confirm')).toBeDisabled();
    await fireEvent.press(screen.getByTestId('cancel-confirm'));
    expect(cancelShift).not.toHaveBeenCalled();
  });

  it('sends the reason and the trimmed note', async () => {
    await open();
    await fireEvent.press(screen.getByTestId('cancel-reason-sick'));
    await fireEvent.changeText(screen.getByTestId('cancel-note'), '  grypa  ');
    await fireEvent.press(screen.getByTestId('cancel-confirm'));
    await waitFor(() => expect(handlers.onCancelled).toHaveBeenCalled());
    expect(cancelShift).toHaveBeenCalledWith('m1', 'sick', 'grypa');
  });

  it('counts the characters of the note and says who will not see it', async () => {
    await open();
    expect(screen.getByTestId('cancel-note-counter')).toHaveTextContent('0 / 300');
    await fireEvent.changeText(screen.getByTestId('cancel-note'), 'abc');
    expect(screen.getByTestId('cancel-note-counter')).toHaveTextContent('3 / 300');
    expect(screen.getByText('Notatka nie będzie widoczna dla firmy')).toBeOnTheScreen();
  });

  it('warns only when the shift starts in less than 24 hours', async () => {
    await open({ startsInHours: 25 });
    expect(screen.queryByTestId('cancel-warning')).toBeNull();
  });

  it('warns the worker about a late cancellation', async () => {
    await open({ startsInHours: 23 });
    expect(screen.getByTestId('cancel-warning')).toHaveTextContent(/znalezieniem zastępstwa/);
  });

  it('offers the company its own reasons and warning', async () => {
    await open({ side: 'company', startsInHours: 2 });
    expect(screen.getByTestId('cancel-reason-no_longer_needed')).toBeOnTheScreen();
    expect(screen.queryByTestId('cancel-reason-sick')).toBeNull();
    expect(screen.getByTestId('cancel-warning')).toHaveTextContent(/może już być w drodze/);
  });

  it('hands over to the screen when the shift can no longer be cancelled', async () => {
    cancelShift.mockRejectedValue({ message: 'shift_not_active' });
    await open();
    await fireEvent.press(screen.getByTestId('cancel-reason-other'));
    await fireEvent.press(screen.getByTestId('cancel-confirm'));
    await waitFor(() => expect(handlers.onGone).toHaveBeenCalledWith('cancel.errors.shiftNotActive'));
    expect(handlers.onCancelled).not.toHaveBeenCalled();
  });

  it('stays open with a message on a network error', async () => {
    cancelShift.mockRejectedValue({ message: 'Network request failed' });
    await open();
    await fireEvent.press(screen.getByTestId('cancel-reason-other'));
    await fireEvent.press(screen.getByTestId('cancel-confirm'));
    await waitFor(() => expect(screen.getByTestId('cancel-error')).toHaveTextContent(/Brak połączenia/));
    expect(handlers.onGone).not.toHaveBeenCalled();
  });
});

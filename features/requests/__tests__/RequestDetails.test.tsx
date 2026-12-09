import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';

import { RequestDetails } from '../components/RequestDetails';
import type { MyRequest } from '../schemas';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, back: jest.fn(), replace: jest.fn() }) }));
jest.mock('@/features/catalog/hooks', () => ({
  usePositions: () => ({ isPending: false, isError: false, data: [{ id: 1, slug: 'waiter', name: 'Kelner' }] }),
}));
let mockRequest: { data: MyRequest | null | undefined; isPending: boolean; isError: boolean } = {
  data: undefined, isPending: false, isError: false,
};
const mockMarkFilled = jest.fn();
const mockCancel = jest.fn();
jest.mock('../hooks', () => ({
  useMyRequest: () => mockRequest,
  useMarkRequestFilled: () => ({ mutateAsync: mockMarkFilled, isPending: false }),
  useCancelRequest: () => ({ mutateAsync: mockCancel, isPending: false }),
}));

const ID = '3f2b8d1e-6c1a-4b53-9a8e-2f6d1c0b7a11';
const request = (over: Partial<MyRequest> = {}): MyRequest => ({
  id: ID, position_id: 1, cooperation: 'single_shift', starts_at: '2030-03-05T15:00:00+01:00', ends_at: '2030-03-05T23:00:00+01:00',
  rate: 35, headcount: 2, min_experience_months: 12, status: 'open', created_at: '2030-01-01T00:00:00Z',
  location: { id: 'l', name: 'Kazimierz', address: 'ul. Długa 1', city: 'Kraków' }, ...over,
});

/** Presses the confirm button of the last Alert. */
const confirmAlert = async () => {
  const buttons = (Alert.alert as jest.Mock).mock.calls.at(-1)?.[2] as { text: string; onPress?: () => void }[];
  buttons.find((b) => b.onPress)?.onPress?.();
};

describe('RequestDetails', () => {
  beforeEach(() => {
    jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockMarkFilled.mockReset();
    mockCancel.mockReset();
    mockPush.mockReset();
    mockRequest = { data: request(), isPending: false, isError: false };
  });
  afterEach(() => jest.restoreAllMocks());

  it('shows the request data and the status', async () => {
    await render(<RequestDetails id={ID} />);
    expect(screen.getByTestId('request-position')).toHaveTextContent(/Kelner/);
    expect(screen.getByTestId('request-status')).toHaveTextContent(/Aktywne/);
    expect(screen.getByText('Kazimierz, ul. Długa 1, Kraków')).toBeOnTheScreen();
    expect(screen.getByText('Od 1 roku')).toBeOnTheScreen();
  });

  it('offers the actions only for an open request', async () => {
    await render(<RequestDetails id={ID} />);
    expect(screen.getByTestId('request-mark-filled')).toBeOnTheScreen();
    expect(screen.getByTestId('request-cancel')).toBeOnTheScreen();
  });

  it.each(['filled', 'cancelled', 'expired'] as const)('offers no actions for a %s request', async (status) => {
    mockRequest = { data: request({ status }), isPending: false, isError: false };
    await render(<RequestDetails id={ID} />);
    expect(screen.queryByTestId('request-mark-filled')).toBeNull();
    expect(screen.queryByTestId('request-cancel')).toBeNull();
    expect(screen.getByTestId('request-similar')).toBeOnTheScreen();
  });

  it('shows a disabled "Find workers" button with a "coming soon" caption', async () => {
    await render(<RequestDetails id={ID} />);
    expect(screen.getByTestId('request-find').props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText('Wkrótce')).toBeOnTheScreen();
  });

  it('asks for confirmation before marking as filled, then calls the API', async () => {
    mockMarkFilled.mockResolvedValue(undefined);
    await render(<RequestDetails id={ID} />);
    await fireEvent.press(screen.getByTestId('request-mark-filled'));
    expect(Alert.alert).toHaveBeenCalledWith('Oznaczyć zapytanie jako obsadzone?', undefined, expect.any(Array));
    expect(mockMarkFilled).not.toHaveBeenCalled();
    await confirmAlert();
    await waitFor(() => expect(mockMarkFilled).toHaveBeenCalledWith(ID));
  });

  it('asks for a destructive confirmation before cancelling', async () => {
    mockCancel.mockResolvedValue(undefined);
    await render(<RequestDetails id={ID} />);
    await fireEvent.press(screen.getByTestId('request-cancel'));
    const buttons = (Alert.alert as jest.Mock).mock.calls[0][2] as { style?: string }[];
    expect(buttons.some((b) => b.style === 'destructive')).toBe(true);
    expect(mockCancel).not.toHaveBeenCalled();
    await confirmAlert();
    await waitFor(() => expect(mockCancel).toHaveBeenCalledWith(ID));
  });

  it('shows a message when the request is no longer open (not_open)', async () => {
    mockCancel.mockRejectedValue({ message: 'not_open' });
    await render(<RequestDetails id={ID} />);
    await fireEvent.press(screen.getByTestId('request-cancel'));
    await confirmAlert();
    await waitFor(() => expect(screen.getByTestId('request-action-error')).toHaveTextContent(/Status zapytania zmienił się/));
  });

  it('opens "Create similar" with the source id', async () => {
    await render(<RequestDetails id={ID} />);
    await fireEvent.press(screen.getByTestId('request-similar'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/requests/new', params: { from: ID } });
  });

  it.each([
    ['null (does not exist)', { data: null, isPending: false, isError: false }, ID],
    ['an error', { data: undefined, isPending: false, isError: true }, ID],
    ['an invalid id', { data: undefined, isPending: false, isError: false }, 'not-a-uuid'],
  ])('shows "Request not found" for %s', async (_name, state, id) => {
    mockRequest = state as typeof mockRequest;
    await render(<RequestDetails id={id} />);
    expect(screen.getByTestId('request-not-found')).toBeOnTheScreen();
    expect(screen.getByTestId('request-back')).toBeOnTheScreen();
    expect(screen.queryByTestId('request-mark-filled')).toBeNull();
  });
});

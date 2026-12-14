import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, Linking } from 'react-native';

import * as calendar from '@/lib/calendar';

import { invitation, MATCH_ID } from '../__fixtures__';
import { InvitationDetails } from '../components/InvitationDetails';
import type { MyInvitation } from '../schemas';

const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ back: mockBack, replace: jest.fn(), push: jest.fn(), canGoBack: () => true }),
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn(() => Promise.resolve(true)) }));
jest.mock('@/features/catalog/hooks', () => ({
  usePositions: () => ({ isPending: false, isError: false, data: [{ id: 1, slug: 'waiter', name: 'Kelner' }] }),
}));
jest.mock('@/features/safety/components/SafetyMenu', () => ({ SafetyMenu: () => null }));
let mockData: MyInvitation;
jest.mock('../hooks', () => ({
  useInvitation: () => ({ data: mockData, isPending: false, isError: false, isRefetching: false, refetch: jest.fn() }),
  useMatchContacts: () => ({ data: [], isPending: false, isError: false, refetch: jest.fn() }),
  useRespondMatch: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));
const mockCancel = jest.fn();
jest.mock('@/features/shifts/hooks', () => ({
  useCancelShift: () => ({ mutateAsync: mockCancel, isPending: false, isError: false, error: null }),
}));

const accepted = (over: Partial<MyInvitation> = {}) => invitation({ status: 'accepted', ...over });

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  mockBack.mockReset();
  mockCancel.mockReset().mockResolvedValue(undefined);
  mockData = accepted();
});
afterEach(() => jest.restoreAllMocks());

describe('shift details', () => {
  it('adds the shift to the calendar', async () => {
    const add = jest.spyOn(calendar, 'addToCalendar').mockResolvedValue(undefined);
    await render(<InvitationDetails id={MATCH_ID} />);
    await fireEvent.press(screen.getByTestId('shift-calendar'));
    expect(add).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Kelner · Firma A',
        startsAt: mockData.request.starts_at,
        endsAt: mockData.request.ends_at,
        location: 'ul. Długa 1, Kraków',
      }),
    );
  });

  it('opens the venue address in maps, and says when that fails', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no app'));
    await render(<InvitationDetails id={MATCH_ID} />);
    await fireEvent.press(screen.getByTestId('shift-maps'));
    expect(open).toHaveBeenCalledWith(expect.stringContaining('query=ul.%20D%C5%82uga%201%2C%20Krak%C3%B3w'));
    await waitFor(() => expect(screen.getByTestId('shift-action-error')).toBeOnTheScreen());
  });

  it('cancels, goes back and confirms', async () => {
    await render(<InvitationDetails id={MATCH_ID} />);
    await fireEvent.press(screen.getByTestId('shift-cancel'));
    await fireEvent.press(screen.getByTestId('cancel-reason-transport'));
    await fireEvent.press(screen.getByTestId('cancel-confirm'));
    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(mockCancel).toHaveBeenCalledWith({ matchId: MATCH_ID, reason: 'transport', note: '' });
    expect(Alert.alert).toHaveBeenCalledWith('Udział anulowany');
  });

  it('has no actions once the shift has started', async () => {
    mockData = accepted({ request: { ...invitation().request, starts_at: '2020-03-05T15:00:00+01:00' } });
    await render(<InvitationDetails id={MATCH_ID} />);
    expect(screen.queryByTestId('shift-actions')).toBeNull();
  });

  it.each([
    ['worker_cancelled', 'Anulowana przez Ciebie.', 'sick', 'Powód: Choroba'],
    ['company_cancelled', 'Anulowana przez firmę.', 'plans_changed', 'Powód: Zmiana planów'],
  ] as const)('%s: banner with the reason, no contacts, no actions', async (status, banner, reason, label) => {
    mockData = accepted({ status, cancel_reason: reason });
    await render(<InvitationDetails id={MATCH_ID} />);
    expect(screen.getByText(banner)).toBeOnTheScreen();
    expect(screen.getByTestId('invitation-cancel-reason')).toHaveTextContent(label);
    expect(screen.queryByTestId('invitation-contacts')).toBeNull();
    expect(screen.queryByTestId('shift-actions')).toBeNull();
  });
});

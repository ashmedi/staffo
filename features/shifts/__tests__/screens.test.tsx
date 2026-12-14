import { fireEvent, render, screen } from '@testing-library/react-native';

import { shift, upcomingShift } from '../__fixtures__';
import { MyShifts } from '../components/MyShifts';
import { UpcomingShiftsSection } from '../components/UpcomingShiftsSection';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }), useFocusEffect: jest.fn() }));
jest.mock('@/features/catalog/hooks', () => ({
  usePositions: () => ({ isPending: false, isError: false, data: [{ id: 1, slug: 'waiter', name: 'Kelner' }] }),
}));
jest.mock('@/features/avatars/hooks', () => ({ useAvatarUrls: () => ({}) }));

type Query = { data?: unknown; isPending?: boolean; isError?: boolean; error?: unknown; refetch?: () => void };
let mockMine: Record<'upcoming' | 'past', Query>;
let mockCompany: Query;
jest.mock('../hooks', () => ({
  useMyShifts: (scope: 'upcoming' | 'past') => ({ refetch: jest.fn(), ...mockMine[scope] }),
  useUpcomingShifts: () => ({ refetch: jest.fn(), ...mockCompany }),
}));

beforeEach(() => {
  mockPush.mockReset();
  mockMine = { upcoming: { data: [] }, past: { data: [] } };
  mockCompany = { data: [] };
});

describe('MyShifts', () => {
  it('shows the empty states of both segments', async () => {
    await render(<MyShifts />);
    expect(screen.getByTestId('shifts-empty-upcoming')).toHaveTextContent('Nie masz nadchodzących zmian');
    await fireEvent.press(screen.getByTestId('shifts-segment-past'));
    expect(screen.getByTestId('shifts-empty-past')).toHaveTextContent('Brak minionych zmian');
  });

  it('marks a started shift and opens its details', async () => {
    mockMine.upcoming = { data: [shift({ phase: 'in_progress' })] };
    await render(<MyShifts />);
    expect(screen.getByText('W trakcie')).toBeOnTheScreen();
    expect(screen.getByText('Lokal A, Kraków')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId(`shift-card-${shift().match_id}`));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/invitations/[id]', params: { id: shift().match_id } });
  });

  it('labels every kind of past shift', async () => {
    mockMine.past = {
      data: (['accepted', 'worker_cancelled', 'company_cancelled', 'cancelled'] as const).map((status, i) =>
        shift({ match_id: `m${i}`, status, phase: 'ended' }),
      ),
    };
    await render(<MyShifts />);
    await fireEvent.press(screen.getByTestId('shifts-segment-past'));
    for (const label of ['Zakończona', 'Anulowana przez Ciebie', 'Anulowana przez firmę', 'Zapytanie anulowane']) {
      expect(screen.getByText(label)).toBeOnTheScreen();
    }
  });

  it('shows loading and error states', async () => {
    mockMine.upcoming = { isPending: true };
    await render(<MyShifts />);
    expect(screen.getByLabelText('Ładowanie…')).toBeOnTheScreen();
  });

  it('offers a retry after an error', async () => {
    const refetch = jest.fn();
    mockMine.upcoming = { isError: true, error: { message: 'Network request failed' }, refetch };
    await render(<MyShifts />);
    await fireEvent.press(screen.getByTestId('shifts-retry'));
    expect(refetch).toHaveBeenCalled();
  });
});

describe('UpcomingShiftsSection', () => {
  it('shows who is coming and what is missing, and opens the request', async () => {
    mockCompany = { data: [upcomingShift()] };
    await render(<UpcomingShiftsSection />);
    expect(screen.getByText('Michał')).toBeOnTheScreen();
    expect(screen.getByTestId('upcoming-missing-r1')).toHaveTextContent('Brakuje: 1');
    await fireEvent.press(screen.getByTestId('upcoming-shift-r1'));
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/requests/[id]', params: { id: 'r1' } });
  });

  it('hides "missing" for a full shift and has an empty state', async () => {
    mockCompany = { data: [upcomingShift({ missing: 0 })] };
    await render(<UpcomingShiftsSection />);
    expect(screen.queryByTestId('upcoming-missing-r1')).toBeNull();
  });

  it('says when there is nothing in the next 7 days', async () => {
    await render(<UpcomingShiftsSection />);
    expect(screen.getByTestId('upcoming-shifts-empty')).toHaveTextContent('Brak zmian w najbliższych 7 dniach');
  });
});

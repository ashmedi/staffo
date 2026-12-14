import { fireEvent, render, screen } from '@testing-library/react-native';

import { RequestsSection } from '../components/RequestsSection';
import type { MyRequest } from '../schemas';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('@/features/catalog/hooks', () => ({
  usePositions: () => ({ isPending: false, isError: false, data: [{ id: 1, slug: 'waiter', name: 'Kelner' }] }),
}));
let mockList: { data: MyRequest[] | undefined; isPending: boolean; isError: boolean; refetch: () => void } = {
  data: [], isPending: false, isError: false, refetch: jest.fn(),
};
jest.mock('../hooks', () => ({ useMyRequests: () => mockList }));

const req = (id: string, over: Partial<MyRequest> = {}): MyRequest => ({
  id, position_id: 1, cooperation: 'single_shift', starts_at: '2030-03-05T15:00:00+01:00', ends_at: '2030-03-05T23:00:00+01:00',
  rate: 35, headcount: 2, accepted_count: 0, min_experience_months: 0, status: 'open', created_at: '2030-01-01T00:00:00Z',
  location: { id: 'l', name: 'Kazimierz', address: 'ul. Długa 1', city: 'Kraków' }, ...over,
});

describe('RequestsSection', () => {
  beforeEach(() => mockPush.mockReset());

  it('shows the empty states for both tabs', async () => {
    mockList = { data: [], isPending: false, isError: false, refetch: jest.fn() };
    await render(<RequestsSection />);
    expect(screen.getByTestId('requests-empty-active')).toHaveTextContent(/Nie masz jeszcze zapytań/);
    await fireEvent.press(screen.getByTestId('request-tab-archive'));
    expect(screen.getByTestId('requests-empty-archive')).toHaveTextContent(/Archiwum jest puste/);
  });

  it('lists open requests in Active and the others in Archive', async () => {
    mockList = {
      data: [req('a'), req('b', { status: 'filled' }), req('c', { status: 'expired' }), req('d', { status: 'cancelled' })],
      isPending: false, isError: false, refetch: jest.fn(),
    };
    await render(<RequestsSection />);
    expect(screen.getByTestId('request-row-a')).toBeOnTheScreen();
    expect(screen.queryByTestId('request-row-b')).toBeNull();

    await fireEvent.press(screen.getByTestId('request-tab-archive'));
    expect(screen.queryByTestId('request-row-a')).toBeNull();
    for (const id of ['b', 'c', 'd']) expect(screen.getByTestId(`request-row-${id}`)).toBeOnTheScreen();
    expect(screen.getByTestId('request-row-c')).toHaveTextContent(/Wygasłe/);
  });

  it('shows position, cooperation, rate and headcount on a row and opens the details on tap', async () => {
    mockList = { data: [req('a')], isPending: false, isError: false, refetch: jest.fn() };
    await render(<RequestsSection />);
    const row = screen.getByTestId('request-row-a');
    expect(row).toHaveTextContent(/Kelner/);
    expect(row).toHaveTextContent(/Jednorazowa zmiana/);
    expect(row).toHaveTextContent(/35 zł\/h/);
    expect(row).toHaveTextContent(/liczba osób: 2/);
    await fireEvent.press(row);
    expect(mockPush).toHaveBeenCalledWith({ pathname: '/requests/[id]', params: { id: 'a' } });
  });
});

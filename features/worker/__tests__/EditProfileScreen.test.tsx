import { fireEvent, render, screen } from '@testing-library/react-native';

import EditProfileScreen from '@/app/(app)/profile/edit';

const mockProfile = jest.fn();
jest.mock('../hooks', () => ({
  useMyWorkerProfile: () => mockProfile(),
  useSaveWorkerProfile: () => ({ mutateAsync: jest.fn(), isPending: false }),
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));
jest.mock('@/features/catalog/hooks', () => ({
  usePositions: () => ({ isPending: false, isError: false, data: [{ id: 1, slug: 'waiter', name: 'Kelner' }] }),
  useCities: () => ({ isPending: false, isError: false, data: [{ id: 1, name: 'Kraków' }] }),
}));
jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: jest.fn() },
}));

const data = {
  city_id: 1, city: 'Kraków', max_distance_km: 15, rate_min: null, status: 'now', available_from: null,
  is_visible: true, bio: null, availability_confirmed_at: '2026-12-09T06:37:38+01:00', phone: '+48500100200',
  positions: [{ position_id: 1, experience_months: 24 }], weekdays: [],
};

describe('EditProfileScreen', () => {
  it('keeps the form and what was typed when a background refresh fails', async () => {
    mockProfile.mockReturnValue({ data, isPending: false, isError: false, refetch: jest.fn() });
    const view = await render(<EditProfileScreen />);
    await fireEvent.changeText(screen.getByDisplayValue('+48500100200'), '+48600700800');
    mockProfile.mockReturnValue({ data, isPending: false, isError: true, refetch: jest.fn() });
    await view.rerender(<EditProfileScreen />);
    expect(screen.getByDisplayValue('+48600700800')).toBeOnTheScreen();
  });

  it('shows the error with a retry when the profile could not be loaded', async () => {
    mockProfile.mockReturnValue({ data: undefined, isPending: false, isError: true, refetch: jest.fn() });
    await render(<EditProfileScreen />);
    expect(screen.getByText('Spróbuj ponownie')).toBeOnTheScreen();
    expect(screen.queryByTestId('edit-save')).toBeNull();
  });
});

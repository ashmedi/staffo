import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { CompanyEditScreen, CompanyForm } from '../components/CompanyForm';
import type { CompanyResponse } from '../schemas';

const mockUpdate = jest.fn();
const mockMyCompany = jest.fn();
jest.mock('../hooks', () => ({
  useUpdateMyCompany: () => ({ mutateAsync: mockUpdate, isPending: false }),
  useMyCompany: () => mockMyCompany(),
}));
jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }));
jest.mock('@/features/catalog/hooks', () => ({
  useCities: () => ({ isPending: false, isError: false, data: [{ id: 1, name: 'Kraków' }], refetch: jest.fn() }),
}));

function Wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={new QueryClient()}>{children}</QueryClientProvider>;
}

const company = (verified: boolean): CompanyResponse => ({
  company_id: 'c1', name: 'Restauracja X', tax_id: '1234563218', is_verified: verified,
  verified_at: verified ? '2026-12-09T08:00:00Z' : null, phone: '+48500100200',
  locations: [{ id: 'l1', name: 'Kazimierz', address: 'ul. Długa 1', city_id: 1, city: 'Kraków' }],
});

describe('CompanyForm (edit)', () => {
  beforeEach(() => mockUpdate.mockReset());

  it('enables name and NIP for an unverified company', async () => {
    await render(<CompanyForm company={company(false)} />, { wrapper: Wrapper });
    expect(screen.getByTestId('company-name').props.editable).toBe(true);
    expect(screen.getByTestId('company-tax-id').props.editable).toBe(true);
    expect(screen.queryByTestId('company-locked-note')).toBeNull();
  });

  it('disables name and NIP for a verified company and explains why; other fields stay editable', async () => {
    await render(<CompanyForm company={company(true)} />, { wrapper: Wrapper });
    expect(screen.getByTestId('company-name').props.editable).toBe(false);
    expect(screen.getByTestId('company-tax-id').props.editable).toBe(false);
    expect(screen.getByTestId('company-locked-note')).toHaveTextContent('Aby zmienić nazwę lub NIP, skontaktuj się z nami.');
    expect(screen.getByTestId('venue-address').props.editable).not.toBe(false);
    expect(screen.getByTestId('employer-phone').props.editable).not.toBe(false);
  });

  it('prefills from the company and saves the whole form with the venue id', async () => {
    mockUpdate.mockResolvedValue(undefined);
    await render(<CompanyForm company={company(true)} />, { wrapper: Wrapper });
    expect(screen.getByTestId('venue-address').props.value).toBe('ul. Długa 1');
    await fireEvent.changeText(screen.getByTestId('venue-address'), 'ul. Nowa 5');
    await fireEvent.press(screen.getByTestId('company-edit-save'));
    await waitFor(() => expect(mockUpdate).toHaveBeenCalledTimes(1));
    expect(mockUpdate.mock.calls[0][0]).toMatchObject({
      locationId: 'l1',
      values: { name: 'Restauracja X', taxId: '1234563218', address: 'ul. Nowa 5', phone: '+48500100200' },
    });
  });

  it('shows the locked error from the server as a banner', async () => {
    mockUpdate.mockRejectedValue({ message: 'company_locked' });
    await render(<CompanyForm company={company(true)} />, { wrapper: Wrapper });
    await fireEvent.press(screen.getByTestId('company-edit-save'));
    await waitFor(() => expect(screen.getByTestId('company-edit-error')).toBeOnTheScreen());
  });
});

describe('CompanyEditScreen', () => {
  it('keeps the form and what was typed when a background refresh fails', async () => {
    const data = company(false);
    mockMyCompany.mockReturnValue({ data, isPending: false, isError: false, refetch: jest.fn() });
    const view = await render(<CompanyEditScreen />, { wrapper: Wrapper });
    await fireEvent.changeText(screen.getByTestId('venue-address'), 'ul. Nowa 5');
    mockMyCompany.mockReturnValue({ data, isPending: false, isError: true, refetch: jest.fn() });
    await view.rerender(<CompanyEditScreen />);
    expect(screen.getByTestId('venue-address').props.value).toBe('ul. Nowa 5');
  });

  it('shows the error with a retry when the company could not be loaded', async () => {
    mockMyCompany.mockReturnValue({ data: undefined, isPending: false, isError: true, refetch: jest.fn() });
    await render(<CompanyEditScreen />, { wrapper: Wrapper });
    expect(screen.getByText('Spróbuj ponownie')).toBeOnTheScreen();
    expect(screen.queryByTestId('venue-address')).toBeNull();
  });
});

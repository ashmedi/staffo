import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { RequestForm } from '../components/RequestForm';
import type { RequestFormValues } from '../schemas';

jest.mock('@react-native-community/datetimepicker', () => ({
  __esModule: true,
  default: () => null,
  DateTimePickerAndroid: { open: jest.fn() },
}));
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace, back: jest.fn(), push: jest.fn() }) }));
const mockCreate = jest.fn();
jest.mock('../hooks', () => ({ useCreateRequest: () => ({ mutateAsync: mockCreate }) }));
jest.mock('@/features/catalog/hooks', () => ({
  usePositions: () => ({
    isPending: false, isError: false, refetch: jest.fn(),
    data: [{ id: 1, slug: 'waiter', name: 'Kelner' }, { id: 2, slug: 'cook', name: 'Kucharz' }],
  }),
}));
jest.mock('@/features/employer/hooks', () => ({
  useMyCompany: () => ({
    isPending: false,
    data: { locations: [{ id: 'l1', name: 'Kazimierz', address: 'ul. Długa 1', city_id: 1, city: 'Kraków' }] },
  }),
}));

const day = (n: number) => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
};
const time = (h: number, m = 0) => new Date(2000, 0, 1, h, m);

const valid: Partial<RequestFormValues> = {
  positionId: 1, cooperation: 'single_shift', startDate: day(2), startTime: time(15), endTime: time(23), rate: '35',
};

describe('RequestForm', () => {
  beforeEach(() => {
    mockCreate.mockReset();
    mockReplace.mockReset();
  });

  it('shows the venue as a read-only line', async () => {
    await render(<RequestForm />);
    expect(screen.getByTestId('request-venue')).toHaveTextContent(/Kazimierz, ul\. Długa 1/);
  });

  it('shows no date inputs until a cooperation type is chosen, then the right inputs per type', async () => {
    await render(<RequestForm />);
    expect(screen.queryByTestId('request-date')).toBeNull();

    await fireEvent.press(screen.getByTestId('request-coop-single_shift'));
    expect(screen.getByTestId('request-date')).toBeOnTheScreen();
    expect(screen.getByTestId('request-start-time')).toBeOnTheScreen();
    expect(screen.getByTestId('request-end-time')).toBeOnTheScreen();
    expect(screen.queryByTestId('request-end-date')).toBeNull();

    await fireEvent.press(screen.getByTestId('request-coop-casual'));
    expect(screen.getByTestId('request-end-date')).toBeOnTheScreen();
    expect(screen.getByTestId('request-end-time')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('request-coop-permanent'));
    expect(screen.getByTestId('request-start-time')).toBeOnTheScreen();
    expect(screen.queryByTestId('request-end-time')).toBeNull();
    expect(screen.queryByTestId('request-end-date')).toBeNull();
  });

  it('shows the next-day hint only when the end time is not later than the start', async () => {
    const first = await render(<RequestForm initial={{ ...valid, startTime: time(20), endTime: time(2) }} />);
    expect(screen.getByTestId('request-next-day-hint')).toHaveTextContent(/Koniec następnego dnia/);
    await first.unmount();
    await render(<RequestForm initial={{ ...valid, startTime: time(15), endTime: time(23) }} />);
    expect(screen.queryByTestId('request-next-day-hint')).toBeNull();
  });

  it('keeps the headcount between 1 and 20 with the stepper', async () => {
    await render(<RequestForm />);
    expect(screen.getByTestId('request-headcount-value')).toHaveTextContent(/1/);
    await fireEvent.press(screen.getByTestId('request-headcount-minus'));
    expect(screen.getByTestId('request-headcount-value')).toHaveTextContent(/1/);
    await fireEvent.press(screen.getByTestId('request-headcount-plus'));
    expect(screen.getByTestId('request-headcount-value')).toHaveTextContent(/2/);
  });

  it('shows inline errors and does not call the API when the form is empty', async () => {
    await render(<RequestForm />);
    await fireEvent.press(screen.getByTestId('request-submit'));
    await waitFor(() => expect(screen.getByTestId('request-rate-error')).toBeOnTheScreen());
    expect(screen.getByTestId('request-rate-error')).toHaveTextContent(/Podaj stawkę/);
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('rejects a non-positive rate inline', async () => {
    await render(<RequestForm initial={valid} />);
    await fireEvent.changeText(screen.getByTestId('request-rate'), '0');
    await waitFor(() => expect(screen.getByTestId('request-rate-error')).toBeOnTheScreen());
    await fireEvent.press(screen.getByTestId('request-submit'));
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('prefills from "Create similar" values and leaves the dates empty', async () => {
    await render(
      <RequestForm initial={{ positionId: 2, cooperation: 'casual', rate: '40', headcount: 3, experienceMonths: 24 }} />,
    );
    expect(screen.getByTestId('request-position-cook').props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('request-coop-casual').props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('request-rate').props.value).toBe('40');
    expect(screen.getByTestId('request-headcount-value')).toHaveTextContent(/3/);
    expect(screen.getByTestId('request-exp-24').props.accessibilityState.checked).toBe(true);
    expect(screen.getByTestId('request-date')).toHaveTextContent(/Wybierz datę/);
    expect(screen.getByTestId('request-start-time')).toHaveTextContent(/Wybierz godzinę/);
  });

  it('creates the request once (also on a double press) and replaces the screen with its details', async () => {
    let resolve: (id: string) => void = () => {};
    mockCreate.mockReturnValue(new Promise<string>((r) => (resolve = r)));
    await render(<RequestForm initial={valid} />);
    await fireEvent.press(screen.getByTestId('request-submit'));
    await fireEvent.press(screen.getByTestId('request-submit'));
    await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(1));
    expect(screen.getByTestId('request-submit').props.accessibilityState.disabled).toBe(true);
    expect(mockCreate.mock.calls[0][0]).toMatchObject({ positionId: 1, cooperation: 'single_shift', rate: '35', headcount: 1 });

    resolve('new-id');
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith({ pathname: '/requests/[id]', params: { id: 'new-id' } }));
    expect(mockCreate).toHaveBeenCalledTimes(1);
  });

  it('puts a server error on the field and lets the user submit again', async () => {
    mockCreate.mockRejectedValueOnce({ message: 'start_too_far' }).mockResolvedValueOnce('id-2');
    await render(<RequestForm initial={valid} />);
    await fireEvent.press(screen.getByTestId('request-submit'));
    await waitFor(() => expect(screen.getByTestId('request-date-error')).toBeOnTheScreen());
    expect(mockReplace).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('request-submit'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
  });

  it('shows the not-verified message as a banner', async () => {
    mockCreate.mockRejectedValue({ message: 'company_not_verified' });
    await render(<RequestForm initial={valid} />);
    await fireEvent.press(screen.getByTestId('request-submit'));
    await waitFor(() => expect(screen.getByTestId('request-error')).toHaveTextContent(/nie jest jeszcze zweryfikowana/));
  });
});

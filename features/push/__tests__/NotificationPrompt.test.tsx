import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { NotificationPrompt } from '../components/NotificationPrompt';

const mockEnable = jest.fn();
const mockLater = jest.fn();
jest.mock('../hooks', () => ({ usePromptAnswer: () => ({ enable: mockEnable, later: mockLater }) }));

describe('NotificationPrompt', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockEnable.mockResolvedValue(undefined);
  });

  it('shows the copy and both choices', async () => {
    await render(<NotificationPrompt />);
    expect(screen.getByTestId('prompt-title')).toHaveTextContent(/Nie przegap zaproszeń/);
    expect(screen.getByText('Włącz powiadomienia')).toBeOnTheScreen();
    expect(screen.getByText('Nie teraz')).toBeOnTheScreen();
  });

  it('"Włącz" asks once, even when tapped twice', async () => {
    await render(<NotificationPrompt />);
    await fireEvent.press(screen.getByTestId('prompt-enable'));
    await fireEvent.press(screen.getByTestId('prompt-enable'));
    await waitFor(() => expect(mockEnable).toHaveBeenCalledTimes(1));
    expect(mockLater).not.toHaveBeenCalled();
  });

  it('"Nie teraz" stores the choice without asking permission', async () => {
    await render(<NotificationPrompt />);
    await fireEvent.press(screen.getByTestId('prompt-later'));
    expect(mockLater).toHaveBeenCalledTimes(1);
    expect(mockEnable).not.toHaveBeenCalled();
  });
});

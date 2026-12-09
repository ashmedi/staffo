import * as Clipboard from 'expo-clipboard';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { ContactCard } from '../components/ContactCard';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));

describe('ContactCard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (Clipboard.setStringAsync as jest.Mock).mockResolvedValue(undefined);
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
  });
  afterEach(() => jest.restoreAllMocks());

  it('shows the name and the phone', async () => {
    await render(<ContactCard id={0} firstName="Anna" phone="+48 500 100 200" />);
    expect(screen.getByText('Anna')).toBeOnTheScreen();
    expect(screen.getByTestId('contact-phone-0')).toHaveTextContent('+48 500 100 200');
  });

  it('"Call" opens the dialer with the number without spaces', async () => {
    await render(<ContactCard id={0} firstName="Anna" phone="+48 500 100 200" />);
    await fireEvent.press(screen.getByTestId('contact-call-0'));
    expect(Linking.openURL).toHaveBeenCalledWith('tel:+48500100200');
  });

  it('"Copy" puts the number on the clipboard and confirms', async () => {
    await render(<ContactCard id={0} firstName="Anna" phone="+48500100200" />);
    await fireEvent.press(screen.getByTestId('contact-copy-0'));
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('+48500100200');
    await waitFor(() => expect(screen.getByTestId('contact-message-0')).toHaveTextContent(/Skopiowano/));
  });

  it('shows a message when the dialer cannot be opened', async () => {
    (Linking.openURL as jest.Mock).mockRejectedValue(new Error('no dialer'));
    await render(<ContactCard id={0} firstName="Anna" phone="+48500100200" />);
    await fireEvent.press(screen.getByTestId('contact-call-0'));
    await waitFor(() => expect(screen.getByTestId('contact-message-0')).toHaveTextContent(/Nie udało się otworzyć połączenia/));
  });

  it('has accessible labels with the name', async () => {
    await render(<ContactCard id={0} firstName="Anna" phone="+48500100200" />);
    expect(screen.getByLabelText('Zadzwoń: Anna')).toBeOnTheScreen();
    expect(screen.getByLabelText('Skopiuj numer: Anna')).toBeOnTheScreen();
  });
});

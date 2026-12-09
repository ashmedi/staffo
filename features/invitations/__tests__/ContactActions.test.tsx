import * as Clipboard from 'expo-clipboard';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Linking } from 'react-native';

import { ContactActions } from '../components/ContactActions';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));

describe('ContactActions', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (Clipboard.setStringAsync as jest.Mock).mockResolvedValue(undefined);
    jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined as never);
  });
  afterEach(() => jest.restoreAllMocks());

  it('renders Call, WhatsApp, SMS and Copy, in this order', async () => {
    await render(<ContactActions id={0} firstName="Anna" phone="+48500100200" />);
    for (const name of ['call', 'whatsapp', 'sms', 'copy']) expect(screen.getByTestId(`contact-${name}-0`)).toBeOnTheScreen();
    const labels = screen.getAllByRole('button').map((b) => b.props.accessibilityLabel);
    expect(labels).toEqual([
      'Zadzwoń: Anna',
      'Napisz na WhatsApp: Anna',
      'Napisz SMS: Anna',
      'Skopiuj numer: Anna',
    ]);
  });

  it.each([
    ['call', 'tel:+48500100200'],
    ['whatsapp', 'https://wa.me/48500100200'],
    ['sms', 'sms:+48500100200'],
  ])('"%s" opens %s', async (name, url) => {
    await render(<ContactActions id={0} firstName="Anna" phone="+48500100200" />);
    await fireEvent.press(screen.getByTestId(`contact-${name}-0`));
    expect(Linking.openURL).toHaveBeenCalledTimes(1);
    expect(Linking.openURL).toHaveBeenCalledWith(url);
  });

  it('"Copy" puts the number on the clipboard and confirms', async () => {
    await render(<ContactActions id={0} firstName="Anna" phone="+48500100200" />);
    await fireEvent.press(screen.getByTestId('contact-copy-0'));
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('+48500100200');
    expect(Linking.openURL).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByTestId('contact-message-0')).toHaveTextContent(/Skopiowano/));
  });

  it.each(['+48 500 100 200', '500100200', '+48123'])('hides Call, WhatsApp and SMS but keeps Copy for "%s"', async (phone) => {
    await render(<ContactActions id={0} firstName="Anna" phone={phone} />);
    expect(screen.queryByTestId('contact-call-0')).toBeNull();
    expect(screen.queryByTestId('contact-whatsapp-0')).toBeNull();
    expect(screen.queryByTestId('contact-sms-0')).toBeNull();
    await fireEvent.press(screen.getByTestId('contact-copy-0'));
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith(phone);
  });

  it.each(['call', 'whatsapp', 'sms'])('shows a message when "%s" cannot be opened, without crashing', async (name) => {
    (Linking.openURL as jest.Mock).mockRejectedValue(new Error('no app'));
    await render(<ContactActions id={0} firstName="Anna" phone="+48500100200" />);
    await fireEvent.press(screen.getByTestId(`contact-${name}-0`));
    await waitFor(() =>
      expect(screen.getByTestId('contact-message-0')).toHaveTextContent(/Nie udało się otworzyć aplikacji\. Numer możesz skopiować\./),
    );
    // The number stays copyable.
    expect(screen.getByTestId('contact-copy-0')).toBeOnTheScreen();
  });

  it('clears an old message on the next press', async () => {
    (Linking.openURL as jest.Mock).mockRejectedValueOnce(new Error('no app')).mockResolvedValue(undefined);
    await render(<ContactActions id={0} firstName="Anna" phone="+48500100200" />);
    await fireEvent.press(screen.getByTestId('contact-sms-0'));
    await waitFor(() => expect(screen.getByTestId('contact-message-0')).toBeOnTheScreen());
    await fireEvent.press(screen.getByTestId('contact-sms-0'));
    await waitFor(() => expect(screen.queryByTestId('contact-message-0')).toBeNull());
  });

  it('shows a separate message when copying fails', async () => {
    (Clipboard.setStringAsync as jest.Mock).mockRejectedValue(new Error('denied'));
    await render(<ContactActions id={0} firstName="Anna" phone="+48500100200" />);
    await fireEvent.press(screen.getByTestId('contact-copy-0'));
    await waitFor(() => expect(screen.getByTestId('contact-message-0')).toHaveTextContent(/Nie udało się skopiować numeru/));
  });

  it('never logs the number', async () => {
    const spies = (['log', 'warn', 'error', 'info', 'debug'] as const).map((m) => jest.spyOn(console, m).mockImplementation(() => {}));
    (Linking.openURL as jest.Mock).mockRejectedValue(new Error('no app'));
    await render(<ContactActions id={0} firstName="Anna" phone="+48500100200" />);
    await fireEvent.press(screen.getByTestId('contact-call-0'));
    await fireEvent.press(screen.getByTestId('contact-copy-0'));
    await waitFor(() => expect(screen.getByTestId('contact-message-0')).toBeOnTheScreen());
    for (const spy of spies) {
      expect(JSON.stringify(spy.mock.calls)).not.toContain('500100200');
    }
  });
});

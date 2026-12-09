import { render, screen } from '@testing-library/react-native';

import { ContactCard } from '../components/ContactCard';

jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));

describe('ContactCard', () => {
  it('shows the name, the phone and the four contact actions', async () => {
    await render(<ContactCard id={0} firstName="Anna" phone="+48500100200" />);
    expect(screen.getByText('Anna')).toBeOnTheScreen();
    expect(screen.getByTestId('contact-phone-0')).toHaveTextContent('+48500100200');
    for (const name of ['call', 'whatsapp', 'sms', 'copy']) expect(screen.getByTestId(`contact-${name}-0`)).toBeOnTheScreen();
  });

  it('keeps showing a malformed number, with only Copy', async () => {
    await render(<ContactCard id={0} firstName="Anna" phone="500 100" />);
    expect(screen.getByTestId('contact-phone-0')).toHaveTextContent('500 100');
    expect(screen.queryByTestId('contact-call-0')).toBeNull();
    expect(screen.getByTestId('contact-copy-0')).toBeOnTheScreen();
  });
});

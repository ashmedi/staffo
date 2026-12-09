import { fireEvent, render, screen } from '@testing-library/react-native';

import { TextField } from '../TextField';

describe('TextField', () => {
  it('keeps the input sizing when spacing is passed through containerClassName', async () => {
    await render(<TextField testID="field" label="Stawka" containerClassName="mt-6" />);
    expect(screen.getByTestId('field').props.className).toContain('flex-1');
  });

  it('shows the label and the error text', async () => {
    await render(<TextField testID="field" label="E-mail" error="Podaj poprawny adres e-mail" />);
    expect(screen.getByText('E-mail')).toBeOnTheScreen();
    expect(screen.getByTestId('field-error')).toHaveTextContent('Podaj poprawny adres e-mail');
  });

  it('shows helper text only when there is no error', async () => {
    await render(<TextField testID="field" label="Hasło" helper="Co najmniej 8 znaków" />);
    expect(screen.getByText('Co najmniej 8 znaków')).toBeOnTheScreen();
    expect(screen.queryByTestId('field-error')).toBeNull();
  });

  it('toggles password visibility', async () => {
    await render(<TextField testID="pw" label="Hasło" password value="secret123" />);
    const input = screen.getByTestId('pw');
    expect(input).toHaveProp('secureTextEntry', true);

    await fireEvent.press(screen.getByRole('button', { name: 'Pokaż hasło' }));
    expect(screen.getByTestId('pw')).toHaveProp('secureTextEntry', false);

    await fireEvent.press(screen.getByRole('button', { name: 'Ukryj hasło' }));
    expect(screen.getByTestId('pw')).toHaveProp('secureTextEntry', true);
  });

  it('is not secure and has no toggle for regular fields', async () => {
    await render(<TextField testID="name" label="Imię" />);
    expect(screen.getByTestId('name')).toHaveProp('secureTextEntry', false);
    expect(screen.queryByTestId('name-toggle')).toBeNull();
  });
});

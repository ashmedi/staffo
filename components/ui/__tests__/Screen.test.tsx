import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import '@/i18n';

import { Screen, type ScreenProps } from '../Screen';

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

const renderScreen = (props: Omit<ScreenProps, 'children'>) =>
  render(
    <SafeAreaProvider initialMetrics={metrics}>
      <Screen {...props}>
        <Text>content</Text>
      </Screen>
    </SafeAreaProvider>,
  );

describe('Screen header', () => {
  it('shows the back link and calls onPress', async () => {
    const onPress = jest.fn();
    await renderScreen({ back: { testID: 'x-back', onPress } });

    await fireEvent.press(screen.getByTestId('x-back'));

    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('image')).toBeNull();
  });

  it('ignores presses on a disabled back link', async () => {
    const onPress = jest.fn();
    await renderScreen({ back: { testID: 'x-back', onPress, disabled: true } });

    await fireEvent.press(screen.getByTestId('x-back'));

    expect(onPress).not.toHaveBeenCalled();
  });

  it('shows the logo and no back link', async () => {
    await renderScreen({ logo: true });

    expect(screen.getByLabelText('Staffo')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });
});

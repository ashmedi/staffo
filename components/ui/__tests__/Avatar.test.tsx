import { fireEvent, render, screen } from '@testing-library/react-native';

import { Avatar } from '../Avatar';

const URL = 'https://example.test/storage/avatars/u/avatar-1.jpg?token=abc';
const hidden = { includeHiddenElements: true };

describe('Avatar', () => {
  it('shows the photo with an accessibility label', async () => {
    await render(<Avatar testID="a" uri={URL} name="Michał" />);
    expect(screen.getByLabelText('Zdjęcie: Michał')).toBeOnTheScreen();
    expect(screen.queryByTestId('a-initial', hidden)).toBeNull();
  });

  it('caches the photo without the signature, so a new URL does not download it again', async () => {
    await render(<Avatar testID="a" uri={URL} name="Michał" />);
    expect(screen.getByTestId('a-image').props.source).toEqual({
      uri: URL,
      cacheKey: 'https://example.test/storage/avatars/u/avatar-1.jpg',
    });
  });

  it('shows the initial without a photo, and does not announce it as a photo', async () => {
    await render(<Avatar testID="a" name="łukasz" />);
    expect(screen.getByTestId('a-initial', hidden)).toHaveTextContent('Ł');
    expect(screen.queryByLabelText(/Zdjęcie/, hidden)).toBeNull();
  });

  it('falls back to the initial when the image fails to load, and tries a new URL again', async () => {
    const { rerender } = await render(<Avatar testID="a" uri={URL} name="Michał" />);
    await fireEvent(screen.getByTestId('a-image'), 'error');
    expect(screen.getByTestId('a-initial', hidden)).toHaveTextContent('M');
    await rerender(<Avatar testID="a" uri={`${URL}2`} name="Michał" />);
    expect(screen.getByTestId('a-image')).toBeOnTheScreen();
  });

  it.each([
    ['sm', 40],
    ['md', 56],
    ['lg', 96],
  ] as const)('has a fixed size (%s)', async (size, side) => {
    await render(<Avatar testID="a" name="Ola" size={size} />);
    expect(screen.getByTestId('a', hidden)).toHaveStyle({ width: side, height: side });
  });
});

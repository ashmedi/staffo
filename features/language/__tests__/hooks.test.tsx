import { renderHook } from '@testing-library/react-native';

import i18n from '@/i18n';

import { useSyncLanguage } from '../hooks';

const mockSetLanguage = jest.fn((_language: string) => Promise.resolve());
jest.mock('../api', () => ({ setLanguage: (language: string) => mockSetLanguage(language) }));

type Props = { id: string | undefined };

describe('useSyncLanguage', () => {
  beforeEach(async () => {
    mockSetLanguage.mockClear();
    mockSetLanguage.mockImplementation(() => Promise.resolve());
    await i18n.changeLanguage('pl');
  });

  it('sends nothing while signed out', async () => {
    await renderHook(() => useSyncLanguage(undefined));
    expect(mockSetLanguage).not.toHaveBeenCalled();
  });

  it('sends the language once after sign-in, not again on re-render', async () => {
    const { rerender } = await renderHook<void, Props>(({ id }) => useSyncLanguage(id), { initialProps: { id: 'u1' } });
    await rerender({ id: 'u1' });
    expect(mockSetLanguage).toHaveBeenCalledTimes(1);
    expect(mockSetLanguage).toHaveBeenCalledWith('pl');
  });

  it('sends again when the language changes', async () => {
    await renderHook(() => useSyncLanguage('u1'));
    await i18n.changeLanguage('en');
    expect(mockSetLanguage).toHaveBeenCalledTimes(2);
    expect(mockSetLanguage).toHaveBeenLastCalledWith('en');
  });

  it('sends again after signing out and in', async () => {
    const { rerender } = await renderHook<void, Props>(({ id }) => useSyncLanguage(id), { initialProps: { id: 'u1' } });
    await rerender({ id: undefined });
    await rerender({ id: 'u2' });
    expect(mockSetLanguage).toHaveBeenCalledTimes(2);
  });

  it('ignores a failure silently (the next app start tries again)', async () => {
    mockSetLanguage.mockImplementation(() => Promise.reject(new Error('invalid_language')));
    await expect(renderHook(() => useSyncLanguage('u1'))).resolves.toBeDefined();
    expect(mockSetLanguage).toHaveBeenCalledTimes(1);
  });
});

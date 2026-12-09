import { AppState } from 'react-native';

describe('queryClient focus handling', () => {
  it('treats the app returning to the foreground as a focus event', () => {
    let listener: (state: string) => void = () => {};
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_event: string, handler: (state: string) => void) => {
      listener = handler;
      return { remove: jest.fn() };
    }) as never);

    // Load the module and TanStack Query together, so both share one focus manager.
    jest.isolateModules(() => {
      /* eslint-disable @typescript-eslint/no-require-imports */
      require('../queryClient');
      const { focusManager } = require('@tanstack/react-query') as typeof import('@tanstack/react-query');
      /* eslint-enable @typescript-eslint/no-require-imports */
      // Subscribing happens when the first query observes focus.
      const unsubscribe = focusManager.subscribe(() => {});

      listener('background');
      expect(focusManager.isFocused()).toBe(false);
      listener('active');
      expect(focusManager.isFocused()).toBe(true);
      unsubscribe();
    });
    jest.restoreAllMocks();
  });
});

import { mapOnboardingError } from '../errors';

describe('mapOnboardingError', () => {
  it('maps the known cases', () => {
    expect(mapOnboardingError({ message: 'profile missing or role already set' })).toBe('roleSet');
    expect(mapOnboardingError({ message: 'not authenticated' })).toBe('unauthenticated');
    expect(mapOnboardingError({ status: 401, message: 'x' })).toBe('unauthenticated');
    expect(mapOnboardingError({ message: 'TypeError: Network request failed' })).toBe('network');
    expect(mapOnboardingError({ message: 'boom' })).toBe('unknown');
    expect(mapOnboardingError(null)).toBe('unknown');
  });
});

import { mapPushError } from '../errors';

describe('mapPushError', () => {
  it('signs out on an expired session', () => {
    expect(mapPushError({ message: 'not_authenticated' }).signOut).toBe(true);
    expect(mapPushError({ status: 401 }).signOut).toBe(true);
    expect(mapPushError({ code: 'PGRST301' }).signOut).toBe(true);
  });

  it('skips invalid token and platform, keeping only the code', () => {
    expect(mapPushError({ message: 'invalid_token' })).toMatchObject({ skip: true, code: 'invalid_token' });
    expect(mapPushError({ message: 'invalid_platform' })).toMatchObject({ skip: true, code: 'invalid_platform' });
  });

  it('maps invalid_value to the unknown message and network failures to the network message', () => {
    expect(mapPushError({ message: 'invalid_value' })).toMatchObject({ key: 'common.errors.unknown' });
    expect(mapPushError({ message: 'Network request failed' }).key).toBe('common.errors.network');
    expect(mapPushError(undefined).key).toBe('common.errors.unknown');
  });
});

import { mapAuthError } from '../errors';

describe('mapAuthError', () => {
  beforeEach(() => jest.spyOn(console, 'warn').mockImplementation(() => {}));
  afterEach(() => jest.restoreAllMocks());

  it.each([
    [{ code: 'invalid_credentials', status: 400 }, 'auth.errors.invalidCredentials'],
    [{ code: 'user_already_exists', status: 422 }, 'auth.errors.emailTaken'],
    [{ code: 'weak_password', status: 422 }, 'auth.errors.weakPassword'],
    [{ code: 'over_request_rate_limit', status: 429 }, 'auth.errors.rateLimited'],
    [{ code: 'something_else', status: 429 }, 'auth.errors.rateLimited'],
    [{ name: 'AuthRetryableFetchError', status: 0 }, 'common.errors.network'],
    [new TypeError('Network request failed'), 'common.errors.network'],
    [new TypeError('Failed to fetch'), 'common.errors.network'],
    [{ code: 'unexpected_failure', status: 500 }, 'common.errors.unknown'],
    [new Error('boom'), 'common.errors.unknown'],
    [undefined, 'common.errors.unknown'],
    ['string error', 'common.errors.unknown'],
  ])('maps %p to %s', (error, key) => {
    expect(mapAuthError(error)).toBe(key);
  });

  it('logs only the code and status for unmapped errors in development', () => {
    mapAuthError({ code: 'odd', status: 418, message: 'secret details' });
    expect(console.warn).toHaveBeenCalledWith('[auth] Unmapped error', { code: 'odd', status: 418 });
  });
});

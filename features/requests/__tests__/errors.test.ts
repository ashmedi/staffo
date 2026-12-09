import { mapRequestError } from '../errors';

describe('mapRequestError', () => {
  it.each([
    ['start_in_past', 'requests.errors.startInvalid', 'startDate'],
    ['start_too_far', 'requests.errors.startInvalid', 'startDate'],
    ['end_required', 'requests.errors.endInvalid', 'endTime'],
    ['invalid_end', 'requests.errors.endInvalid', 'endTime'],
    ['invalid_rate', 'requests.errors.invalidRate', 'rate'],
    ['invalid_headcount', 'requests.errors.invalidHeadcount', 'headcount'],
  ])('%s -> field error', (message, key, field) => {
    expect(mapRequestError({ message })).toMatchObject({ key, field });
  });
  it('company_not_verified -> banner and refetch the company', () => {
    expect(mapRequestError({ message: 'company_not_verified' })).toMatchObject({
      key: 'requests.errors.notVerified',
      refetchCompany: true,
    });
  });
  it('request_not_found -> not found view', () => {
    expect(mapRequestError({ message: 'request_not_found' }).notFound).toBe(true);
  });
  it('not_open -> message and refetch the request', () => {
    expect(mapRequestError({ message: 'not_open' })).toMatchObject({ key: 'requests.errors.notOpen', refetchRequest: true });
  });
  it.each(['no_company', 'no_location', 'invalid_position', 'invalid_cooperation', 'invalid_experience'])('%s -> generic', (message) => {
    expect(mapRequestError({ message }).key).toBe('requests.errors.generic');
  });
  it('not_authenticated or 401 -> sign out', () => {
    expect(mapRequestError({ message: 'not_authenticated' }).signOut).toBe(true);
    expect(mapRequestError({ status: 401, message: 'x' }).signOut).toBe(true);
  });
  it('network failure and anything else', () => {
    expect(mapRequestError({ message: 'TypeError: Network request failed' }).key).toBe('common.errors.network');
    expect(mapRequestError({ message: 'boom' }).key).toBe('common.errors.unknown');
    expect(mapRequestError(null).key).toBe('common.errors.unknown');
  });
});

import { mapEmployerError } from '../errors';

describe('mapEmployerError', () => {
  it.each([
    ['invalid_name', 'employer.errors.invalidName', 'name', 1],
    ['invalid_tax_id', 'employer.errors.invalidTaxId', 'taxId', 1],
    ['invalid_location', 'employer.errors.invalidLocation', 'locationName', 2],
    ['invalid_address', 'employer.errors.invalidLocation', 'address', 2],
    ['invalid_phone', 'employer.errors.invalidPhone', 'phone', 3],
  ])('%s -> field error', (message, key, field, step) => {
    expect(mapEmployerError({ message })).toMatchObject({ key, field, step });
  });

  it('company_locked -> locked message', () => {
    expect(mapEmployerError({ message: 'company_locked' }).key).toBe('employer.errors.companyLocked');
  });
  it('company_exists -> refetch the company', () => {
    expect(mapEmployerError({ message: 'company_exists' }).refetchCompany).toBe(true);
  });
  it.each(['not_an_employer', 'no_company', 'invalid_city', 'invalid_location_id'])('%s -> generic', (message) => {
    expect(mapEmployerError({ message }).key).toBe('employer.errors.generic');
  });
  it('not_authenticated or 401 -> sign out', () => {
    expect(mapEmployerError({ message: 'not_authenticated' }).signOut).toBe(true);
    expect(mapEmployerError({ status: 401, message: 'x' }).signOut).toBe(true);
  });
  it('network failure and anything else', () => {
    expect(mapEmployerError({ message: 'TypeError: Network request failed' }).key).toBe('common.errors.network');
    expect(mapEmployerError({ message: 'boom' }).key).toBe('common.errors.unknown');
    expect(mapEmployerError(null).key).toBe('common.errors.unknown');
  });
});

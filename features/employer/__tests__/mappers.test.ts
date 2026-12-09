import { companyToForm, formToRegisterParams, formToUpdateParams, isValidTaxId, normalizeTaxId } from '../mappers';
import { defaultCompanyFormValues, type CompanyFormValues } from '../schemas';

describe('normalizeTaxId', () => {
  it('removes spaces and dashes', () => {
    expect(normalizeTaxId('123-456-32-18')).toBe('1234563218');
    expect(normalizeTaxId(' 123 456 32 18 ')).toBe('1234563218');
    expect(normalizeTaxId('1234563218')).toBe('1234563218');
  });
  it('tolerates pasted formats: PL prefix, non-breaking spaces, en dashes, dots, surrounding text whitespace', () => {
    expect(normalizeTaxId('PL1234563218')).toBe('1234563218');
    expect(normalizeTaxId('pl 123-456-32-18')).toBe('1234563218');
    expect(normalizeTaxId('123\u00A0456\u00A032\u00A018')).toBe('1234563218');
    expect(normalizeTaxId('123\u2013456\u201332\u201318')).toBe('1234563218');
    expect(normalizeTaxId('123.456.32.18')).toBe('1234563218');
    expect(normalizeTaxId('\n1234563218\t')).toBe('1234563218');
    expect(isValidTaxId('PL 526-104-08-28')).toBe(true);
  });
  it('rejects anything that is not exactly 10 digits', () => {
    expect(normalizeTaxId('123456321')).toBeNull();
    expect(normalizeTaxId('12345632189')).toBeNull();
    expect(normalizeTaxId('12345632ab')).toBeNull();
    expect(normalizeTaxId('PLPL1234563218')).toBeNull();
    expect(normalizeTaxId('1234563218x')).toBeNull();
    expect(normalizeTaxId('')).toBeNull();
  });
});

describe('isValidTaxId', () => {
  it('accepts a number with a correct checksum, in any accepted format', () => {
    expect(isValidTaxId('1234563218')).toBe(true);
    expect(isValidTaxId('123-456-32-18')).toBe(true);
    expect(isValidTaxId('526 104 08 28')).toBe(true);
  });
  it('rejects a wrong checksum, wrong length and checksum 10', () => {
    expect(isValidTaxId('1234563219')).toBe(false);
    expect(isValidTaxId('123456321')).toBe(false);
    expect(isValidTaxId('1234567890')).toBe(false); // sum mod 11 = 10 is never valid
  });
});

const valid: CompanyFormValues = {
  ...defaultCompanyFormValues,
  name: '  Restauracja X ',
  taxId: '123-456-32-18',
  locationName: ' Kazimierz ',
  address: ' ul. Długa 1 ',
  cityId: 1,
  phone: '+48 500 100 200',
};

describe('formToRegisterParams', () => {
  it('trims, normalises the NIP and the phone', () => {
    expect(formToRegisterParams(valid)).toEqual({
      p_name: 'Restauracja X',
      p_tax_id: '1234563218',
      p_location_name: 'Kazimierz',
      p_address: 'ul. Długa 1',
      p_city_id: 1,
      p_phone: '+48500100200',
    });
  });
  it('refuses an invalid form', () => {
    expect(() => formToRegisterParams({ ...valid, cityId: null })).toThrow();
    expect(() => formToRegisterParams({ ...valid, phone: '500100200' })).toThrow();
  });
});

describe('formToUpdateParams', () => {
  it('adds the venue id', () => {
    expect(formToUpdateParams(valid, 'loc-1')).toMatchObject({ p_location_id: 'loc-1', p_tax_id: '1234563218' });
  });
});

describe('companyToForm', () => {
  it('uses the first venue', () => {
    const form = companyToForm({
      company_id: 'c1', name: 'X', tax_id: '1234563218', is_verified: false, verified_at: null, phone: '+48500100200',
      locations: [
        { id: 'l1', name: 'Kazimierz', address: 'ul. Długa 1', city_id: 1, city: 'Kraków' },
        { id: 'l2', name: 'Other', address: 'ul. Inna 2', city_id: 1, city: 'Kraków' },
      ],
    });
    expect(form).toEqual({
      name: 'X', taxId: '1234563218', locationName: 'Kazimierz', address: 'ul. Długa 1', cityId: 1, phone: '+48500100200',
    });
  });
});

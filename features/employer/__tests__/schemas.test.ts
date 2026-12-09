import { companyFormSchema, companyResponseSchema, defaultCompanyFormValues, isStepValid, stepIssues, type CompanyFormValues } from '../schemas';

const base: CompanyFormValues = {
  ...defaultCompanyFormValues,
  name: 'Restauracja X',
  taxId: '1234563218',
  locationName: 'Kazimierz',
  address: 'ul. Długa 1',
  cityId: 1,
  phone: '+48 500 100 200',
};

const issues = (values: Partial<CompanyFormValues>) => {
  const r = companyFormSchema.safeParse({ ...base, ...values });
  return r.success ? [] : r.error.issues.map((i) => `${String(i.path[0])}:${i.message}`);
};

describe('companyFormSchema', () => {
  it('accepts a valid form', () => expect(issues({})).toEqual([]));

  it('rejects empty required fields', () => {
    expect(issues(defaultCompanyFormValues).sort()).toEqual(
      [
        'name:employer.validation.nameRequired',
        'taxId:employer.validation.taxIdInvalid',
        'locationName:employer.validation.locationNameRequired',
        'address:employer.validation.addressRequired',
        'cityId:employer.validation.cityRequired',
        'phone:employer.validation.phoneInvalid',
      ].sort(),
    );
  });
  it('company name: 2-100 characters after trimming', () => {
    expect(issues({ name: ' a ' })).toContain('name:employer.validation.nameRequired');
    expect(issues({ name: 'ab' })).toEqual([]);
    expect(issues({ name: 'a'.repeat(100) })).toEqual([]);
    expect(issues({ name: 'a'.repeat(101) })).toContain('name:employer.validation.nameTooLong');
  });
  it('NIP: length and checksum', () => {
    expect(issues({ taxId: '1234563219' })).toContain('taxId:employer.validation.taxIdInvalid');
    expect(issues({ taxId: '123456321' })).toContain('taxId:employer.validation.taxIdInvalid');
    expect(issues({ taxId: '123 456 32 18' })).toEqual([]);
  });
  it('venue name: 1-100 characters', () => {
    expect(issues({ locationName: '  ' })).toContain('locationName:employer.validation.locationNameRequired');
    expect(issues({ locationName: 'a'.repeat(101) })).toContain('locationName:employer.validation.locationNameTooLong');
  });
  it('address: 3-200 characters', () => {
    expect(issues({ address: 'ab' })).toContain('address:employer.validation.addressRequired');
    expect(issues({ address: 'a'.repeat(201) })).toContain('address:employer.validation.addressTooLong');
  });
  it('phone: valid international number', () => {
    expect(issues({ phone: '500100200' })).toContain('phone:employer.validation.phoneInvalid');
    expect(issues({ phone: '+14155550100' })).toEqual([]);
  });
});

describe('step validity', () => {
  it('only counts the issues of that step', () => {
    const v = { ...base, taxId: '1', phone: '+48' };
    expect(isStepValid(1, v)).toBe(false);
    expect(isStepValid(2, v)).toBe(true);
    expect(isStepValid(3, v)).toBe(false);
    expect(stepIssues(1, v)).toEqual(['employer.validation.taxIdInvalid']);
  });
});

describe('companyResponseSchema', () => {
  const response = {
    company_id: 'c1', name: 'X', tax_id: '1234563218', is_verified: false, verified_at: null, phone: '+48500100200',
    locations: [{ id: 'l1', name: 'Kazimierz', address: 'ul. Długa 1', city_id: 1, city: 'Kraków' }],
  };
  it('accepts the documented response and rejects a malformed one', () => {
    expect(companyResponseSchema.safeParse(response).success).toBe(true);
    expect(companyResponseSchema.safeParse({ ...response, is_verified: 'no' }).success).toBe(false);
    expect(companyResponseSchema.safeParse({ ...response, locations: 'x' }).success).toBe(false);
  });
});

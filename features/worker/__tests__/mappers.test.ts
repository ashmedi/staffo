import {
  experienceKeyToMonths,
  experienceMonthsToKey,
  formToRpcParams,
  normalizePhone,
  parseRate,
  profileToForm,
} from '../mappers';
import { defaultWorkerFormValues, type WorkerFormValues } from '../schemas';

describe('experience mapping', () => {
  it('maps ranges to their lower bound in months', () => {
    expect(['lt6m', '6to12m', '1to2y', '2to5y', '5yplus'].map((k) => experienceKeyToMonths(k as never))).toEqual([
      0, 6, 12, 24, 60,
    ]);
  });
  it('maps months back to the range, also for values that are not an exact bound', () => {
    expect(experienceMonthsToKey(0)).toBe('lt6m');
    expect(experienceMonthsToKey(5)).toBe('lt6m');
    expect(experienceMonthsToKey(6)).toBe('6to12m');
    expect(experienceMonthsToKey(11)).toBe('6to12m');
    expect(experienceMonthsToKey(18)).toBe('1to2y');
    expect(experienceMonthsToKey(24)).toBe('2to5y');
    expect(experienceMonthsToKey(59)).toBe('2to5y');
    expect(experienceMonthsToKey(60)).toBe('5yplus');
    expect(experienceMonthsToKey(600)).toBe('5yplus');
  });
});

describe('normalizePhone', () => {
  it('normalises a valid Polish number to E.164', () => {
    expect(normalizePhone('+48 500 100 200')).toBe('+48500100200');
    expect(normalizePhone(' +48500100200 ')).toBe('+48500100200');
  });
  it('accepts a valid foreign number', () => {
    expect(normalizePhone('+1 415 555 0100')).toBe('+14155550100');
  });
  it('rejects numbers without a prefix, too short numbers and junk', () => {
    expect(normalizePhone('500100200')).toBeNull();
    expect(normalizePhone('+48')).toBeNull();
    expect(normalizePhone('+48 123')).toBeNull();
    expect(normalizePhone('abc')).toBeNull();
    expect(normalizePhone('')).toBeNull();
  });
});

describe('parseRate', () => {
  it('treats empty as not specified', () => {
    expect(parseRate('')).toBeNull();
    expect(parseRate('  ')).toBeNull();
  });
  it('accepts comma or dot, up to two decimals, 0-9999', () => {
    expect(parseRate('35')).toBe(35);
    expect(parseRate('35,5')).toBe(35.5);
    expect(parseRate('35.25')).toBe(35.25);
    expect(parseRate('0')).toBe(0);
    expect(parseRate('9999')).toBe(9999);
  });
  it('rejects invalid values', () => {
    for (const bad of ['10000', '-1', '1.234', 'abc', '1,2,3', '12 zł']) expect(parseRate(bad)).toBeUndefined();
  });
});

const valid: WorkerFormValues = {
  ...defaultWorkerFormValues,
  positions: [
    { positionId: 2, experience: '2to5y' },
    { positionId: 1, experience: 'lt6m' },
  ],
  cityId: 1,
  maxDistanceKm: 25,
  rateMin: '35,50',
  status: 'side_jobs',
  weekdays: [6, 5],
  phone: '+48 500 100 200',
  bio: '  Hello  ',
};

describe('formToRpcParams', () => {
  it('builds the RPC parameters', () => {
    expect(formToRpcParams(valid)).toEqual({
      p_city_id: 1,
      p_max_distance_km: 25,
      p_rate_min: 35.5,
      p_status: 'side_jobs',
      p_available_from: null,
      p_positions: [
        { position_id: 2, experience_months: 24 },
        { position_id: 1, experience_months: 0 },
      ],
      p_weekdays: [5, 6],
      p_bio: 'Hello',
      p_phone: '+48500100200',
    });
  });
  it('sends the date only for from_date, as YYYY-MM-DD, and null for empty rate and bio', () => {
    const params = formToRpcParams({
      ...valid,
      status: 'from_date',
      availableFrom: new Date(2026, 11, 24),
      rateMin: '',
      bio: ' ',
    });
    expect(params.p_available_from).toBe('2026-12-24');
    expect(params.p_rate_min).toBeNull();
    expect(params.p_bio).toBeNull();
    expect(formToRpcParams({ ...valid, status: 'now', availableFrom: new Date(2026, 11, 24) }).p_available_from).toBeNull();
  });
  it('keeps the weekdays as selected', () => {
    expect(formToRpcParams({ ...valid, status: 'now' }).p_weekdays).toEqual([5, 6]);
  });
});

describe('profileToForm', () => {
  it('maps the server profile to form values', () => {
    const form = profileToForm({
      city_id: 1,
      city: 'Kraków',
      max_distance_km: 15,
      rate_min: 35,
      status: 'from_date',
      available_from: '2026-12-24',
      is_visible: true,
      bio: null,
      availability_confirmed_at: '2026-12-09T06:37:38+01:00',
      phone: '+48500100200',
      positions: [{ position_id: 1, experience_months: 18 }],
      weekdays: [5],
    });
    expect(form.positions).toEqual([{ positionId: 1, experience: '1to2y' }]);
    expect(form.rateMin).toBe('35');
    expect(form.availableFrom).toEqual(new Date(2026, 11, 24));
    expect(form.bio).toBe('');
  });
});

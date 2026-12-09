import { dateRange, defaultWorkerFormValues, isStepValid, stepIssues, workerFormSchema, workerProfileResponseSchema, type WorkerFormValues } from '../schemas';

const base: WorkerFormValues = {
  ...defaultWorkerFormValues,
  positions: [{ positionId: 1, experience: '1to2y' }],
  cityId: 1,
  status: 'now',
  phone: '+48 500 100 200',
};

const issues = (values: Partial<WorkerFormValues>) => {
  const r = workerFormSchema.safeParse({ ...base, ...values });
  return r.success ? [] : r.error.issues.map((i) => `${String(i.path[0])}:${i.message}`);
};

describe('workerFormSchema', () => {
  it('accepts a valid form', () => {
    expect(issues({})).toEqual([]);
  });
  it('requires at least one position and an experience for each', () => {
    expect(issues({ positions: [] })).toContain('positions:worker.validation.positionsRequired');
    expect(issues({ positions: [{ positionId: 1, experience: null }] })).toContain(
      'positions:worker.validation.experienceRequired',
    );
  });
  it('requires a city and a status', () => {
    expect(issues({ cityId: null })).toContain('cityId:worker.validation.cityRequired');
    expect(issues({ status: null })).toContain('status:worker.validation.statusRequired');
  });
  it('from_date requires a date from today to one year ahead', () => {
    const { min, max } = dateRange();
    const day = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
    expect(issues({ status: 'from_date', availableFrom: null })).toContain('availableFrom:worker.validation.dateRequired');
    expect(issues({ status: 'from_date', availableFrom: day(min, -1) })).toContain(
      'availableFrom:worker.validation.dateOutOfRange',
    );
    expect(issues({ status: 'from_date', availableFrom: day(max, 1) })).toContain(
      'availableFrom:worker.validation.dateOutOfRange',
    );
    expect(issues({ status: 'from_date', availableFrom: min })).toEqual([]);
    expect(issues({ status: 'from_date', availableFrom: max })).toEqual([]);
    // The date does not matter for other statuses.
    expect(issues({ status: 'now', availableFrom: null })).toEqual([]);
  });
  it('side_jobs requires at least one weekday', () => {
    expect(issues({ status: 'side_jobs', weekdays: [] })).toContain('weekdays:worker.validation.weekdaysRequired');
    expect(issues({ status: 'side_jobs', weekdays: [5] })).toEqual([]);
    expect(issues({ status: 'now', weekdays: [] })).toEqual([]);
  });
  it('requires a valid phone', () => {
    expect(issues({ phone: '500100200' })).toContain('phone:worker.validation.phoneInvalid');
    expect(issues({ phone: '+48' })).toContain('phone:worker.validation.phoneInvalid');
    expect(issues({ phone: '+14155550100' })).toEqual([]);
  });
  it('limits the description to 500 characters', () => {
    expect(issues({ bio: 'a'.repeat(500) })).toEqual([]);
    expect(issues({ bio: 'a'.repeat(501) })).toContain('bio:worker.validation.bioTooLong');
  });
  it('validates the rate', () => {
    expect(issues({ rateMin: '' })).toEqual([]);
    expect(issues({ rateMin: '12,5' })).toEqual([]);
    expect(issues({ rateMin: '10000' })).toContain('rateMin:worker.validation.rateInvalid');
  });
});

describe('step validity', () => {
  it('only counts the issues of that step', () => {
    const v = { ...base, positions: [], phone: '+48' };
    expect(isStepValid(1, v)).toBe(false);
    expect(isStepValid(2, v)).toBe(true);
    expect(isStepValid(3, v)).toBe(true);
    expect(isStepValid(4, v)).toBe(false);
    expect(stepIssues(1, v)).toEqual(['worker.validation.positionsRequired']);
  });
});

describe('workerProfileResponseSchema', () => {
  const response = {
    city_id: 1, city: 'Kraków', max_distance_km: 15, rate_min: 35, status: 'side_jobs', available_from: null,
    is_visible: true, bio: null, availability_confirmed_at: '2026-12-09T06:37:38+01:00', phone: '+48500100200',
    positions: [{ position_id: 1, experience_months: 24 }], weekdays: [5, 6],
  };
  it('accepts the documented response and rejects a malformed one', () => {
    expect(workerProfileResponseSchema.safeParse(response).success).toBe(true);
    expect(workerProfileResponseSchema.safeParse({ ...response, status: 'busy' }).success).toBe(false);
    expect(workerProfileResponseSchema.safeParse({ ...response, positions: 'x' }).success).toBe(false);
  });
});

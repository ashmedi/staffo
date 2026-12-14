import { defaultRequestFormValues, requestFormSchema, requestSchema, type RequestFormValues } from '../schemas';

const DAY = 24 * 60 * 60 * 1000;
const dayOffset = (n: number) => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + n);
};
const time = (h: number, m = 0) => new Date(2000, 0, 1, h, m);

const single: RequestFormValues = {
  ...defaultRequestFormValues,
  positionId: 1,
  cooperation: 'single_shift',
  startDate: dayOffset(2),
  startTime: time(15),
  endTime: time(23),
  rate: '35',
};

const issues = (values: Partial<RequestFormValues>) => {
  const r = requestFormSchema.safeParse({ ...single, ...values });
  return r.success ? [] : r.error.issues.map((i) => `${String(i.path[0])}:${i.message}`);
};

describe('requestFormSchema', () => {
  it('accepts a valid single shift, casual and permanent request', () => {
    expect(issues({})).toEqual([]);
    expect(issues({ cooperation: 'casual', endDate: dayOffset(4), endTime: time(18) })).toEqual([]);
    expect(issues({ cooperation: 'permanent', endTime: null })).toEqual([]);
  });
  it('requires a position, a cooperation type and a rate', () => {
    expect(issues({ positionId: null })).toContain('positionId:requests.validation.positionRequired');
    expect(issues({ cooperation: null })).toContain('cooperation:requests.validation.cooperationRequired');
    expect(issues({ rate: '' })).toContain('rate:requests.validation.rateRequired');
  });
  it('rejects a zero, negative, too high or malformed rate', () => {
    for (const rate of ['0', '-5', '10000', '1.234', 'abc']) {
      expect(issues({ rate })).toContain('rate:requests.validation.rateInvalid');
    }
    expect(issues({ rate: '35,5' })).toEqual([]);
  });
  it('requires a start date and time', () => {
    expect(issues({ startDate: null })).toContain('startDate:requests.validation.dateRequired');
    expect(issues({ startTime: null })).toContain('startTime:requests.validation.timeRequired');
  });
  it('rejects a start in the past and a start more than 90 days ahead', () => {
    expect(issues({ startDate: dayOffset(-1) })).toContain('startDate:requests.validation.startInPast');
    expect(issues({ startDate: dayOffset(91), startTime: time(12) })).toContain('startDate:requests.validation.startTooFar');
    expect(issues({ startDate: dayOffset(89), startTime: time(12) })).toEqual([]);
  });
  it('a start earlier today is in the past', () => {
    const now = new Date();
    const earlier = new Date(now.getTime() - 60 * 1000);
    const r = issues({ startDate: earlier, startTime: earlier, endTime: time(23, 59) });
    expect(r).toContain('startDate:requests.validation.startInPast');
    expect(Date.now() - earlier.getTime()).toBeLessThan(DAY);
  });
  it('single shift: the end is required; an earlier end time is fine (next day)', () => {
    expect(issues({ endTime: null })).toContain('endTime:requests.validation.endRequired');
    expect(issues({ startTime: time(20), endTime: time(2) })).toEqual([]);
  });
  it('casual: end date and time are required and the end must be after the start', () => {
    const casual = { cooperation: 'casual' as const, endDate: dayOffset(4), endTime: time(18) };
    expect(issues({ ...casual, endDate: null })).toContain('endDate:requests.validation.endDateRequired');
    expect(issues({ ...casual, endTime: null })).toContain('endTime:requests.validation.endRequired');
    expect(issues({ ...casual, endDate: dayOffset(1) })).toContain('endTime:requests.validation.endBeforeStart');
    expect(issues({ ...casual, endDate: dayOffset(2), endTime: time(15) })).toContain('endTime:requests.validation.endBeforeStart');
  });
  it('permanent: no end is required', () => {
    expect(issues({ cooperation: 'permanent', endTime: null, endDate: null })).toEqual([]);
  });
  it('limits the headcount to 1-20', () => {
    expect(issues({ headcount: 0 })).toContain('headcount:requests.validation.headcountInvalid');
    expect(issues({ headcount: 21 })).toContain('headcount:requests.validation.headcountInvalid');
    expect(issues({ headcount: 20 })).toEqual([]);
    expect(issues({ headcount: 1 })).toEqual([]);
  });
});

describe('requestSchema', () => {
  const response = {
    id: 'a', position_id: 1, cooperation: 'single_shift', starts_at: '2030-03-05T15:00:00+01:00', ends_at: '2030-03-05T23:00:00+01:00',
    rate: 35, headcount: 2, accepted_count: 0, min_experience_months: 12, status: 'open', created_at: '2030-01-01T00:00:00Z',
    location: { id: 'l', name: 'Kazimierz', address: 'ul. Długa 1', city: 'Kraków' },
  };
  it('accepts the documented response and rejects a malformed one', () => {
    expect(requestSchema.safeParse(response).success).toBe(true);
    expect(requestSchema.safeParse({ ...response, ends_at: null, cooperation: 'permanent' }).success).toBe(true);
    expect(requestSchema.safeParse({ ...response, status: 'done' }).success).toBe(false);
    expect(requestSchema.safeParse({ ...response, location: null }).success).toBe(false);
  });
});

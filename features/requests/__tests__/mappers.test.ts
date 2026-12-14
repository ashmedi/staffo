import {
  combineDateTime,
  computeSchedule,
  experienceKeyForMonths,
  experienceMonthsToOption,
  formToRpcParams,
  groupRequests,
  requestToPrefill,
} from '../mappers';
import { defaultRequestFormValues, type MyRequest, type RequestFormValues } from '../schemas';

const d = (y: number, m: number, day: number) => new Date(y, m - 1, day);
const t = (h: number, min = 0) => new Date(2000, 0, 1, h, min);

const base: RequestFormValues = { ...defaultRequestFormValues, positionId: 1, rate: '35,5', headcount: 2, experienceMonths: 12 };

describe('combineDateTime', () => {
  it('takes the date from one value and the time of day from the other', () => {
    expect(combineDateTime(d(2030, 3, 5), t(18, 30))).toEqual(new Date(2030, 2, 5, 18, 30, 0, 0));
  });
});

describe('computeSchedule', () => {
  it('single shift: same date', () => {
    const s = computeSchedule({ ...base, cooperation: 'single_shift', startDate: d(2030, 3, 5), startTime: t(15), endDate: null, endTime: t(23) });
    expect(s.startsAt).toEqual(new Date(2030, 2, 5, 15, 0));
    expect(s.endsAt).toEqual(new Date(2030, 2, 5, 23, 0));
    expect(s.endsNextDay).toBe(false);
  });
  it('single shift: an end not later than the start is on the next day', () => {
    const s = computeSchedule({ ...base, cooperation: 'single_shift', startDate: d(2030, 3, 5), startTime: t(20), endDate: null, endTime: t(2) });
    expect(s.endsAt).toEqual(new Date(2030, 2, 6, 2, 0));
    expect(s.endsNextDay).toBe(true);
    const equal = computeSchedule({ ...base, cooperation: 'single_shift', startDate: d(2030, 3, 5), startTime: t(20), endDate: null, endTime: t(20) });
    expect(equal.endsNextDay).toBe(true);
  });
  it('single shift over a month boundary', () => {
    const s = computeSchedule({ ...base, cooperation: 'single_shift', startDate: d(2030, 3, 31), startTime: t(22), endDate: null, endTime: t(3) });
    expect(s.endsAt).toEqual(new Date(2030, 3, 1, 3, 0));
  });
  it('casual: both timestamps as entered, over several days', () => {
    const s = computeSchedule({ ...base, cooperation: 'casual', startDate: d(2030, 3, 5), startTime: t(9), endDate: d(2030, 3, 8), endTime: t(17) });
    expect(s.startsAt).toEqual(new Date(2030, 2, 5, 9, 0));
    expect(s.endsAt).toEqual(new Date(2030, 2, 8, 17, 0));
    expect(s.endsNextDay).toBe(false);
  });
  it('casual: no end until both end inputs are set', () => {
    expect(computeSchedule({ ...base, cooperation: 'casual', startDate: d(2030, 3, 5), startTime: t(9), endDate: d(2030, 3, 8), endTime: null }).endsAt).toBeNull();
  });
  it('permanent: no end, even if end inputs hold values', () => {
    const s = computeSchedule({ ...base, cooperation: 'permanent', startDate: d(2030, 3, 5), startTime: t(9), endDate: d(2030, 3, 8), endTime: t(17) });
    expect(s.endsAt).toBeNull();
    expect(s.startsAt).toEqual(new Date(2030, 2, 5, 9, 0));
  });
  it('has no start until date and time are both set', () => {
    expect(computeSchedule({ ...base, cooperation: 'permanent', startDate: d(2030, 3, 5), startTime: null, endDate: null, endTime: null }).startsAt).toBeNull();
  });
});

describe('formToRpcParams', () => {
  it('builds the RPC parameters with ISO timestamps', () => {
    const params = formToRpcParams({
      ...base, cooperation: 'single_shift', startDate: d(2030, 3, 5), startTime: t(15), endTime: t(23),
    });
    expect(params).toEqual({
      p_position_id: 1,
      p_cooperation: 'single_shift',
      p_starts_at: new Date(2030, 2, 5, 15, 0).toISOString(),
      p_ends_at: new Date(2030, 2, 5, 23, 0).toISOString(),
      p_rate: 35.5,
      p_headcount: 2,
      p_min_experience_months: 12,
    });
  });
  it('sends a null end for permanent work', () => {
    const params = formToRpcParams({ ...base, cooperation: 'permanent', startDate: d(2030, 3, 5), startTime: t(9) });
    expect(params.p_ends_at).toBeNull();
  });
  it('refuses an invalid form', () => {
    expect(() => formToRpcParams({ ...base, cooperation: 'permanent' })).toThrow();
    expect(() => formToRpcParams({ ...base, positionId: null, cooperation: 'permanent', startDate: d(2030, 3, 5), startTime: t(9) })).toThrow();
  });
});

const req = (over: Partial<MyRequest>): MyRequest => ({
  id: 'x', position_id: 1, cooperation: 'single_shift', starts_at: '2030-03-05T15:00:00+01:00', ends_at: '2030-03-05T23:00:00+01:00',
  rate: 35, headcount: 2, accepted_count: 0, min_experience_months: 12, status: 'open', created_at: '2030-01-01T00:00:00Z',
  location: { id: 'l', name: 'Kazimierz', address: 'ul. Długa 1', city: 'Kraków' }, ...over,
});

describe('groupRequests', () => {
  it('puts open requests in active (soonest first) and the rest in the archive (newest first)', () => {
    const list = [
      req({ id: 'a', starts_at: '2030-03-10T10:00:00Z' }),
      req({ id: 'b', starts_at: '2030-03-05T10:00:00Z' }),
      req({ id: 'c', status: 'filled', starts_at: '2030-02-01T10:00:00Z' }),
      req({ id: 'd', status: 'cancelled', starts_at: '2030-02-20T10:00:00Z' }),
      req({ id: 'e', status: 'expired', starts_at: '2030-01-10T10:00:00Z' }),
    ];
    const { active, archive } = groupRequests(list);
    expect(active.map((r) => r.id)).toEqual(['b', 'a']);
    expect(archive.map((r) => r.id)).toEqual(['d', 'c', 'e']);
  });
  it('handles an empty list', () => {
    expect(groupRequests([])).toEqual({ active: [], archive: [] });
  });
});

describe('experience and prefill', () => {
  it('maps months to the largest option not above them', () => {
    expect(experienceMonthsToOption(0)).toBe(0);
    expect(experienceMonthsToOption(5)).toBe(0);
    expect(experienceMonthsToOption(6)).toBe(6);
    expect(experienceMonthsToOption(18)).toBe(12);
    expect(experienceMonthsToOption(1200)).toBe(60);
    expect(experienceKeyForMonths(24)).toBe('y2');
    expect(experienceKeyForMonths(60)).toBe('y5');
  });
  it('prefills everything except dates and times', () => {
    expect(requestToPrefill(req({ rate: 35.5, headcount: 3, min_experience_months: 24, cooperation: 'casual', position_id: 2 }))).toEqual({
      positionId: 2, cooperation: 'casual', rate: '35.5', headcount: 3, experienceMonths: 24,
    });
  });
});

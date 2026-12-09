import { invitationListSchema, searchWorkersSchema } from '../schemas';
import { invitation, worker } from '../__fixtures__';

describe('searchWorkersSchema', () => {
  it('accepts valid items, an empty list and a missing bio and rate', () => {
    expect(searchWorkersSchema.safeParse([worker(), worker({ worker_id: 'w2', bio: null, rate_min: null })]).success).toBe(true);
    expect(searchWorkersSchema.safeParse([]).success).toBe(true);
  });
  it('rejects malformed items', () => {
    expect(searchWorkersSchema.safeParse(null).success).toBe(false);
    expect(searchWorkersSchema.safeParse([{ ...worker(), status: 'busy' }]).success).toBe(false);
    expect(searchWorkersSchema.safeParse([{ ...worker(), weekdays: [8] }]).success).toBe(false);
    expect(searchWorkersSchema.safeParse([{ ...worker(), experience_months: 'a lot' }]).success).toBe(false);
    expect(searchWorkersSchema.safeParse([{ ...worker(), worker_id: undefined }]).success).toBe(false);
  });
  it('does not let a phone number or surname through', () => {
    const parsed = searchWorkersSchema.parse([{ ...worker(), phone: '+48500100200', last_name: 'Kowalski' }]);
    expect(parsed[0]).not.toHaveProperty('phone');
    expect(parsed[0]).not.toHaveProperty('last_name');
  });
});

describe('invitationListSchema', () => {
  it('accepts every status and side', () => {
    const list = ['pending', 'accepted', 'declined', 'withdrawn', 'expired'].map((status, i) =>
      invitation({ match_id: `m${i}`, status: status as never }),
    );
    expect(invitationListSchema.safeParse(list).success).toBe(true);
    expect(invitationListSchema.safeParse([invitation({ initiated_by: 'worker' })]).success).toBe(true);
  });
  it('rejects malformed items', () => {
    expect(invitationListSchema.safeParse([{ ...invitation(), status: 'done' }]).success).toBe(false);
    expect(invitationListSchema.safeParse([{ ...invitation(), initiated_by: 'admin' }]).success).toBe(false);
    expect(invitationListSchema.safeParse([{ ...invitation(), expires_at: null }]).success).toBe(false);
    expect(invitationListSchema.safeParse('x').success).toBe(false);
  });
});

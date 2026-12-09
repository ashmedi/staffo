import { invitation } from '../__fixtures__';
import { contactListSchema, matchIdSchema, myInvitationListSchema, myInvitationSchema } from '../schemas';

describe('myInvitationSchema', () => {
  it('accepts a valid invitation, a permanent request (no end) and every status', () => {
    expect(myInvitationSchema.safeParse(invitation()).success).toBe(true);
    const permanent = invitation();
    permanent.request = { ...permanent.request, cooperation: 'permanent', ends_at: null };
    expect(myInvitationSchema.safeParse(permanent).success).toBe(true);
    for (const status of ['pending', 'accepted', 'declined', 'withdrawn', 'expired', 'cancelled'] as const) {
      expect(myInvitationSchema.safeParse(invitation({ status })).success).toBe(true);
    }
  });
  it('rejects malformed payloads', () => {
    expect(myInvitationSchema.safeParse({ ...invitation(), status: 'done' }).success).toBe(false);
    expect(myInvitationSchema.safeParse({ ...invitation(), request: null }).success).toBe(false);
    expect(myInvitationSchema.safeParse({ ...invitation(), company: {} }).success).toBe(false);
    expect(myInvitationSchema.safeParse({ ...invitation(), expires_at: null }).success).toBe(false);
    expect(myInvitationListSchema.safeParse('x').success).toBe(false);
  });
  it('accepts an empty list', () => {
    expect(myInvitationListSchema.safeParse([]).success).toBe(true);
  });
});

describe('contactListSchema', () => {
  it('accepts contacts and an empty list', () => {
    expect(contactListSchema.safeParse([{ role: 'employer', first_name: 'Anna', phone: '+48500100200' }]).success).toBe(true);
    expect(contactListSchema.safeParse([]).success).toBe(true);
  });
  it('rejects a contact without a phone or with an unknown role', () => {
    expect(contactListSchema.safeParse([{ role: 'employer', first_name: 'Anna' }]).success).toBe(false);
    expect(contactListSchema.safeParse([{ role: 'admin', first_name: 'Anna', phone: '1' }]).success).toBe(false);
    expect(contactListSchema.safeParse(null).success).toBe(false);
  });
});

describe('matchIdSchema', () => {
  it('accepts a UUID and rejects anything else', () => {
    expect(matchIdSchema.safeParse('5b0c1f3e-7d44-4a52-9e1b-3c8a6d2f9e10').success).toBe(true);
    expect(matchIdSchema.safeParse('abc').success).toBe(false);
    expect(matchIdSchema.safeParse(undefined).success).toBe(false);
  });
});

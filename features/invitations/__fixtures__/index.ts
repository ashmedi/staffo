import type { MyInvitation } from '../schemas';

export const MATCH_ID = '5b0c1f3e-7d44-4a52-9e1b-3c8a6d2f9e10';

export const invitation = (over: Partial<MyInvitation> = {}): MyInvitation => ({
  match_id: MATCH_ID,
  status: 'pending',
  expires_at: '2030-03-04T10:00:00+01:00',
  created_at: '2030-03-03T10:00:00+01:00',
  responded_at: null,
  cancel_reason: null,
  cancelled_at: null,
  request: {
    id: 'r1', position_id: 1, cooperation: 'single_shift',
    starts_at: '2030-03-05T15:00:00+01:00', ends_at: '2030-03-05T23:00:00+01:00', rate: 35,
  },
  company: { name: 'Firma A' },
  location: { name: 'Lokal A', address: 'ul. Długa 1', city: 'Kraków' },
  ...over,
});

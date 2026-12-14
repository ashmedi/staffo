import { invitation, MATCH_ID } from '@/features/invitations/__fixtures__';

import type { Shift, UpcomingShift } from '../schemas';

export { MATCH_ID };

export const shift = (over: Partial<Shift> = {}): Shift => ({ ...invitation({ status: 'accepted' }), phase: 'upcoming', ...over });

export const upcomingShift = (over: Partial<UpcomingShift> = {}): UpcomingShift => ({
  request: {
    id: 'r1', position_id: 1, cooperation: 'single_shift',
    starts_at: '2030-03-05T15:00:00+01:00', ends_at: '2030-03-05T23:00:00+01:00',
    rate: 35, headcount: 2, accepted_count: 1, min_experience_months: 0, status: 'open',
    created_at: '2030-03-01T10:00:00+01:00',
    location: { id: 'l1', name: 'Kazimierz', address: 'ul. Długa 1', city: 'Kraków' },
  },
  phase: 'upcoming',
  accepted: [{ match_id: 'm1', worker_id: 'w1', first_name: 'Michał' }],
  missing: 1,
  ...over,
});

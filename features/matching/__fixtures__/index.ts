import type { Invitation, SearchWorker } from '../schemas';

export const worker = (over: Partial<SearchWorker> = {}): SearchWorker => ({
  worker_id: 'w1',
  first_name: 'Michał',
  experience_months: 24,
  status: 'now',
  available_from: null,
  weekdays: [],
  rate_min: 30,
  bio: null,
  confirmed_at: '2026-12-08T10:00:00+01:00',
  city: 'Kraków',
  ...over,
});

export const invitation = (over: Partial<Invitation> = {}): Invitation => ({
  match_id: 'm1',
  worker_id: 'w1',
  first_name: 'Michał',
  initiated_by: 'company',
  status: 'pending',
  expires_at: '2030-03-05T10:00:00+01:00',
  created_at: '2030-03-04T10:00:00+01:00',
  responded_at: null,
  cancel_reason: null,
  ...over,
});

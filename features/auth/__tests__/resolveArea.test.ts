import type { Session } from '@supabase/supabase-js';

import { resolveArea } from '../resolveArea';

const session = { user: { id: 'u1' } } as Session;

describe('resolveArea', () => {
  it('signed out -> auth', () => {
    expect(resolveArea(null, { isPending: true, isError: false, data: undefined })).toBe('auth');
  });
  it('session with loading profile -> loading', () => {
    expect(resolveArea(session, { isPending: true, isError: false, data: undefined })).toBe('loading');
  });
  it('session with null role -> onboarding', () => {
    expect(resolveArea(session, { isPending: false, isError: false, data: { role: null } })).toBe('onboarding');
  });
  it('session with role employer -> app', () => {
    expect(resolveArea(session, { isPending: false, isError: false, data: { role: 'employer' } })).toBe('app');
  });
  it('session with profile error -> profile-error', () => {
    expect(resolveArea(session, { isPending: false, isError: true, data: undefined })).toBe('profile-error');
  });
  it('session with missing profile row -> profile-error', () => {
    expect(resolveArea(session, { isPending: false, isError: false, data: null })).toBe('profile-error');
  });
  it('keeps the app when a background refetch fails but data exists', () => {
    expect(resolveArea(session, { isPending: false, isError: true, data: { role: 'employer' } })).toBe('app');
  });
});

describe('resolveArea: worker profile (spec 03)', () => {
  const worker = { isPending: false, isError: false, data: { role: 'worker' } };
  const profile = { isPending: false, isError: false, data: {} };

  it('worker without a worker profile -> worker-setup', () => {
    expect(resolveArea(session, worker, { isPending: false, isError: false, data: null })).toBe('worker-setup');
  });
  it('worker with a worker profile -> app', () => {
    expect(resolveArea(session, worker, profile)).toBe('app');
  });
  it('worker while the worker profile loads -> loading', () => {
    expect(resolveArea(session, worker, { isPending: true, isError: false, data: undefined })).toBe('loading');
  });
  it('worker when the worker profile query fails -> profile-error', () => {
    expect(resolveArea(session, worker, { isPending: false, isError: true, data: undefined })).toBe('profile-error');
  });
  it('employer goes to the app and never to the wizard', () => {
    const employer = { isPending: false, isError: false, data: { role: 'employer' } };
    expect(resolveArea(session, employer, { isPending: false, isError: false, data: null })).toBe('app');
    expect(resolveArea(session, employer)).toBe('app');
  });
  it('a user without a role stays in onboarding even if a worker profile exists', () => {
    expect(resolveArea(session, { isPending: false, isError: false, data: { role: null } }, profile)).toBe('onboarding');
  });
});

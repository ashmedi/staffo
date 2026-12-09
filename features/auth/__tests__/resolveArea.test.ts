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
  it.each(['worker', 'employer'])('session with role %s -> app', (role) => {
    expect(resolveArea(session, { isPending: false, isError: false, data: { role } })).toBe('app');
  });
  it('session with profile error -> profile-error', () => {
    expect(resolveArea(session, { isPending: false, isError: true, data: undefined })).toBe('profile-error');
  });
  it('session with missing profile row -> profile-error', () => {
    expect(resolveArea(session, { isPending: false, isError: false, data: null })).toBe('profile-error');
  });
  it('keeps the app when a background refetch fails but data exists', () => {
    expect(resolveArea(session, { isPending: false, isError: true, data: { role: 'worker' } })).toBe('app');
  });
});

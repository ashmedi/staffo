import { signOut } from '../api';

const mockSignOut = jest.fn();
jest.mock('@/lib/supabase', () => ({ supabase: { auth: { signOut: (options: unknown) => mockSignOut(options) } } }));

describe('signOut', () => {
  it('ends the session on this phone only, which also works offline', async () => {
    mockSignOut.mockResolvedValue({ error: null });
    await signOut();
    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
  });
});

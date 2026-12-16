import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';

import { PushController } from '../components/PushController';

const MATCH = '11111111-1111-4111-8111-111111111111';
const REQUEST = '22222222-2222-4222-8222-222222222222';

const mockPush = jest.fn();
const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush, navigate: mockNavigate }) }));
jest.mock('../hooks', () => ({ usePushRegistration: jest.fn() }));
const mockRevoke = jest.fn();
jest.mock('../revoke', () => ({ useRevokeWhenSignedOut: (signedOut: boolean) => mockRevoke(signedOut) }));

type Listener = (event: unknown) => void;
let received: Listener | undefined;
let tapped: Listener | undefined;
let mockLast: unknown = null;
const mockClear = jest.fn();
jest.mock('expo-notifications', () => ({
  addNotificationReceivedListener: (l: Listener) => {
    received = l;
    return { remove: jest.fn() };
  },
  addNotificationResponseReceivedListener: (l: Listener) => {
    tapped = l;
    return { remove: jest.fn() };
  },
  getLastNotificationResponse: () => mockLast,
  clearLastNotificationResponse: () => mockClear(),
}));

const notification = (data: unknown) => ({ request: { content: { data } } });
const response = (data: unknown) => ({ notification: notification(data) });

const clients: QueryClient[] = [];
afterEach(() => clients.splice(0).forEach((c) => c.clear()));

async function renderController(props: { ready: boolean; role: string | null; signedOut?: boolean }) {
  const queryClient = new QueryClient();
  clients.push(queryClient);
  const tree = (p: typeof props) => (
    <QueryClientProvider client={queryClient}>
      <PushController signedIn={!p.signedOut} signedOut={false} {...p} />
    </QueryClientProvider>
  );
  const view = await render(tree(props));
  return { queryClient, rerender: (p: typeof props) => view.rerender(tree(p)) };
}

describe('PushController', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLast = null;
  });

  it('stops pushes to this phone only while signed out', async () => {
    const { rerender } = await renderController({ ready: true, role: 'worker' });
    expect(mockRevoke).toHaveBeenLastCalledWith(false);
    await rerender({ ready: false, role: null, signedOut: true });
    expect(mockRevoke).toHaveBeenLastCalledWith(true);
  });

  it('a push in the foreground refreshes the invitation and request queries', async () => {
    const { queryClient } = await renderController({ ready: true, role: 'worker' });
    queryClient.setQueryData(['invitations'], []);
    queryClient.setQueryData(['invitation', MATCH], {});
    queryClient.setQueryData(['request', REQUEST, 'invitations'], []);
    received?.(notification({ kind: 'invitation_received', match_id: MATCH, request_id: REQUEST }));
    expect(queryClient.getQueryState(['invitations'])?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(['invitation', MATCH])?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(['request', REQUEST, 'invitations'])?.isInvalidated).toBe(true);
  });

  it('a tap while the app runs opens the right screen for the role', async () => {
    await renderController({ ready: true, role: 'worker' });
    tapped?.(response({ kind: 'invitation_received', match_id: MATCH }));
    expect(mockPush).toHaveBeenCalledWith(`/invitations/${MATCH}`);
    expect(mockClear).toHaveBeenCalled();
  });

  it('a reminder tap opens its screen, the availability one the Start tab', async () => {
    await renderController({ ready: true, role: 'worker' });
    tapped?.(response({ kind: 'shift_reminder_2h', match_id: MATCH }));
    expect(mockPush).toHaveBeenCalledWith(`/invitations/${MATCH}`);
    tapped?.(response({ kind: 'availability_stale' }));
    expect(mockNavigate).toHaveBeenCalledWith({ pathname: '/', params: { highlight: 'availability' } });
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it('a reminder that started the closed app opens once the area is ready', async () => {
    mockLast = response({ kind: 'shift_missing_workers', request_id: REQUEST });
    const { rerender } = await renderController({ ready: false, role: 'employer' });
    expect(mockPush).not.toHaveBeenCalled();
    await rerender({ ready: true, role: 'employer' });
    expect(mockPush).toHaveBeenCalledWith(`/requests/${REQUEST}`);
  });

  it('a wrong role or malformed data opens nothing (home stays)', async () => {
    await renderController({ ready: true, role: 'employer' });
    tapped?.(response({ kind: 'invitation_received', match_id: MATCH }));
    tapped?.(response({ kind: 'invitation_accepted', request_id: 'bad' }));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('does not navigate before the area is ready, and keeps the tap for later', async () => {
    await renderController({ ready: false, role: null });
    tapped?.(response({ kind: 'invitation_received', match_id: MATCH }));
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockClear).not.toHaveBeenCalled();
  });

  it('discards a tap made while signed out', async () => {
    await renderController({ ready: false, role: null, signedOut: true });
    mockClear.mockClear();
    tapped?.(response({ kind: 'invitation_received', match_id: MATCH }));
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockClear).toHaveBeenCalledTimes(1);
  });

  it('a tap that started the app while signed out does not open after sign-in', async () => {
    mockLast = response({ kind: 'invitation_received', match_id: MATCH });
    mockClear.mockImplementationOnce(() => (mockLast = null));
    const { rerender } = await renderController({ ready: false, role: null, signedOut: true });
    await rerender({ ready: true, role: 'worker', signedOut: false });
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('a closed-app tap is handled once when ready, then cleared', async () => {
    mockLast = response({ kind: 'invitation_declined', request_id: REQUEST });
    const { rerender } = await renderController({ ready: false, role: 'employer' });
    expect(mockPush).not.toHaveBeenCalled();
    await rerender({ ready: true, role: 'employer' });
    expect(mockPush).toHaveBeenCalledWith(`/requests/${REQUEST}`);
    expect(mockClear).toHaveBeenCalledTimes(1);
  });
});

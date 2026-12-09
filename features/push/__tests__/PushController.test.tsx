import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react-native';

import { PushController } from '../components/PushController';

const MATCH = '11111111-1111-4111-8111-111111111111';
const REQUEST = '22222222-2222-4222-8222-222222222222';

const mockPush = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock('../hooks', () => ({ usePushRegistration: jest.fn() }));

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

async function renderController(props: { ready: boolean; role: string | null }) {
  const queryClient = new QueryClient();
  clients.push(queryClient);
  const tree = (p: typeof props) => (
    <QueryClientProvider client={queryClient}>
      <PushController signedIn {...p} />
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

  it('a wrong role or malformed data opens nothing (home stays)', async () => {
    await renderController({ ready: true, role: 'employer' });
    tapped?.(response({ kind: 'invitation_received', match_id: MATCH }));
    tapped?.(response({ kind: 'invitation_accepted', request_id: 'bad' }));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it('ignores taps while signed out or before the area is ready', async () => {
    await renderController({ ready: false, role: null });
    tapped?.(response({ kind: 'invitation_received', match_id: MATCH }));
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

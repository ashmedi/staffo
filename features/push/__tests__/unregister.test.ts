import { unregisterCurrentToken } from '../unregister';

const mockSupported = jest.fn();
const mockPermission = jest.fn();
const mockToken = jest.fn();
const mockUnregister = jest.fn();
jest.mock('../registration', () => ({
  isPushSupported: () => mockSupported(),
  getPermission: () => mockPermission(),
  getPushToken: () => mockToken(),
}));
jest.mock('../api', () => ({ unregisterPushToken: (...a: unknown[]) => mockUnregister(...a) }));

describe('unregisterCurrentToken', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSupported.mockReturnValue(true);
    mockPermission.mockResolvedValue({ status: 'granted', canAskAgain: true });
    mockToken.mockResolvedValue('ExponentPushToken[abc]');
    mockUnregister.mockResolvedValue(undefined);
  });

  it('removes the token of this device', async () => {
    await unregisterCurrentToken();
    expect(mockUnregister).toHaveBeenCalledWith('ExponentPushToken[abc]');
  });

  it('does nothing when push is unsupported or permission is not granted', async () => {
    mockSupported.mockReturnValue(false);
    await unregisterCurrentToken();
    mockSupported.mockReturnValue(true);
    mockPermission.mockResolvedValue({ status: 'denied', canAskAgain: false });
    await unregisterCurrentToken();
    expect(mockUnregister).not.toHaveBeenCalled();
  });

  it('never throws when the call fails', async () => {
    mockUnregister.mockRejectedValue(new Error('boom'));
    await expect(unregisterCurrentToken()).resolves.toBeUndefined();
  });

  it('gives up after the timeout', async () => {
    jest.useFakeTimers();
    try {
      mockUnregister.mockReturnValue(new Promise(() => undefined));
      const done = jest.fn();
      void unregisterCurrentToken(3000).then(done);
      await jest.advanceTimersByTimeAsync(2999);
      expect(done).not.toHaveBeenCalled();
      await jest.advanceTimersByTimeAsync(2);
      expect(done).toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});

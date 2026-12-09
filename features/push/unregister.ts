import { unregisterPushToken } from './api';
import { getPermission, getPushToken, isPushSupported } from './registration';

const DEFAULT_TIMEOUT_MS = 3000;

/**
 * Best effort before signing out: the token must stop receiving this user's pushes.
 * Never throws and gives up after `timeoutMs`, so sign-out is never blocked.
 */
export async function unregisterCurrentToken(timeoutMs = DEFAULT_TIMEOUT_MS): Promise<void> {
  if (!isPushSupported()) return;

  const work = (async () => {
    if ((await getPermission()).status !== 'granted') return;
    await unregisterPushToken(await getPushToken());
  })().catch(() => undefined);

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, timeoutMs);
  });
  await Promise.race([work, timeout]);
  clearTimeout(timer);
}

export type PhotoStep = 'pick' | 'prepare' | 'upload' | 'save' | 'delete' | 'list' | 'sign';

/** Anything with a slash (paths, URLs) and user ids must not reach the log. */
const redact = (text: string) =>
  text.replace(/\S*\/\S*/g, '<path>').replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, '<id>');

/** Development only: which step of the photo flow failed, and why. */
export function logPhotoFailure(step: PhotoStep, error: unknown) {
  if (!__DEV__) return;
  const e = (typeof error === 'object' && error !== null ? error : { message: error }) as Record<string, unknown>;
  console.warn(`[avatars] "${step}" failed`, {
    name: e.name,
    code: e.code,
    status: e.statusCode ?? e.status,
    message: typeof e.message === 'string' ? redact(e.message) : undefined,
  });
}

/** Wraps one step, so a failure says where it happened. The error is passed on unchanged. */
export async function step<T>(name: PhotoStep, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    logPhotoFailure(name, error);
    throw error;
  }
}

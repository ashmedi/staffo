import { isNetworkError, isSessionError } from '@/features/auth/errors';

import { PhotoTooLargeError } from './processing';

export type PhotoErrorKey =
  | 'photo.errors.tooLarge'
  | 'photo.errors.camera'
  | 'photo.errors.upload'
  | 'photo.errors.noProfile'
  | 'common.errors.network'
  | 'common.errors.unknown';

export type PhotoErrorInfo = {
  key: PhotoErrorKey;
  signOut?: boolean;
  /** There is no worker profile yet: refetch it, so the route guard opens the wizard. */
  noProfile?: boolean;
  /** Offer "Open settings". */
  openSettings?: boolean;
  /** Trying the same thing again can work. */
  retry?: boolean;
};

export class CameraDeniedError extends Error {
  constructor() {
    super('camera_denied');
    this.name = 'CameraDeniedError';
  }
}

type ErrorLike = { name?: unknown; code?: unknown; status?: unknown; statusCode?: unknown; message?: unknown };

/** Spec 09, section 6. */
export function mapPhotoError(error: unknown): PhotoErrorInfo {
  if (error instanceof CameraDeniedError) return { key: 'photo.errors.camera', openSettings: true };
  if (error instanceof PhotoTooLargeError) return { key: 'photo.errors.tooLarge' };

  const e: ErrorLike = typeof error === 'object' && error !== null ? (error as ErrorLike) : {};
  const message = typeof e.message === 'string' ? e.message : '';

  switch (message) {
    case 'invalid_path':
    case 'file_not_found':
      return { key: 'photo.errors.upload', retry: true };
    case 'profile_not_found':
      return { key: 'photo.errors.noProfile', noProfile: true };
    case 'too_many':
      return { key: 'common.errors.unknown' };
  }
  // Storage reports the status of the response body in `statusCode` (a string).
  const statusCode = String(e.statusCode ?? '');
  if (isSessionError(error) || statusCode === '401') return { key: 'common.errors.unknown', signOut: true };
  if (typeof e.name === 'string' && e.name.startsWith('Storage')) {
    if (statusCode === '413' || statusCode === '415' || /maximum allowed size|mime type/i.test(message)) {
      return { key: 'photo.errors.tooLarge' };
    }
    if (statusCode === '403' || /row-level security|unauthorized/i.test(message)) {
      return { key: 'photo.errors.upload', retry: true };
    }
  }
  if (isNetworkError(e)) return { key: 'common.errors.network', retry: true };
  return { key: 'common.errors.unknown', retry: true };
}

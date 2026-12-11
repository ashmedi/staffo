import { CameraDeniedError, mapPhotoError } from '../errors';
import { PhotoTooLargeError } from '../processing';

const storage = (statusCode: string, message = 'x') => ({ name: 'StorageApiError', status: 400, statusCode, message });

describe('mapPhotoError (spec 09, section 6)', () => {
  it.each(['invalid_path', 'file_not_found'])('%s: upload message with retry', (message) => {
    expect(mapPhotoError({ message })).toEqual({ key: 'photo.errors.upload', retry: true });
  });

  it('profile_not_found: sends the worker to the wizard', () => {
    expect(mapPhotoError({ message: 'profile_not_found' })).toEqual({
      key: 'photo.errors.noProfile',
      noProfile: true,
    });
  });

  it('too_many: unknown error', () => {
    expect(mapPhotoError({ message: 'too_many' }).key).toBe('common.errors.unknown');
  });

  it.each([
    storage('413', 'The object exceeded the maximum allowed size'),
    storage('415', 'mime type image/png is not supported'),
    new PhotoTooLargeError(),
  ])('file too large or wrong type', (error) => {
    expect(mapPhotoError(error).key).toBe('photo.errors.tooLarge');
  });

  it('Storage: not authorised', () => {
    expect(mapPhotoError(storage('403', 'new row violates row-level security policy')).key).toBe('photo.errors.upload');
  });

  it('camera permission denied: offers the settings', () => {
    expect(mapPhotoError(new CameraDeniedError())).toEqual({ key: 'photo.errors.camera', openSettings: true });
  });

  it.each([{ message: 'not_authenticated' }, { status: 401 }, storage('401')])('signs out', (error) => {
    expect(mapPhotoError(error).signOut).toBe(true);
  });

  it.each([{ message: 'Network request failed' }, { name: 'StorageUnknownError', message: 'Network request failed' }])(
    'network failure',
    (error) => {
      expect(mapPhotoError(error).key).toBe('common.errors.network');
    },
  );

  it('anything else: unknown', () => {
    expect(mapPhotoError(new Error('boom')).key).toBe('common.errors.unknown');
  });
});

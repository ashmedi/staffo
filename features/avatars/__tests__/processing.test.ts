import { ImageManipulator } from 'expo-image-manipulator';

import { MAX_AVATAR_BYTES, PhotoTooLargeError, prepareAvatar, sizeDecision } from '../processing';

jest.mock('expo-image-manipulator', () => ({
  ImageManipulator: { manipulate: jest.fn() },
  SaveFormat: { JPEG: 'jpeg' },
}));

const manipulate = ImageManipulator.manipulate as jest.Mock;
const saveAsync = jest.fn();
const crop = jest.fn();
const resize = jest.fn();

/** Base64 of a file of `size` bytes that starts like a JPEG. */
const jpeg = (size: number) => btoa(String.fromCharCode(0xff, 0xd8) + 'a'.repeat(size - 2));

/** The picked picture has these dimensions; each save pass produces a file of the next size. */
function setup(width: number, height: number, ...sizes: number[]) {
  const image = { width, height, saveAsync };
  manipulate.mockReturnValue({ crop, resize, renderAsync: async () => image });
  saveAsync.mockImplementation(async () => ({ uri: 'file:///out.jpg', base64: jpeg(sizes.shift() ?? 2) }));
}

describe('sizeDecision', () => {
  it('accepts a file up to 1 MB', () => {
    expect(sizeDecision(MAX_AVATAR_BYTES, 1)).toBe('ok');
    expect(sizeDecision(MAX_AVATAR_BYTES, 2)).toBe('ok');
  });

  it('asks for a second pass, then gives up', () => {
    expect(sizeDecision(MAX_AVATAR_BYTES + 1, 1)).toBe('recompress');
    expect(sizeDecision(MAX_AVATAR_BYTES + 1, 2)).toBe('tooLarge');
  });
});

describe('prepareAvatar', () => {
  beforeEach(() => jest.clearAllMocks());

  it('returns the bytes of the saved JPEG', async () => {
    setup(300, 300, 4);
    const { data } = await prepareAvatar('file:///in.jpg');
    expect(Array.from(new Uint8Array(data))).toEqual([0xff, 0xd8, 97, 97]);
  });

  it.each([undefined, '', btoa('File not found')])('refuses data that is not a JPEG (%s)', async (base64) => {
    setup(300, 300);
    saveAsync.mockResolvedValue({ uri: 'file:///out.jpg', base64 });
    await expect(prepareAvatar('file:///in.jpg')).rejects.toThrow('photo_unreadable');
  });

  it('resizes a large square to 512 px and saves a JPEG at quality 0.8', async () => {
    setup(2000, 2000, 50_000);
    await expect(prepareAvatar('file:///in.jpg')).resolves.toMatchObject({ uri: 'file:///out.jpg', size: 50_000 });
    expect(resize).toHaveBeenCalledWith({ width: 512, height: 512 });
    expect(crop).not.toHaveBeenCalled();
    expect(saveAsync).toHaveBeenCalledTimes(1);
    expect(saveAsync).toHaveBeenCalledWith({ compress: 0.8, format: 'jpeg', base64: true });
  });

  it('crops the centre of a picture that is not square', async () => {
    setup(1200, 800, 50_000);
    await prepareAvatar('file:///in.jpg');
    expect(crop).toHaveBeenCalledWith({ originX: 200, originY: 0, width: 800, height: 800 });
  });

  it('does not scale a small picture up', async () => {
    setup(300, 300, 10_000);
    await prepareAvatar('file:///in.jpg');
    expect(resize).not.toHaveBeenCalled();
  });

  it('compresses once more at quality 0.6 when over 1 MB', async () => {
    setup(2000, 2000, MAX_AVATAR_BYTES + 1, 900_000);
    await expect(prepareAvatar('file:///in.jpg')).resolves.toMatchObject({ size: 900_000 });
    expect(saveAsync).toHaveBeenLastCalledWith({ compress: 0.6, format: 'jpeg', base64: true });
  });

  it('fails when it is still too large', async () => {
    setup(2000, 2000, MAX_AVATAR_BYTES + 2, MAX_AVATAR_BYTES + 1);
    await expect(prepareAvatar('file:///in.jpg')).rejects.toBeInstanceOf(PhotoTooLargeError);
  });
});

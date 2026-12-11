import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/** The limit of the `avatars` bucket. */
export const MAX_AVATAR_BYTES = 1024 * 1024;
export const AVATAR_SIDE = 512;
const QUALITY = [0.8, 0.6] as const;

export type SizeDecision = 'ok' | 'recompress' | 'tooLarge';

/** What to do with a result of `bytes` after compression pass number `pass`. */
export function sizeDecision(bytes: number, pass: 1 | 2): SizeDecision {
  if (bytes <= MAX_AVATAR_BYTES) return 'ok';
  return pass === 1 ? 'recompress' : 'tooLarge';
}

export class PhotoTooLargeError extends Error {
  constructor() {
    super('photo_too_large');
    this.name = 'PhotoTooLargeError';
  }
}

export type PreparedAvatar = { uri: string; data: ArrayBuffer; size: number };

/** Decodes the picture and refuses anything that is not a JPEG, so a broken file is never uploaded. */
function jpegFromBase64(base64: string | undefined): ArrayBuffer {
  const binary = atob(base64 ?? '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error('photo_unreadable');
  return bytes.buffer;
}

/** A square JPEG of at most 512 px and 1 MB, ready to upload. */
export async function prepareAvatar(uri: string): Promise<PreparedAvatar> {
  const source = await ImageManipulator.manipulate(uri).renderAsync();
  const side = Math.min(source.width, source.height);

  const context = ImageManipulator.manipulate(uri);
  // The picker crops to a square, but not every device respects it.
  if (source.width !== source.height) {
    context.crop({
      originX: Math.floor((source.width - side) / 2),
      originY: Math.floor((source.height - side) / 2),
      width: side,
      height: side,
    });
  }
  // Never scale a small photo up.
  if (side > AVATAR_SIDE) context.resize({ width: AVATAR_SIDE, height: AVATAR_SIDE });
  const image = await context.renderAsync();

  const save = async (compress: number) => {
    // The bytes come from the manipulator itself: `fetch` cannot read the saved file on every phone
    // (it answered 404 "File not found", which was then uploaded as the photo).
    const saved = await image.saveAsync({ compress, format: SaveFormat.JPEG, base64: true });
    const data = jpegFromBase64(saved.base64);
    return { uri: saved.uri, data, size: data.byteLength };
  };

  let result = await save(QUALITY[0]);
  if (sizeDecision(result.size, 1) === 'recompress') result = await save(QUALITY[1]);
  if (sizeDecision(result.size, 2) === 'tooLarge') throw new PhotoTooLargeError();
  return result;
}

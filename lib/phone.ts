import { parsePhoneNumberFromString } from 'libphonenumber-js';

/** The phone field starts with this prefix. */
export const PHONE_PREFIX = '+48';

/** E.164 number, or null when the input is not a valid international number. */
export function normalizePhone(input: string): string | null {
  const parsed = parsePhoneNumberFromString(input.trim());
  return parsed?.isValid() ? parsed.number : null;
}

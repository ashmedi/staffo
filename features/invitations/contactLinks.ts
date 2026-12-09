import { normalizePhone } from '@/lib/phone';

/**
 * Only a valid E.164 number is accepted, exactly as the backend stores it ("+48500100200"):
 * numbers with spaces, without "+" or malformed are refused (null), so no wrong link is ever opened.
 */
function e164(phone: string): string | null {
  return normalizePhone(phone) === phone ? phone : null;
}

/** `tel:+48500100200` */
export function telUrl(phone: string): string | null {
  const number = e164(phone);
  return number === null ? null : `tel:${number}`;
}

/** `sms:+48500100200` (no message text) */
export function smsUrl(phone: string): string | null {
  const number = e164(phone);
  return number === null ? null : `sms:${number}`;
}

/** `https://wa.me/48500100200`: opens WhatsApp if installed, otherwise a page that offers to install it. */
export function whatsappUrl(phone: string): string | null {
  const number = e164(phone);
  return number === null ? null : `https://wa.me/${number.slice(1)}`;
}

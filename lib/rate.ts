/**
 * Hourly rate typed by the user. '' means "not specified" (null). Comma or dot, 0-9999,
 * at most two decimals. Returns undefined when the text is not a valid rate.
 */
export function parseRate(input: string): number | null | undefined {
  const text = input.trim().replace(',', '.');
  if (text === '') return null;
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(text)) return undefined;
  const value = Number(text);
  return value >= 0 && value <= 9999 ? value : undefined;
}

import { normalizePhone } from '../phone';

describe('normalizePhone', () => {
  it('normalises a valid Polish number to E.164', () => {
    expect(normalizePhone('+48 500 100 200')).toBe('+48500100200');
    expect(normalizePhone(' +48500100200 ')).toBe('+48500100200');
  });
  it('accepts a valid foreign number', () => {
    expect(normalizePhone('+1 415 555 0100')).toBe('+14155550100');
  });
  it('rejects numbers without a prefix, too short numbers and junk', () => {
    expect(normalizePhone('500100200')).toBeNull();
    expect(normalizePhone('+48')).toBeNull();
    expect(normalizePhone('+48 123')).toBeNull();
    expect(normalizePhone('abc')).toBeNull();
    expect(normalizePhone('')).toBeNull();
  });
});

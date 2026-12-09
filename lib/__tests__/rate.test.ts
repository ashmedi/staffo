import { parseRate } from '../rate';

describe('parseRate', () => {
  it('treats empty as not specified', () => {
    expect(parseRate('')).toBeNull();
    expect(parseRate('  ')).toBeNull();
  });
  it('accepts comma or dot, up to two decimals, 0-9999', () => {
    expect(parseRate('35')).toBe(35);
    expect(parseRate('35,5')).toBe(35.5);
    expect(parseRate('35.25')).toBe(35.25);
    expect(parseRate('0')).toBe(0);
    expect(parseRate('9999')).toBe(9999);
  });
  it('rejects invalid values', () => {
    for (const bad of ['10000', '-1', '1.234', 'abc', '1,2,3', '12 zł']) expect(parseRate(bad)).toBeUndefined();
  });
});

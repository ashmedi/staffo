import { resolveLanguage } from '..';
import en from '../locales/en.json';
import pl from '../locales/pl.json';

function keys(obj: object, prefix = ''): string[] {
  return Object.entries(obj).flatMap(([k, v]) =>
    typeof v === 'object' && v !== null ? keys(v, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe('i18n', () => {
  it('follows Polish and English device languages and falls back to Polish', () => {
    expect(resolveLanguage('pl')).toBe('pl');
    expect(resolveLanguage('en')).toBe('en');
    expect(resolveLanguage('de')).toBe('pl');
    expect(resolveLanguage(undefined)).toBe('pl');
    expect(resolveLanguage(null)).toBe('pl');
  });

  it('has the same keys in Polish and English', () => {
    expect(keys(en).sort()).toEqual(keys(pl).sort());
  });
});

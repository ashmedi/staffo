import { smsUrl, telUrl, whatsappUrl } from '../contactLinks';

describe('contactLinks', () => {
  it('builds the exact URLs for a Polish number', () => {
    expect(telUrl('+48500100200')).toBe('tel:+48500100200');
    expect(smsUrl('+48500100200')).toBe('sms:+48500100200');
    expect(whatsappUrl('+48500100200')).toBe('https://wa.me/48500100200');
  });

  it('works for numbers from other countries', () => {
    expect(telUrl('+14155550100')).toBe('tel:+14155550100');
    expect(whatsappUrl('+14155550100')).toBe('https://wa.me/14155550100');
    expect(smsUrl('+447911123456')).toBe('sms:+447911123456');
  });

  it('puts no "+" and no spaces in the WhatsApp link', () => {
    expect(whatsappUrl('+48500100200')).not.toMatch(/[+\s]/);
  });

  it.each([
    ['spaces', '+48 500 100 200'],
    ['no plus', '48500100200'],
    ['national format', '500100200'],
    ['too short', '+48123'],
    ['letters', '+48abc'],
    ['empty', ''],
    ['surrounding space', ' +48500100200'],
  ])('refuses a number with %s', (_name, phone) => {
    expect(telUrl(phone)).toBeNull();
    expect(smsUrl(phone)).toBeNull();
    expect(whatsappUrl(phone)).toBeNull();
  });
});

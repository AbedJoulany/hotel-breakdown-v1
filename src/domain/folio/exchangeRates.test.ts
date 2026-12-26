import { describe, expect, it } from 'vitest';
import { convertUsdToIls, parseUsdToIlsRate } from './exchangeRates';

describe('USD to ILS exchange rates', () => {
  it('accepts a positive decimal rate', () => {
    expect(parseUsdToIlsRate('3.65')).toBe(3.65);
  });

  it('rejects empty, zero, negative, and non-numeric rates', () => {
    expect(parseUsdToIlsRate('')).toBeNull();
    expect(parseUsdToIlsRate('0')).toBeNull();
    expect(parseUsdToIlsRate('-1')).toBeNull();
    expect(parseUsdToIlsRate('not-a-rate')).toBeNull();
  });

  it('rounds each converted nightly amount to two ILS decimals', () => {
    expect(convertUsdToIls('100.00', '3.65')).toBe('365.00');
    expect(convertUsdToIls('12.345', '3.333')).toBe('41.15');
  });

  it('returns null when the amount or rate is invalid', () => {
    expect(convertUsdToIls('100', '')).toBeNull();
    expect(convertUsdToIls('invalid', '3.65')).toBeNull();
  });
});

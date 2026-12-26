import type { IsoDate } from '../shared/types';

export type UsdToIlsRates = Partial<Record<IsoDate, string>>;

export function parseUsdToIlsRate(value: string | null | undefined): number | null {
  const normalized = value?.trim() ?? '';
  if (!/^\d+(?:\.\d+)?$/u.test(normalized)) return null;
  const rate = Number(normalized);
  return Number.isFinite(rate) && rate > 0 ? rate : null;
}

export function convertUsdToIls(usdAmount: string, exchangeRate: string): string | null {
  const amount = parseDecimal(usdAmount);
  const rate = parseDecimal(exchangeRate);
  if (amount === null || rate === null || rate <= 0) return null;
  return (Math.round(amount * rate * 100) / 100).toFixed(2);
}

function parseDecimal(value: string): number | null {
  const normalized = value.trim().replace(/,/g, '');
  if (!/^\d+(?:\.\d+)?$/u.test(normalized)) return null;
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : null;
}

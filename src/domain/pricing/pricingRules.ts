import type { Id, IsoDate } from '../shared/types';

export type SupportedCurrency = 'ILS' | 'USD';

export interface PricingRule {
  id: Id;
  reportDate: IsoDate;
  roomType: string;
  roomNumber?: string | null;
  adults: number;
  children: number;
  rate: string;
  currency: SupportedCurrency;
}

export interface PricingMatchContext {
  reportDate: IsoDate;
  roomType: string;
  roomNumber?: string | null;
  adults: number | null;
  children: number | null;
  reportedRate?: string | null;
}

export interface PricingConflict {
  kind: 'pricing-conflict';
  rules: PricingRule[];
  context: PricingMatchContext;
}

export interface MissingPrice {
  kind: 'missing-price';
  context: PricingMatchContext;
}

export type PricingMatchResult =
  | { kind: 'matched'; rule: PricingRule }
  | PricingConflict
  | MissingPrice;

export function matchPricingRule(
  context: PricingMatchContext,
  rules: PricingRule[],
): PricingMatchResult {
  const baseMatches = rules.filter((rule) => context.adults !== null
    && context.children !== null
    && rule.reportDate === context.reportDate
    && rule.roomType === context.roomType
    && (!rule.roomNumber || rule.roomNumber === context.roomNumber)
    && rule.adults === context.adults
    && rule.children === context.children);

  const matches = baseMatches;
  if (matches.length === 0) return { kind: 'missing-price', context };

  if (context.reportedRate?.trim()) {
    const rateMatches = matches.filter((rule) => ratesMatch(rule.rate, context.reportedRate ?? ''));
    if (rateMatches.length === 1) return { kind: 'matched', rule: rateMatches[0] };
    return { kind: 'pricing-conflict', rules: matches, context };
  }
  if (matches.length === 1) {
    return { kind: 'matched', rule: matches[0] };
  }
  if (matches.length > 1) {
    return { kind: 'pricing-conflict', rules: matches, context };
  }
  return { kind: 'missing-price', context };
}

function ratesMatch(left: string, right: string): boolean {
  return normalizeRate(left) !== null && normalizeRate(left) === normalizeRate(right);
}

function normalizeRate(value: string): string | null {
  const match = /^(\d+)(?:\.(\d+))?$/u.exec(value.trim().replace(/,/g, ''));
  if (!match) return null;
  const whole = match[1].replace(/^0+(?=\d)/u, '');
  const fraction = (match[2] ?? '').replace(/0+$/u, '');
  return fraction ? `${whole}.${fraction}` : whole;
}

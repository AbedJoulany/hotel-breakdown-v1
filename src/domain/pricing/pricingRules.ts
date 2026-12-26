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

  const specificMatches = baseMatches.filter((rule) => Boolean(rule.roomNumber));
  const matches = specificMatches.length > 0 ? specificMatches : baseMatches;

  if (matches.length === 1) {
    return { kind: 'matched', rule: matches[0] };
  }
  if (matches.length > 1) {
    return { kind: 'pricing-conflict', rules: matches, context };
  }
  return { kind: 'missing-price', context };
}

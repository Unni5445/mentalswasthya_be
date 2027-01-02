// Prices shown in the app, per currency. Edit the numbers here to change what customers see; the Subscription
// page and the Gift Cards page both read this table (GET /api/pricing), so they always agree.
// NOTE: the non-USD amounts are placeholders - set the real prices before launch.

export const DEFAULT_CURRENCY = 'USD';

export const CURRENCIES = [
  { code: 'USD', symbol: '$', label: 'US Dollar' },
  { code: 'INR', symbol: '₹', label: 'Indian Rupee' },
  { code: 'EUR', symbol: '€', label: 'Euro' },
  { code: 'GBP', symbol: '£', label: 'British Pound' },
  { code: 'AUD', symbol: 'A$', label: 'Australian Dollar' },
];

type GiftTier = { '3M': number; '6M': number; '1Y': number };
export type CurrencyPrices = {
  // Premium plan, shown per month: paid monthly, or billed yearly (10% less than monthly)
  plan: { monthly: number; yearly: number };
  gift: { regular: GiftTier; premium: GiftTier };
};

export const PRICES: Record<string, CurrencyPrices> = {
  USD: { plan: { monthly: 9.99, yearly: 8.99 }, gift: { regular: { '3M': 19, '6M': 35, '1Y': 60 }, premium: { '3M': 24, '6M': 45, '1Y': 80 } } },
  INR: { plan: { monthly: 499, yearly: 449 }, gift: { regular: { '3M': 1499, '6M': 2799, '1Y': 4799 }, premium: { '3M': 1899, '6M': 3599, '1Y': 6399 } } },
  EUR: { plan: { monthly: 8.99, yearly: 8.09 }, gift: { regular: { '3M': 17, '6M': 32, '1Y': 55 }, premium: { '3M': 22, '6M': 41, '1Y': 73 } } },
  GBP: { plan: { monthly: 7.99, yearly: 7.19 }, gift: { regular: { '3M': 15, '6M': 28, '1Y': 48 }, premium: { '3M': 19, '6M': 36, '1Y': 64 } } },
  AUD: { plan: { monthly: 14.99, yearly: 13.49 }, gift: { regular: { '3M': 29, '6M': 53, '1Y': 92 }, premium: { '3M': 36, '6M': 68, '1Y': 120 } } },
};

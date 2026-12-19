import { Router } from 'express';
import { CURRENCIES, PRICES, DEFAULT_CURRENCY } from '../config/pricing';

const router = Router();

// Public: currencies and the price table used by the Subscription and Gift Cards pages
router.get('/', (_req, res) => {
  res.status(200).json({ success: true, data: { defaultCurrency: DEFAULT_CURRENCY, currencies: CURRENCIES, prices: PRICES } });
});

export default router;

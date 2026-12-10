import { Router } from 'express';
import ReviewController from '../controllers/review.controller';

const router = Router();

/**
 * @swagger
 * /api/reviews:
 *   get:
 *     summary: Published member stories & reviews for the landing page
 *     tags: [Reviews]
 */
router.get('/', ReviewController.getPublicReviews);

export default router;

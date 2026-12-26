import { Router } from 'express';
import ArticleController from '../controllers/article.controller';

const router = Router();

/**
 * @swagger
 * /api/articles:
 *   get:
 *     summary: Published curated articles for the landing page
 *     tags: [Articles]
 */
router.get('/', ArticleController.getPublicArticles);

export default router;

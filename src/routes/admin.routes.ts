import { Router } from 'express';
import AdminController from '../controllers/admin.controller';
import ReviewController from '../controllers/review.controller';
import ArticleController from '../controllers/article.controller';
import SupportController from '../controllers/support.controller';
import { protect } from '../middlewares/protect.middleware';
import { authorize } from '../middlewares/rbac.middleware';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Admin
 *   description: SaaS Super Admin operations
 */

// All routes here are restricted to the SaaS Super Admin
router.use(protect);
router.use(authorize('super_admin'));

/**
 * @swagger
 * /api/saas/organizations:
 *   get:
 *     summary: Get all organizations
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of organizations
 */
router.get('/organizations', AdminController.getAllOrgs);

/**
 * @swagger
 * /api/saas/organizations/{orgId}/status:
 *   patch:
 *     summary: Toggle organization status (active/inactive)
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orgId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               isActive: { type: boolean }
 *     responses:
 *       200:
 *         description: Status updated
 */
router.patch('/organizations/:orgId/status', AdminController.toggleOrgStatus);

/**
 * @swagger
 * /api/saas/organizations/{orgId}/subscription:
 *   patch:
 *     summary: Update organization subscription details
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: orgId
 *         required: true
 *         schema:
 *           type: string
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               seats: { type: number }
 *               plan: { type: string }
 *               status: { type: string }
 *     responses:
 *       200:
 *         description: Subscription updated
 */
router.patch('/organizations/:orgId/subscription', AdminController.updateOrgSubscription);

/**
 * @swagger
 * /api/saas/stats:
 *   get:
 *     summary: Get global platform statistics
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Global stats
 */
router.get('/stats', AdminController.getGlobalStats);
router.get('/stats/signups', AdminController.getSignupTrend);

/**
 * @swagger
 * /api/saas/audit-logs:
 *   get:
 *     summary: Get global audit logs
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of audit logs
 */
router.get('/audit-logs', AdminController.getGlobalAuditLogs);

/**
 * @swagger
 * /api/saas/users:
 *   get:
 *     summary: Get all users with filters and subscription summary
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: role
 *         schema: { type: string }
 *       - in: query
 *         name: isActive
 *         schema: { type: string }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: List of users
 */
router.get('/users', AdminController.getAllUsers);

/**
 * @swagger
 * /api/saas/users/{userId}:
 *   get:
 *     summary: Get detailed user profile, subscription, and wellness insights
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: User details
 */
router.get('/users/:userId', AdminController.getUserDetails);

/**
 * @swagger
 * /api/saas/users/{userId}/status:
 *   patch:
 *     summary: Toggle user active status
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               isActive: { type: boolean }
 *     responses:
 *       200:
 *         description: Status updated
 */
router.patch('/users/:userId/status', AdminController.toggleUserStatus);
router.delete('/users/:userId', AdminController.deleteUser);

/**
 * @swagger
 * /api/saas/plans:
 *   get:
 *     summary: Get all subscription plans
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: List of plans
 */
router.get('/plans', AdminController.getAllPlans);

/**
 * @swagger
 * /api/saas/plans:
 *   post:
 *     summary: Create a new subscription plan
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Plan'
 *     responses:
 *       201:
 *         description: Plan created
 */
router.post('/plans', AdminController.createPlan);

/**
 * @swagger
 * /api/saas/plans/{planId}:
 *   patch:
 *     summary: Update a subscription plan
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: planId
 *         required: true
 *         schema: { type: string }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/Plan'
 *     responses:
 *       200:
 *         description: Plan updated
 */
router.patch('/plans/:planId', AdminController.updatePlan);

/**
 * @swagger
 * /api/saas/plans/{planId}:
 *   delete:
 *     summary: Delete a subscription plan
 *     tags: [Admin]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: planId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200:
 *         description: Plan deleted
 */
router.delete('/plans/:planId', AdminController.deletePlan);

// ─── Member stories & reviews (landing page content) ───
router.get('/reviews', ReviewController.getAllReviews);
router.post('/reviews', ReviewController.createReview);
router.patch('/reviews/:reviewId', ReviewController.updateReview);
router.delete('/reviews/:reviewId', ReviewController.deleteReview);

// ─── Curated articles (landing page content) ───
router.get('/articles', ArticleController.getAllArticles);
router.post('/articles', ArticleController.createArticle);
router.patch('/articles/:articleId', ArticleController.updateArticle);
router.delete('/articles/:articleId', ArticleController.deleteArticle);

// ─── Support inbox (contact form messages) ───
router.get('/support-messages', SupportController.listSupportMessages);
router.patch('/support-messages/:id', SupportController.updateSupportMessage);
router.delete('/support-messages/:id', SupportController.deleteSupportMessage);

// ─── Corporate enquiries from the landing page form ───
router.get('/corporate-enquiries', SupportController.listCorporateEnquiries);
router.patch('/corporate-enquiries/:id', SupportController.updateCorporateEnquiry);
router.delete('/corporate-enquiries/:id', SupportController.deleteCorporateEnquiry);

export default router;

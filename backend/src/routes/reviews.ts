import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { requireAdmin } from '../middleware/auth.js';
import { submitReview, listApproved, listAdmin, updateStatus, deleteReview, moderateForm, moderate } from '../controllers/reviews.js';

export const reviewsRouter = Router();

reviewsRouter.post('/', rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, message: { message: 'Too many reviews, please try again later' } }), submitReview);
reviewsRouter.get('/approved', listApproved);
reviewsRouter.get('/admin', requireAdmin, listAdmin);
const moderateLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 });
reviewsRouter.get('/moderate', moderateLimit, moderateForm);
reviewsRouter.post('/moderate', moderateLimit, moderate);
reviewsRouter.patch('/:id/status', requireAdmin, updateStatus);
reviewsRouter.delete('/:id', requireAdmin, deleteReview);

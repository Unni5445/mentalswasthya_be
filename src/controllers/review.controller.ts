import { Request, Response, NextFunction } from 'express';
import { Review } from '../models';
import asyncHandler from '../utils/asyncHandler';
import ApiResponse from '../utils/ApiResponse';
import ErrorResponse from '../utils/errorResponse';

const pick = (body: any) => {
  const out: any = {};
  for (const k of ['name', 'role', 'rating', 'review', 'isPublished', 'order']) {
    if (body[k] !== undefined) out[k] = body[k];
  }
  return out;
};

class ReviewController {
  // Public: published reviews for the landing page
  static getPublicReviews = asyncHandler(
    async (_req: Request, res: Response, _next: NextFunction) => {
      const reviews = await Review.find({ isPublished: true })
        .sort({ order: 1, createdAt: -1 })
        .select('name role rating review');
      res.status(200).json(new ApiResponse(200, { reviews }));
    }
  );

  // Admin: every review
  static getAllReviews = asyncHandler(
    async (_req: Request, res: Response, _next: NextFunction) => {
      const reviews = await Review.find().sort({ order: 1, createdAt: -1 });
      res.status(200).json(new ApiResponse(200, { reviews }));
    }
  );

  static createReview = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const data = pick(req.body);
      if (!data.review || !String(data.review).trim()) {
        return next(new ErrorResponse('Review text is required', 400));
      }
      const review = await Review.create(data);
      res.status(201).json(new ApiResponse(201, { review }, 'Review created'));
    }
  );

  static updateReview = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const review = await Review.findByIdAndUpdate(req.params.reviewId, pick(req.body), {
        new: true,
        runValidators: true,
      });
      if (!review) return next(new ErrorResponse('Review not found', 404));
      res.status(200).json(new ApiResponse(200, { review }, 'Review updated'));
    }
  );

  static deleteReview = asyncHandler(
    async (req: Request, res: Response, next: NextFunction) => {
      const review = await Review.findByIdAndDelete(req.params.reviewId);
      if (!review) return next(new ErrorResponse('Review not found', 404));
      res.status(200).json(new ApiResponse(200, {}, 'Review deleted'));
    }
  );
}

export default ReviewController;

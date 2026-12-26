import { Request, Response, NextFunction } from 'express';
import { Article } from '../models';
import asyncHandler from '../utils/asyncHandler';
import ApiResponse from '../utils/ApiResponse';
import ErrorResponse from '../utils/errorResponse';

const pick = (body: any = {}) => {
  const out: any = {};
  for (const k of ['title', 'summary', 'url', 'category', 'readTime', 'date', 'isPublished', 'order']) {
    if (body[k] !== undefined) out[k] = body[k];
  }
  return out;
};

class ArticleController {
  // Public: published articles for the landing page
  static getPublicArticles = asyncHandler(async (_req: Request, res: Response) => {
    const articles = await Article.find({ isPublished: true })
      .sort({ order: 1, createdAt: -1 })
      .select('title summary url category readTime date');
    res.status(200).json(new ApiResponse(200, { articles }));
  });

  // Admin: every article
  static getAllArticles = asyncHandler(async (_req: Request, res: Response) => {
    const articles = await Article.find().sort({ order: 1, createdAt: -1 });
    res.status(200).json(new ApiResponse(200, { articles }));
  });

  static createArticle = asyncHandler(async (req: Request, res: Response) => {
    const article = await Article.create(pick(req.body));
    res.status(201).json(new ApiResponse(201, { article }, 'Article added'));
  });

  static updateArticle = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
    const article = await Article.findByIdAndUpdate(req.params.articleId, pick(req.body), { new: true, runValidators: true });
    if (!article) return next(new ErrorResponse('Article not found', 404));
    res.status(200).json(new ApiResponse(200, { article }, 'Article updated'));
  });

  static deleteArticle = asyncHandler(async (req: Request, res: Response, next: NextFunction) => {
    const article = await Article.findByIdAndDelete(req.params.articleId);
    if (!article) return next(new ErrorResponse('Article not found', 404));
    res.status(200).json(new ApiResponse(200, {}, 'Article deleted'));
  });
}

export default ArticleController;

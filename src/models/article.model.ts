import mongoose, { Document, Schema } from 'mongoose';

export interface IArticle extends Document {
  title: string;
  summary: string;
  url: string;
  category: string;
  readTime: string;
  date: string;
  isPublished: boolean;
  order: number;
}

// Curated articles on the landing page, managed from the admin panel
const articleSchema = new Schema<IArticle>(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 200 },
    summary: { type: String, required: [true, 'Short description is required'], trim: true, maxlength: 500 },
    url: {
      type: String,
      required: [true, 'Article link is required'],
      trim: true,
      maxlength: 1000,
      // Opened by visitors, so nothing but web links
      validate: { validator: (v: string) => /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(v), message: 'Article link must start with https://' },
    },
    category: { type: String, trim: true, default: 'Wellness', maxlength: 60 },
    readTime: { type: String, trim: true, default: '', maxlength: 40 },
    date: { type: String, trim: true, default: '', maxlength: 40 }, // as shown, e.g. "May 2026"
    isPublished: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

articleSchema.index({ isPublished: 1, order: 1, createdAt: -1 });

const Article = mongoose.model<IArticle>('Article', articleSchema);
export default Article;

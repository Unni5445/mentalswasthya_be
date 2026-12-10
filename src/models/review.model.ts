import mongoose, { Document, Schema } from 'mongoose';

export interface IReview extends Document {
  name: string;
  role: string;
  rating: number;
  review: string;
  isPublished: boolean;
  order: number;
  createdAt: Date;
  updatedAt: Date;
}

const reviewSchema = new Schema<IReview>(
  {
    name: { type: String, trim: true, default: 'MentalSwasthya Member', maxlength: 120 },
    // Short tag shown under the name on the landing page (e.g. the feature being reviewed)
    role: { type: String, trim: true, default: '', maxlength: 120 },
    rating: { type: Number, min: 1, max: 5, default: 5 },
    review: { type: String, required: [true, 'Review text is required'], trim: true, maxlength: 1200 },
    isPublished: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

reviewSchema.index({ isPublished: 1, order: 1, createdAt: -1 });

const Review = mongoose.model<IReview>('Review', reviewSchema);
export default Review;

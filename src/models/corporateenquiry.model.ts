import mongoose, { Document, Schema } from 'mongoose';

export interface ICorporateEnquiry extends Document {
  name: string;
  company: string;
  phone: string;
  email: string;
  teamSize: string;
  country: string;
  status: 'new' | 'contacted' | 'closed';
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const corporateEnquirySchema = new Schema<ICorporateEnquiry>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    company: { type: String, required: true, trim: true, maxlength: 200 },
    phone: { type: String, required: true, trim: true, maxlength: 40 },
    email: { type: String, required: true, trim: true, lowercase: true },
    teamSize: { type: String, required: true, trim: true, maxlength: 60 },
    country: { type: String, required: true, trim: true, maxlength: 80 },
    status: { type: String, enum: ['new', 'contacted', 'closed'], default: 'new' },
    notes: { type: String, trim: true, maxlength: 2000, default: '' },
  },
  { timestamps: true }
);

export const CorporateEnquiry = mongoose.model<ICorporateEnquiry>('CorporateEnquiry', corporateEnquirySchema);
export default CorporateEnquiry;

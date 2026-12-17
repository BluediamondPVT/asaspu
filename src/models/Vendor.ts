import mongoose, { Schema, Document, models } from "mongoose";

export interface IVendor extends Document {
  name: string;
  firmName: string;
  phone: string;
  category: string;
  gstNumber: string;
  address: string;
  totalBilled: number;
  totalPaid: number;
  pendingBalance: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const VendorSchema = new Schema<IVendor>(
  {
    name: { type: String, required: true, trim: true },
    firmName: { type: String, default: "", trim: true },
    phone: { type: String, required: true, trim: true },
    category: {
      type: String,
      default: "General Material",
      trim: true,
      index: true,
    },
    gstNumber: { type: String, default: "", trim: true },
    address: { type: String, default: "", trim: true },
    totalBilled: { type: Number, default: 0, min: 0 },
    totalPaid: { type: Number, default: 0, min: 0 },
    pendingBalance: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true }
);

VendorSchema.index({ name: 1, phone: 1 });

const Vendor = models.Vendor || mongoose.model<IVendor>("Vendor", VendorSchema);

export default Vendor;

import mongoose, { Schema, Document, models } from "mongoose";

export interface IVendorBillItem {
  materialName: string;
  unit: string;
  qty: number;
  rate: number;
  amount: number;
}

export interface IVendorTransaction extends Document {
  type: "BILL" | "PAYMENT";
  vendorId: mongoose.Types.ObjectId;
  siteId?: mongoose.Types.ObjectId;
  billNo: string;
  date: string; // YYYY-MM-DD
  items: IVendorBillItem[];
  totalAmount: number;
  paymentMode?: "Cash" | "UPI" | "NEFT/RTGS" | "Cheque" | "Other";
  referenceNo?: string;
  remarks?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const VendorBillItemSchema = new Schema<IVendorBillItem>(
  {
    materialName: { type: String, required: true, trim: true },
    unit: { type: String, required: true, trim: true },
    qty: { type: Number, required: true, min: 0 },
    rate: { type: Number, required: true, min: 0 },
    amount: { type: Number, required: true, min: 0 },
  },
  { _id: false }
);

const VendorTransactionSchema = new Schema<IVendorTransaction>(
  {
    type: {
      type: String,
      enum: ["BILL", "PAYMENT"],
      required: true,
      index: true,
    },
    vendorId: {
      type: Schema.Types.ObjectId,
      ref: "Vendor",
      required: true,
      index: true,
    },
    siteId: {
      type: Schema.Types.ObjectId,
      ref: "Site",
      index: true,
    },
    billNo: { type: String, default: "", trim: true },
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    items: { type: [VendorBillItemSchema], default: [] },
    totalAmount: { type: Number, required: true, min: 0 },
    paymentMode: {
      type: String,
      enum: ["Cash", "UPI", "NEFT/RTGS", "Cheque", "Other"],
    },
    referenceNo: { type: String, default: "", trim: true },
    remarks: { type: String, default: "", trim: true },
    createdBy: { type: String, required: true },
  },
  { timestamps: true }
);

VendorTransactionSchema.index({ vendorId: 1, date: -1 });
VendorTransactionSchema.index({ siteId: 1, date: -1 });

const VendorTransaction =
  models.VendorTransaction ||
  mongoose.model<IVendorTransaction>("VendorTransaction", VendorTransactionSchema);

export default VendorTransaction;

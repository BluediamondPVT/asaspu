import mongoose, { Schema, Document, models } from "mongoose";

export type InventoryLogType =
  | "INWARD"
  | "ISSUE"
  | "TRANSFER_OUT"
  | "TRANSFER_IN"
  | "OPENING";

export interface IInventoryLog extends Document {
  type: InventoryLogType;
  siteId: mongoose.Types.ObjectId;
  relatedSiteId?: mongoose.Types.ObjectId;
  vendorId?: mongoose.Types.ObjectId;
  transactionId?: mongoose.Types.ObjectId;
  materialName: string;
  unit: string;
  qty: number;
  date: string; // YYYY-MM-DD
  issuedTo?: string;
  remarks?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const InventoryLogSchema = new Schema<IInventoryLog>(
  {
    type: {
      type: String,
      enum: ["INWARD", "ISSUE", "TRANSFER_OUT", "TRANSFER_IN", "OPENING"],
      required: true,
      index: true,
    },
    siteId: {
      type: Schema.Types.ObjectId,
      ref: "Site",
      required: true,
      index: true,
    },
    relatedSiteId: {
      type: Schema.Types.ObjectId,
      ref: "Site",
    },
    vendorId: {
      type: Schema.Types.ObjectId,
      ref: "Vendor",
    },
    transactionId: {
      type: Schema.Types.ObjectId,
      ref: "VendorTransaction",
    },
    materialName: { type: String, required: true, trim: true },
    unit: { type: String, required: true, trim: true },
    qty: { type: Number, required: true, min: 0 },
    date: { type: String, required: true, index: true },
    issuedTo: { type: String, default: "", trim: true },
    remarks: { type: String, default: "", trim: true },
    createdBy: { type: String, required: true },
  },
  { timestamps: true },
);

InventoryLogSchema.index({ siteId: 1, createdAt: -1 });
InventoryLogSchema.index({ type: 1, createdAt: -1 });

const InventoryLog =
  models.InventoryLog ||
  mongoose.model<IInventoryLog>("InventoryLog", InventoryLogSchema);

export default InventoryLog;

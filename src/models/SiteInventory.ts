import mongoose, { Schema, Document, models } from "mongoose";

export interface ISiteInventory extends Document {
  siteId: mongoose.Types.ObjectId;
  materialName: string;
  unit: string;
  currentQty: number;
  minThreshold: number;
  createdAt: Date;
  updatedAt: Date;
}

const SiteInventorySchema = new Schema<ISiteInventory>(
  {
    siteId: {
      type: Schema.Types.ObjectId,
      ref: "Site",
      required: true,
      index: true,
    },
    materialName: { type: String, required: true, trim: true },
    unit: { type: String, required: true, trim: true, default: "Nos" },
    currentQty: { type: Number, required: true, default: 0, min: 0 },
    minThreshold: { type: Number, default: 10, min: 0 },
  },
  { timestamps: true }
);

SiteInventorySchema.index({ siteId: 1, materialName: 1 }, { unique: true });

const SiteInventory =
  models.SiteInventory ||
  mongoose.model<ISiteInventory>("SiteInventory", SiteInventorySchema);

export default SiteInventory;

import mongoose, { Schema, Document, models } from "mongoose";

export interface ISite extends Document {
  name: string;
  location: string;
  status: "Active" | "Completed";
  createdAt: Date;
  updatedAt: Date;
}

const SiteSchema = new Schema<ISite>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    location: { type: String, default: "", trim: true },
    status: {
      type: String,
      enum: ["Active", "Completed"],
      default: "Active",
      index: true,
    },
  },
  { timestamps: true }
);

const Site = models.Site || mongoose.model<ISite>("Site", SiteSchema);

export default Site;

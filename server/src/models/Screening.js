import mongoose from "mongoose";

const screeningSchema = new mongoose.Schema({
  screeningId: { type: String, required: true, unique: true },
  donor: { type: mongoose.Schema.Types.ObjectId, ref: "Donor", required: true, index: true },
  status: {
    type: String,
    enum: ["PENDING", "IN_PROGRESS", "APPROVED", "REJECTED"],
    default: "PENDING",
    required: true
  },
  notes: { type: String, trim: true, maxlength: 1000, default: "" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: function () { return ["APPROVED", "REJECTED"].includes(this.status); },
    default: null
  },
  reviewedAt: {
    type: Date,
    required: function () { return ["APPROVED", "REJECTED"].includes(this.status); },
    default: null
  }
}, { timestamps: true });

screeningSchema.index({ status: 1, createdAt: -1 });

export const Screening = mongoose.model("Screening", screeningSchema);

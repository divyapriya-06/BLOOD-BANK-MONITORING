import mongoose from "mongoose";

const donationSchema = new mongoose.Schema({
  donationId: { type: String, required: true, unique: true },
  donor: { type: mongoose.Schema.Types.ObjectId, ref: "Donor", required: true, index: true },
  screening: { type: mongoose.Schema.Types.ObjectId, ref: "Screening", required: true, unique: true },
  donationDate: { type: Date, required: true },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

donationSchema.index({ donor: 1, donationDate: -1 });

export const Donation = mongoose.model("Donation", donationSchema);

import mongoose from "mongoose";

const donorSchema = new mongoose.Schema({
  donorId: { type: String, required: true, unique: true, trim: true, uppercase: true },
  fullName: { type: String, required: true, trim: true, maxlength: 120 },
  age: { type: Number, required: true, min: 0, max: 120 },
  contactNumber: { type: String, required: true, trim: true, maxlength: 30 },
  bloodGroup: {
    type: String,
    required: true,
    enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
  },
  registrationDate: { type: Date, required: true, default: Date.now },
  status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
}, { timestamps: true });

donorSchema.index({ bloodGroup: 1, status: 1 });
donorSchema.index({ fullName: 1 });

export const Donor = mongoose.model("Donor", donorSchema);

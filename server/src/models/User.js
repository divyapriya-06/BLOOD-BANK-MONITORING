import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  identifier: { type: String, required: true, unique: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ["ADMIN", "BLOOD_BANK_STAFF", "DEPARTMENT_STAFF", "AUDITOR"], required: true },
  department: { type: mongoose.Schema.Types.ObjectId, ref: "Department", default: null },
  active: { type: Boolean, default: true },
  tokenVersion: { type: Number, default: 0 }
}, { timestamps: true });

export const User = mongoose.model("User", userSchema);

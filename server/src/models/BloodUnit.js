import mongoose from "mongoose";

const historySchema = new mongoose.Schema({
  fromStatus: { type: String, enum: ["AVAILABLE", "RESERVED", "ISSUED", "EXPIRED", "DISCARDED"], default: null },
  toStatus: { type: String, enum: ["AVAILABLE", "RESERVED", "ISSUED", "EXPIRED", "DISCARDED"], required: true },
  changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  changedAt: { type: Date, required: true, default: Date.now },
  reason: { type: String, trim: true, maxlength: 500, default: "" }
}, { _id: true });

const bloodUnitSchema = new mongoose.Schema({
  unitId: { type: String, required: true, unique: true, trim: true, uppercase: true },
  donation: { type: mongoose.Schema.Types.ObjectId, ref: "Donation", required: true, index: true },
  donor: { type: mongoose.Schema.Types.ObjectId, ref: "Donor", required: true, index: true },
  bloodGroup: {
    type: String,
    required: true,
    enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"],
    index: true
  },
  component: {
    type: String,
    required: true,
    enum: ["WHOLE_BLOOD", "PACKED_RED_CELLS", "PLATELETS", "FRESH_FROZEN_PLASMA", "CRYOPRECIPITATE"],
    index: true
  },
  collectionDate: { type: Date, required: true },
  expiryDate: { type: Date, required: true, index: true },
  status: {
    type: String,
    enum: ["AVAILABLE", "RESERVED", "ISSUED", "EXPIRED", "DISCARDED"],
    required: true,
    default: "AVAILABLE",
    index: true
  },
  allocation: { type: mongoose.Schema.Types.ObjectId, ref: "Allocation", default: null, index: true },
  issueRecord: { type: mongoose.Schema.Types.ObjectId, ref: "BloodIssue", default: null, index: true },
  storageLocation: { type: String, trim: true, maxlength: 100, default: "" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  history: { type: [historySchema], default: [] }
}, { timestamps: true });

bloodUnitSchema.index({ bloodGroup: 1, component: 1, status: 1 });
bloodUnitSchema.index({ expiryDate: 1, status: 1 });

export const BloodUnit = mongoose.model("BloodUnit", bloodUnitSchema);

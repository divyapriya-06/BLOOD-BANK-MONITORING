import mongoose from "mongoose";

const requestHistorySchema = new mongoose.Schema({
  action: { type: String, required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  at: { type: Date, required: true, default: Date.now },
  details: { type: String, trim: true, maxlength: 500, default: "" }
}, { _id: true });

const bloodRequestSchema = new mongoose.Schema({
  requestRef: { type: String, required: true, unique: true, trim: true },
  department: { type: mongoose.Schema.Types.ObjectId, ref: "Department", required: true, index: true },
  requestedBloodGroup: {
    type: String,
    required: true,
    enum: ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
  },
  component: {
    type: String,
    required: true,
    enum: ["WHOLE_BLOOD", "PACKED_RED_CELLS", "PLATELETS", "FRESH_FROZEN_PLASMA", "CRYOPRECIPITATE"]
  },
  requestedQuantity: { type: Number, required: true, min: 1, max: 100 },
  urgency: { type: String, enum: ["ROUTINE", "URGENT", "EMERGENCY"], required: true },
  clinicalReference: { type: String, required: true, trim: true, maxlength: 500 },
  status: {
    type: String,
    enum: ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "PARTIALLY_FULFILLED", "FULFILLED", "CANCELLED"],
    required: true,
    default: "PENDING",
    index: true
  },
  requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  reviewedAt: { type: Date, default: null },
  rejectionReason: { type: String, trim: true, maxlength: 500, default: "" },
  allocatedQuantity: { type: Number, required: true, default: 0, min: 0 },
  issuedQuantity: { type: Number, required: true, default: 0, min: 0 },
  history: { type: [requestHistorySchema], default: [] }
}, { timestamps: true });

bloodRequestSchema.index({ department: 1, createdAt: -1 });
bloodRequestSchema.index({ status: 1, urgency: 1, createdAt: -1 });

export const BloodRequest = mongoose.model("BloodRequest", bloodRequestSchema);

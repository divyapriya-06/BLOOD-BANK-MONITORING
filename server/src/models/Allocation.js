import mongoose from "mongoose";

const allocationHistorySchema = new mongoose.Schema({
  action: { type: String, required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  at: { type: Date, required: true, default: Date.now },
  details: { type: String, trim: true, maxlength: 500, default: "" }
}, { _id: true });

const allocationSchema = new mongoose.Schema({
  allocationRef: { type: String, required: true, unique: true, trim: true },
  request: { type: mongoose.Schema.Types.ObjectId, ref: "BloodRequest", required: true, index: true },
  units: [{ type: mongoose.Schema.Types.ObjectId, ref: "BloodUnit", required: true }],
  issuedUnits: [{ type: mongoose.Schema.Types.ObjectId, ref: "BloodUnit" }],
  quantity: { type: Number, required: true, min: 1 },
  status: {
    type: String,
    enum: ["RESERVING", "ACTIVE", "CANCELLING", "CANCELLED", "ISSUING", "PARTIALLY_ISSUED", "ISSUED"],
    required: true,
    default: "RESERVING",
    index: true
  },
  allocatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  cancelledBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  cancelledAt: { type: Date, default: null },
  issueOperation: { type: mongoose.Schema.Types.ObjectId, ref: "BloodIssue", default: null },
  history: { type: [allocationHistorySchema], default: [] }
}, { timestamps: true });

allocationSchema.index({ request: 1, createdAt: -1 });

export const Allocation = mongoose.model("Allocation", allocationSchema);

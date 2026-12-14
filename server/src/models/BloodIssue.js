import mongoose from "mongoose";

const issueHistorySchema = new mongoose.Schema({
  action: { type: String, required: true },
  actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  at: { type: Date, required: true, default: Date.now },
  details: { type: String, trim: true, maxlength: 500, default: "" }
}, { _id: true });

const bloodIssueSchema = new mongoose.Schema({
  issueRef: { type: String, required: true, unique: true, trim: true },
  allocation: { type: mongoose.Schema.Types.ObjectId, ref: "Allocation", required: true, index: true },
  request: { type: mongoose.Schema.Types.ObjectId, ref: "BloodRequest", required: true, index: true },
  units: [{ type: mongoose.Schema.Types.ObjectId, ref: "BloodUnit", required: true }],
  quantity: { type: Number, required: true, min: 1 },
  issueReference: { type: String, required: true, trim: true, maxlength: 100 },
  authorizedBy: {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    credential: { type: String, required: true, trim: true, maxlength: 120 }
  },
  clinicalAuthorizationReference: { type: String, required: true, trim: true, maxlength: 200 },
  compatibilityDecisionReference: { type: String, required: true, trim: true, maxlength: 200 },
  releaseAuthorized: { type: Boolean, required: true, enum: [true] },
  issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  issuedAt: { type: Date, default: null },
  status: { type: String, enum: ["ISSUING", "ISSUED", "FAILED"], required: true, default: "ISSUING", index: true },
  history: { type: [issueHistorySchema], default: [] }
}, { timestamps: true });

bloodIssueSchema.index({ request: 1, createdAt: -1 });

export const BloodIssue = mongoose.model("BloodIssue", bloodIssueSchema);

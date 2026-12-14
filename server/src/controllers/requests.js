import { randomUUID } from "node:crypto";
import { z } from "zod";
import { AuditLog } from "../models/AuditLog.js";
import { BloodRequest } from "../models/BloodRequest.js";
import { Department } from "../models/Department.js";
import { AppError } from "../shared/errors.js";

const objectId = /^[a-f\d]{24}$/i;
const groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const components = ["WHOLE_BLOOD", "PACKED_RED_CELLS", "PLATELETS", "FRESH_FROZEN_PLASMA", "CRYOPRECIPITATE"];
const statuses = ["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "PARTIALLY_FULFILLED", "FULFILLED", "CANCELLED"];

const createSchema = z.object({
  requestedBloodGroup: z.enum(groups),
  component: z.enum(components),
  requestedQuantity: z.number().int().min(1).max(100),
  urgency: z.enum(["ROUTINE", "URGENT", "EMERGENCY"]),
  clinicalReference: z.string().trim().min(3).max(500)
});
const listSchema = z.object({
  status: z.enum(statuses).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});
const staffListSchema = listSchema.extend({
  search: z.string().trim().max(100).optional(),
  urgency: z.enum(["ROUTINE", "URGENT", "EMERGENCY"]).optional(),
  department: z.string().regex(objectId).optional()
});
function validationError(res, error) {
  return res.status(400).json({ success: false, error: { code: "VALIDATION_ERROR", message: "Invalid request data.", details: error.flatten() } });
}

function parseList(req, res) {
  const parsed = listSchema.safeParse(req.query);
  if (!parsed.success) validationError(res, parsed.error);
  return parsed;
}

function requireId(value, next) {
  if (!objectId.test(value)) {
    next(new AppError(400, "Invalid request identifier.", "VALIDATION_ERROR"));
    return false;
  }
  return true;
}

function addHistory(action, actor, details = "") {
  return { action, actor, at: new Date(), details };
}

export async function createDepartmentRequest(req, res, next) {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);
  if (!req.user.department) return next(new AppError(403, "User is not assigned to a department.", "FORBIDDEN"));
  try {
    const department = await Department.findOne({ _id: req.user.department, active: true });
    if (!department) throw new AppError(403, "User department is unavailable.", "FORBIDDEN");
    const bloodRequest = await BloodRequest.create({
      requestRef: `REQ-${randomUUID()}`,
      ...parsed.data,
      department: department._id,
      requestedBy: req.user.id,
      history: [addHistory("REQUEST_CREATED", req.user.id)]
    });
    await AuditLog.create({ actor: req.user.id, action: "BLOOD_REQUEST_CREATED", targetType: "BLOOD_REQUEST", targetId: bloodRequest.requestRef });
    res.status(201).json({ success: true, data: bloodRequest });
  } catch (error) { next(error); }
}

export async function listDepartmentRequests(req, res, next) {
  const parsed = parseList(req, res);
  if (!parsed.success) return;
  if (!req.user.department) return next(new AppError(403, "User is not assigned to a department.", "FORBIDDEN"));
  const { status, page, limit } = parsed.data;
  const filter = { department: req.user.department };
  if (status) filter.status = status;
  try {
    const [items, total] = await Promise.all([
      BloodRequest.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      BloodRequest.countDocuments(filter)
    ]);
    res.json({ success: true, data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
  } catch (error) { next(error); }
}

export async function getDepartmentRequest(req, res, next) {
  if (!requireId(req.params.id, next)) return;
  try {
    const bloodRequest = await BloodRequest.findOne({ _id: req.params.id, department: req.user.department }).populate("reviewedBy", "name identifier").populate("history.actor", "name identifier").lean();
    if (!bloodRequest) throw new AppError(404, "Request not found.", "NOT_FOUND");
    res.json({ success: true, data: bloodRequest });
  } catch (error) { next(error); }
}

export async function listAllRequests(req, res, next) {
  const parsed = staffListSchema.safeParse(req.query);
  if (!parsed.success) return validationError(res, parsed.error);
  const { status, urgency, department, search, page, limit } = parsed.data;
  const filter = {};
  if (status) filter.status = status;
  if (urgency) filter.urgency = urgency;
  if (department) filter.department = department;
  if (search) {
    const matcher = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ requestRef: matcher }, { clinicalReference: matcher }];
  }
  try {
    const [items, total] = await Promise.all([
      BloodRequest.find(filter)
        .populate("department", "name code")
        .populate("requestedBy", "name identifier")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      BloodRequest.countDocuments(filter)
    ]);
    res.json({ success: true, data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
  } catch (error) { next(error); }
}

export async function getStaffRequest(req, res, next) {
  if (!requireId(req.params.id, next)) return;
  try {
    const bloodRequest = await BloodRequest.findById(req.params.id)
      .populate("department", "name code")
      .populate("requestedBy", "name identifier")
      .populate("reviewedBy", "name identifier")
      .populate("history.actor", "name identifier")
      .lean();
    if (!bloodRequest) throw new AppError(404, "Request not found.", "NOT_FOUND");
    res.json({ success: true, data: bloodRequest });
  } catch (error) { next(error); }
}

const reviewSchema = z.discriminatedUnion("decision", [
  z.object({ decision: z.literal("APPROVED") }),
  z.object({ decision: z.literal("REJECTED"), rejectionReason: z.string().trim().min(3).max(500) })
]);

export async function reviewRequest(req, res, next) {
  if (!requireId(req.params.id, next)) return;
  const parsed = reviewSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);
  try {
    const now = new Date();
    const status = parsed.data.decision;
    const rejectionReason = status === "REJECTED" ? parsed.data.rejectionReason : "";
    const bloodRequest = await BloodRequest.findOneAndUpdate(
      { _id: req.params.id, status: { $in: ["PENDING", "UNDER_REVIEW"] } },
      {
        $set: { status, reviewedBy: req.user.id, reviewedAt: now, rejectionReason },
        $push: { history: addHistory(`REQUEST_${status}`, req.user.id, rejectionReason) }
      },
      { returnDocument: "after", runValidators: true }
    );
    if (!bloodRequest) {
      const exists = await BloodRequest.exists({ _id: req.params.id });
      if (!exists) throw new AppError(404, "Request not found.", "NOT_FOUND");
      throw new AppError(409, "Request has already been processed.", "INVALID_STATE");
    }
    await AuditLog.create({
      actor: req.user.id,
      action: `BLOOD_REQUEST_${status}`,
      targetType: "BLOOD_REQUEST",
      targetId: bloodRequest.requestRef
    });
    res.json({ success: true, data: bloodRequest });
  } catch (error) { next(error); }
}


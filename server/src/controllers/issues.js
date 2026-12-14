import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Allocation } from "../models/Allocation.js";
import { AuditLog } from "../models/AuditLog.js";
import { BloodIssue } from "../models/BloodIssue.js";
import { BloodRequest } from "../models/BloodRequest.js";
import { BloodUnit } from "../models/BloodUnit.js";
import { AppError } from "../shared/errors.js";

const objectIdPattern = /^[a-f\d]{24}$/i;
const issueSchema = z.object({
  allocationId: z.string().regex(objectIdPattern),
  unitIds: z.array(z.string().regex(objectIdPattern)).min(1).max(100),
  issueReference: z.string().trim().min(2).max(100),
  authorizedBy: z.object({
    name: z.string().trim().min(2).max(120),
    credential: z.string().trim().min(2).max(120)
  }),
  clinicalAuthorizationReference: z.string().trim().min(3).max(200),
  compatibilityDecisionReference: z.string().trim().min(3).max(200),
  releaseAuthorized: z.literal(true)
}).superRefine(({ unitIds }, context) => {
  if (new Set(unitIds).size !== unitIds.length) {
    context.addIssue({ code: "custom", path: ["unitIds"], message: "Duplicate blood units cannot be issued." });
  }
});
const listSchema = z.object({
  requestId: z.string().regex(objectIdPattern).optional(),
  status: z.enum(["ISSUING", "ISSUED", "FAILED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

function validationError(res, error) {
  return res.status(400).json({
    success: false,
    error: { code: "VALIDATION_ERROR", message: "Invalid request data.", details: error.flatten() }
  });
}

function history(action, actor, details = "") {
  return { action, actor, at: new Date(), details };
}

async function rollbackIssue(issue, allocation, actorId, previousAllocationStatus, requestQuantityApplied) {
  const now = new Date();
  for (const unitId of issue.units) {
    await BloodUnit.findOneAndUpdate(
      { _id: unitId, issueRecord: issue._id, allocation: allocation._id, status: "ISSUED" },
      {
        $set: { status: "RESERVED", updatedBy: actorId },
        $unset: { issueRecord: 1 },
        $push: { history: { fromStatus: "ISSUED", toStatus: "RESERVED", changedBy: actorId, changedAt: now, reason: `Issue ${issue.issueRef} rolled back` } }
      }
    );
  }
  if (requestQuantityApplied) {
    const quantity = issue.quantity;
    await BloodRequest.findOneAndUpdate(
      { _id: issue.request, issuedQuantity: { $gte: quantity } },
      [{
        $set: {
          issuedQuantity: { $subtract: ["$issuedQuantity", quantity] },
          status: {
            $cond: [
              { $gt: [{ $subtract: ["$issuedQuantity", quantity] }, 0] },
              "PARTIALLY_FULFILLED",
              "APPROVED"
            ]
          },
          history: { $concatArrays: ["$history", [history("ISSUE_ROLLED_BACK", actorId, issue.issueRef)]] }
        }
      }],
      { updatePipeline: true }
    );
  }
  await Allocation.findOneAndUpdate(
    { _id: allocation._id, status: "ISSUING", issueOperation: issue._id },
    {
      $set: { status: previousAllocationStatus },
      $unset: { issueOperation: 1 },
      $push: { history: history("ISSUE_ROLLED_BACK", actorId, issue.issueRef) }
    }
  );
  await BloodIssue.updateOne(
    { _id: issue._id, status: "ISSUING" },
    { $set: { status: "FAILED" }, $push: { history: history("ISSUE_FAILED", actorId, "Issue operation rolled back") } }
  );
}

export async function createBloodIssue(req, res, next) {
  const parsed = issueSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);
  const unitIds = parsed.data.unitIds.map((id) => id.toLowerCase());
  try {
    const allocation = await Allocation.findById(parsed.data.allocationId);
    if (!allocation) throw new AppError(404, "Allocation not found.", "NOT_FOUND");
    if (!["ACTIVE", "PARTIALLY_ISSUED"].includes(allocation.status)) {
      throw new AppError(409, "Allocation is not available for issue.", "INVALID_STATE");
    }
    const allocatedIds = new Set(allocation.units.map((id) => id.toString().toLowerCase()));
    if (unitIds.some((id) => !allocatedIds.has(id))) {
      throw new AppError(409, "Every selected unit must belong to this allocation.", "UNIT_MISMATCH");
    }
    const bloodRequest = await BloodRequest.findById(allocation.request);
    if (!bloodRequest || !["APPROVED", "PARTIALLY_FULFILLED"].includes(bloodRequest.status)) {
      throw new AppError(409, "The request is not approved for issue.", "INVALID_STATE");
    }
    if (unitIds.length > bloodRequest.requestedQuantity - bloodRequest.issuedQuantity) {
      throw new AppError(409, "Issue quantity exceeds the remaining request quantity.", "OVER_ISSUE");
    }
    const eligibleUnits = await BloodUnit.find({
      _id: { $in: unitIds },
      allocation: allocation._id,
      status: "RESERVED",
      expiryDate: { $gt: new Date() }
    }).select("_id");
    if (eligibleUnits.length !== unitIds.length) {
      throw new AppError(409, "Selected units are no longer reserved and unexpired.", "UNIT_UNAVAILABLE");
    }

    const issue = await BloodIssue.create({
      issueRef: `ISS-${randomUUID()}`,
      allocation: allocation._id,
      request: bloodRequest._id,
      units: unitIds,
      quantity: unitIds.length,
      issueReference: parsed.data.issueReference,
      authorizedBy: parsed.data.authorizedBy,
      clinicalAuthorizationReference: parsed.data.clinicalAuthorizationReference,
      compatibilityDecisionReference: parsed.data.compatibilityDecisionReference,
      releaseAuthorized: true,
      issuedBy: req.user.id,
      status: "ISSUING",
      history: [history("ISSUE_STARTED", req.user.id)]
    });

    const previousAllocationStatus = allocation.status;
    const lockedAllocation = await Allocation.findOneAndUpdate(
      { _id: allocation._id, status: previousAllocationStatus },
      {
        $set: { status: "ISSUING", issueOperation: issue._id },
        $push: { history: history("ISSUE_STARTED", req.user.id, issue.issueRef) }
      },
      { returnDocument: "after" }
    );
    if (!lockedAllocation) {
      await BloodIssue.updateOne(
        { _id: issue._id },
        { $set: { status: "FAILED" }, $push: { history: history("ISSUE_FAILED", req.user.id, "Allocation changed concurrently") } }
      );
      throw new AppError(409, "Allocation changed concurrently; reload and retry.", "STATE_CONFLICT");
    }

    let requestQuantityApplied = false;
    try {
      const now = new Date();
      for (const unitId of unitIds) {
        const issued = await BloodUnit.findOneAndUpdate(
          {
            _id: unitId,
            allocation: allocation._id,
            status: "RESERVED",
            expiryDate: { $gt: now }
          },
          {
            $set: { status: "ISSUED", issueRecord: issue._id, updatedBy: req.user.id },
            $push: { history: { fromStatus: "RESERVED", toStatus: "ISSUED", changedBy: req.user.id, changedAt: now, reason: issue.issueRef } }
          },
          { returnDocument: "after" }
        );
        if (!issued) throw new AppError(409, "A selected unit changed state or expired before issue.", "UNIT_UNAVAILABLE");
      }

      const updatedRequest = await BloodRequest.findOneAndUpdate(
        {
          _id: bloodRequest._id,
          status: { $in: ["APPROVED", "PARTIALLY_FULFILLED"] },
          issuedQuantity: { $lte: bloodRequest.requestedQuantity - unitIds.length }
        },
        [{
          $set: {
            issuedQuantity: { $add: ["$issuedQuantity", unitIds.length] },
            status: {
              $cond: [
                { $gte: [{ $add: ["$issuedQuantity", unitIds.length] }, "$requestedQuantity"] },
                "FULFILLED",
                "PARTIALLY_FULFILLED"
              ]
            },
            history: { $concatArrays: ["$history", [history("UNITS_ISSUED", req.user.id, issue.issueRef)]] }
          }
        }],
        { returnDocument: "after", updatePipeline: true }
      );
      if (!updatedRequest) throw new AppError(409, "Request fulfillment changed concurrently; reload and retry.", "STATE_CONFLICT");
      requestQuantityApplied = true;

      const nextIssuedIds = [...new Set([...allocation.issuedUnits.map((id) => id.toString()), ...unitIds])];
      const nextAllocationStatus = nextIssuedIds.length >= allocation.units.length ? "ISSUED" : "PARTIALLY_ISSUED";
      const issuedAllocation = await Allocation.findOneAndUpdate(
        { _id: allocation._id, status: "ISSUING", issueOperation: issue._id },
        {
          $addToSet: { issuedUnits: { $each: unitIds } },
          $set: { status: nextAllocationStatus },
          $unset: { issueOperation: 1 },
          $push: { history: history("UNITS_ISSUED", req.user.id, issue.issueRef) }
        },
        { returnDocument: "after" }
      );
      if (!issuedAllocation) throw new AppError(409, "Allocation issue state changed concurrently.", "STATE_CONFLICT");

      const completedIssue = await BloodIssue.findOneAndUpdate(
        { _id: issue._id, status: "ISSUING" },
        { $set: { status: "ISSUED", issuedAt: new Date() }, $push: { history: history("ISSUE_COMPLETED", req.user.id) } },
        { returnDocument: "after" }
      );
      await AuditLog.create({
        actor: req.user.id,
        action: "BLOOD_ISSUED",
        targetType: "BLOOD_ISSUE",
        targetId: issue.issueRef,
        metadata: { allocationRef: allocation.allocationRef, quantity: unitIds.length }
      });
      res.status(201).json({ success: true, data: completedIssue });
    } catch (error) {
      await rollbackIssue(issue, allocation, req.user.id, previousAllocationStatus, requestQuantityApplied);
      throw error;
    }
  } catch (error) { next(error); }
}

export async function listBloodIssues(req, res, next) {
  const parsed = listSchema.safeParse(req.query);
  if (!parsed.success) return validationError(res, parsed.error);
  const { requestId, status, page, limit } = parsed.data;
  const filter = {};
  if (requestId) filter.request = requestId;
  if (status) filter.status = status;
  try {
    const [items, total] = await Promise.all([
      BloodIssue.find(filter)
        .populate({ path: "request", populate: { path: "department", select: "name code" } })
        .populate("allocation", "allocationRef status")
        .populate("units", "unitId bloodGroup component status")
        .populate("issuedBy", "name identifier")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      BloodIssue.countDocuments(filter)
    ]);
    res.json({ success: true, data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
  } catch (error) { next(error); }
}

export async function getBloodIssue(req, res, next) {
  if (!objectIdPattern.test(req.params.id)) return next(new AppError(400, "Invalid issue identifier.", "VALIDATION_ERROR"));
  try {
    const issue = await BloodIssue.findById(req.params.id)
      .populate({ path: "request", populate: { path: "department", select: "name code" } })
      .populate("allocation", "allocationRef status")
      .populate("units", "unitId bloodGroup component status history")
      .populate("issuedBy", "name identifier")
      .populate("history.actor", "name identifier")
      .lean();
    if (!issue) throw new AppError(404, "Issue not found.", "NOT_FOUND");
    res.json({ success: true, data: issue });
  } catch (error) { next(error); }
}

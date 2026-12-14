import { randomUUID } from "node:crypto";
import { z } from "zod";
import { Allocation } from "../models/Allocation.js";
import { AuditLog } from "../models/AuditLog.js";
import { BloodRequest } from "../models/BloodRequest.js";
import { BloodUnit } from "../models/BloodUnit.js";
import { AppError } from "../shared/errors.js";

const objectIdPattern = /^[a-f\d]{24}$/i;
const allocationSchema = z.object({
  requestId: z.string().regex(objectIdPattern),
  unitIds: z.array(z.string().regex(objectIdPattern)).min(1).max(100)
}).superRefine(({ unitIds }, context) => {
  if (new Set(unitIds).size !== unitIds.length) {
    context.addIssue({ code: "custom", path: ["unitIds"], message: "Duplicate blood units cannot be allocated." });
  }
});
const listSchema = z.object({
  requestId: z.string().regex(objectIdPattern).optional(),
  status: z.enum(["RESERVING", "ACTIVE", "CANCELLING", "CANCELLED", "PARTIALLY_ISSUED", "ISSUED"]).optional(),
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

async function releaseUnits(allocation, actorId, reason) {
  const now = new Date();
  let released = 0;
  for (const unitId of allocation.units) {
    const available = await BloodUnit.findOneAndUpdate(
      { _id: unitId, allocation: allocation._id, status: "RESERVED", expiryDate: { $gt: now } },
      {
        $set: { status: "AVAILABLE", updatedBy: actorId },
        $unset: { allocation: 1 },
        $push: { history: { fromStatus: "RESERVED", toStatus: "AVAILABLE", changedBy: actorId, changedAt: now, reason } }
      },
      { returnDocument: "after" }
    );
    if (available) {
      released += 1;
      continue;
    }

    const expired = await BloodUnit.findOneAndUpdate(
      { _id: unitId, allocation: allocation._id, status: "RESERVED", expiryDate: { $lte: now } },
      {
        $set: { status: "EXPIRED", updatedBy: actorId },
        $unset: { allocation: 1 },
        $push: { history: { fromStatus: "RESERVED", toStatus: "EXPIRED", changedBy: actorId, changedAt: now, reason: "Expired before allocation release" } }
      },
      { returnDocument: "after" }
    );
    if (expired) {
      released += 1;
      continue;
    }

    const alreadyExpired = await BloodUnit.findOneAndUpdate(
      { _id: unitId, allocation: allocation._id, status: "EXPIRED" },
      { $unset: { allocation: 1 } },
      { returnDocument: "after" }
    );
    if (alreadyExpired) released += 1;
  }
  return released;
}

async function rollbackAllocation(allocation, actorId, reason, requestQuantityApplied) {
  const released = await releaseUnits(allocation, actorId, reason);
  if (requestQuantityApplied && released) {
    await BloodRequest.updateOne(
      { _id: allocation.request, allocatedQuantity: { $gte: released } },
      { $inc: { allocatedQuantity: -released }, $push: { history: history("ALLOCATION_ROLLED_BACK", actorId, allocation.allocationRef) } }
    );
  }
  await Allocation.updateOne(
    { _id: allocation._id, status: { $in: ["RESERVING", "CANCELLING"] } },
    {
      $set: { status: "CANCELLED", cancelledBy: actorId, cancelledAt: new Date() },
      $push: { history: history("ALLOCATION_CANCELLED", actorId, reason) }
    }
  );
}

export async function createAllocation(req, res, next) {
  const parsed = allocationSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);
  const unitIds = parsed.data.unitIds.map((id) => id.toLowerCase());
  try {
    const bloodRequest = await BloodRequest.findById(parsed.data.requestId);
    if (!bloodRequest) throw new AppError(404, "Blood request not found.", "NOT_FOUND");
    if (bloodRequest.status !== "APPROVED") throw new AppError(409, "Only approved requests can be allocated.", "INVALID_STATE");
    const remaining = bloodRequest.requestedQuantity - bloodRequest.allocatedQuantity;
    if (unitIds.length > remaining) throw new AppError(409, "Allocation exceeds the remaining request quantity.", "OVER_ALLOCATION");

    const units = await BloodUnit.find({
      _id: { $in: unitIds },
      bloodGroup: bloodRequest.requestedBloodGroup,
      component: bloodRequest.component
    }).select("_id");
    if (units.length !== unitIds.length) {
      throw new AppError(409, "Selected units do not match the request blood group and component.", "UNIT_MISMATCH");
    }

    const allocation = await Allocation.create({
      allocationRef: `ALC-${randomUUID()}`,
      request: bloodRequest._id,
      units: unitIds,
      quantity: unitIds.length,
      allocatedBy: req.user.id,
      status: "RESERVING",
      history: [history("ALLOCATION_STARTED", req.user.id)]
    });
    let requestQuantityApplied = false;
    try {
      const now = new Date();
      for (const unitId of unitIds) {
        const reserved = await BloodUnit.findOneAndUpdate(
          {
            _id: unitId,
            status: "AVAILABLE",
            expiryDate: { $gt: now },
            bloodGroup: bloodRequest.requestedBloodGroup,
            component: bloodRequest.component
          },
          {
            $set: { status: "RESERVED", allocation: allocation._id, updatedBy: req.user.id },
            $push: { history: { fromStatus: "AVAILABLE", toStatus: "RESERVED", changedBy: req.user.id, changedAt: now, reason: allocation.allocationRef } }
          },
          { returnDocument: "after" }
        );
        if (!reserved) throw new AppError(409, "A selected unit is expired or no longer available.", "UNIT_UNAVAILABLE");
      }

      const updatedRequest = await BloodRequest.findOneAndUpdate(
        {
          _id: bloodRequest._id,
          status: "APPROVED",
          allocatedQuantity: { $lte: bloodRequest.requestedQuantity - unitIds.length }
        },
        {
          $inc: { allocatedQuantity: unitIds.length },
          $push: { history: history("UNITS_ALLOCATED", req.user.id, allocation.allocationRef) }
        },
        { returnDocument: "after", runValidators: true }
      );
      if (!updatedRequest) throw new AppError(409, "Request quantity changed concurrently; reload and retry.", "STATE_CONFLICT");
      requestQuantityApplied = true;

      const activeAllocation = await Allocation.findOneAndUpdate(
        { _id: allocation._id, status: "RESERVING" },
        { $set: { status: "ACTIVE" }, $push: { history: history("ALLOCATION_CREATED", req.user.id) } },
        { returnDocument: "after" }
      );
      if (!activeAllocation) throw new AppError(409, "Allocation state changed concurrently.", "STATE_CONFLICT");

      await AuditLog.create({
        actor: req.user.id,
        action: "BLOOD_UNITS_ALLOCATED",
        targetType: "ALLOCATION",
        targetId: allocation.allocationRef
      });
      res.status(201).json({ success: true, data: activeAllocation });
    } catch (error) {
      await rollbackAllocation(allocation, req.user.id, error.message, requestQuantityApplied);
      throw error;
    }
  } catch (error) { next(error); }
}

export async function listAllocations(req, res, next) {
  const parsed = listSchema.safeParse(req.query);
  if (!parsed.success) return validationError(res, parsed.error);
  const { requestId, status, page, limit } = parsed.data;
  const filter = {};
  if (requestId) filter.request = requestId;
  if (status) filter.status = status;
  try {
    const [items, total] = await Promise.all([
      Allocation.find(filter)
        .populate({ path: "request", populate: { path: "department", select: "name code" } })
        .populate("units", "unitId bloodGroup component status expiryDate")
        .populate("allocatedBy", "name identifier")
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Allocation.countDocuments(filter)
    ]);
    res.json({ success: true, data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
  } catch (error) { next(error); }
}

export async function getAllocation(req, res, next) {
  if (!objectIdPattern.test(req.params.id)) return next(new AppError(400, "Invalid allocation identifier.", "VALIDATION_ERROR"));
  try {
    const allocation = await Allocation.findById(req.params.id)
      .populate({ path: "request", populate: { path: "department", select: "name code" } })
      .populate("units", "unitId bloodGroup component status expiryDate history")
      .populate("allocatedBy", "name identifier")
      .populate("history.actor", "name identifier")
      .lean();
    if (!allocation) throw new AppError(404, "Allocation not found.", "NOT_FOUND");
    res.json({ success: true, data: allocation });
  } catch (error) { next(error); }
}

export async function cancelAllocation(req, res, next) {
  if (!objectIdPattern.test(req.params.id)) return next(new AppError(400, "Invalid allocation identifier.", "VALIDATION_ERROR"));
  try {
    const allocation = await Allocation.findOneAndUpdate(
      { _id: req.params.id, status: "ACTIVE" },
      { $set: { status: "CANCELLING" }, $push: { history: history("CANCELLATION_STARTED", req.user.id) } },
      { returnDocument: "after" }
    );
    if (!allocation) {
      const exists = await Allocation.exists({ _id: req.params.id });
      if (!exists) throw new AppError(404, "Allocation not found.", "NOT_FOUND");
      throw new AppError(409, "Allocation is no longer active.", "INVALID_STATE");
    }
    const released = await releaseUnits(allocation, req.user.id, `Allocation ${allocation.allocationRef} cancelled`);
    if (released) {
      const updatedRequest = await BloodRequest.findOneAndUpdate(
        { _id: allocation.request, allocatedQuantity: { $gte: released } },
        {
          $inc: { allocatedQuantity: -released },
          $push: { history: history("ALLOCATION_CANCELLED", req.user.id, allocation.allocationRef) }
        },
        { returnDocument: "after", runValidators: true }
      );
      if (!updatedRequest) throw new AppError(409, "Request allocation count changed concurrently.", "STATE_CONFLICT");
    }
    const cancelled = await Allocation.findOneAndUpdate(
      { _id: allocation._id, status: "CANCELLING" },
      {
        $set: { status: "CANCELLED", cancelledBy: req.user.id, cancelledAt: new Date() },
        $push: { history: history("ALLOCATION_CANCELLED", req.user.id) }
      },
      { returnDocument: "after" }
    );
    await AuditLog.create({ actor: req.user.id, action: "ALLOCATION_CANCELLED", targetType: "ALLOCATION", targetId: allocation.allocationRef });
    res.json({ success: true, data: cancelled });
  } catch (error) { next(error); }
}

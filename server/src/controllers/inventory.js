import { z } from "zod";
import { AuditLog } from "../models/AuditLog.js";
import { BloodUnit } from "../models/BloodUnit.js";
import { Donation } from "../models/Donation.js";
import { AppError } from "../shared/errors.js";

const statuses = ["AVAILABLE", "RESERVED", "ISSUED", "EXPIRED", "DISCARDED"];
const groups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const components = ["WHOLE_BLOOD", "PACKED_RED_CELLS", "PLATELETS", "FRESH_FROZEN_PLASMA", "CRYOPRECIPITATE"];
const idPattern = /^[a-f\d]{24}$/i;

const createSchema = z.object({
  unitId: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9-]+$/),
  donationId: z.string().regex(idPattern),
  component: z.enum(components),
  collectionDate: z.coerce.date(),
  expiryDate: z.coerce.date(),
  storageLocation: z.string().trim().max(100).optional(),
  status: z.enum(["AVAILABLE", "DISCARDED"]).default("AVAILABLE"),
  reason: z.string().trim().max(500).optional()
}).refine((value) => value.expiryDate > value.collectionDate, {
  path: ["expiryDate"],
  message: "Expiry date must be after collection date."
});

const updateSchema = z.object({
  storageLocation: z.string().trim().max(100)
}).partial().refine((value) => Object.keys(value).length > 0, "Provide an allowed field to update.");

const listSchema = z.object({
  search: z.string().trim().max(100).optional(),
  bloodGroup: z.enum(groups).optional(),
  component: z.enum(components).optional(),
  status: z.enum(statuses).optional(),
  expiry: z.enum(["EXPIRED", "EXPIRING_SOON", "NOT_EXPIRED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

const transitionSchema = z.object({
  status: z.enum(statuses),
  reason: z.string().trim().max(500).optional()
});

function validationError(res, error) {
  return res.status(400).json({
    success: false,
    error: { code: "VALIDATION_ERROR", message: "Invalid request data.", details: error.flatten() }
  });
}

function invalidId(id, next) {
  if (!idPattern.test(id)) {
    next(new AppError(400, "Invalid inventory identifier.", "VALIDATION_ERROR"));
    return true;
  }
  return false;
}

// Use a pipeline update so history records the actual prior state atomically.
export async function reconcileExpired(actorId) {
  const now = new Date();
  await BloodUnit.updateMany(
    { status: { $in: ["AVAILABLE", "RESERVED"] }, expiryDate: { $lte: now } },
    [{
      $set: {
        history: {
          $concatArrays: [
            "$history",
            [{
              fromStatus: "$status",
              toStatus: "EXPIRED",
              changedBy: actorId,
              changedAt: now,
              reason: "System expiry reconciliation"
            }]
          ]
        },
        status: "EXPIRED",
        updatedBy: actorId
      }
    }],
    { updatePipeline: true }
  );
}

function filterFor(parsed, expiryDays) {
  const { search, bloodGroup, component, status, expiry } = parsed;
  const filter = {};
  if (bloodGroup) filter.bloodGroup = bloodGroup;
  if (component) filter.component = component;
  if (status) filter.status = status;
  if (search) filter.unitId = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
  if (expiry === "EXPIRED") filter.expiryDate = { $lte: new Date() };
  if (expiry === "EXPIRING_SOON") filter.expiryDate = { $gt: new Date(), $lte: new Date(Date.now() + expiryDays * 86400000) };
  if (expiry === "NOT_EXPIRED") filter.expiryDate = { $gt: new Date() };
  return filter;
}

export async function registerBloodUnit(req, res, next) {
  const parsed = createSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);
  try {
    const donation = await Donation.findById(parsed.data.donationId).populate("donor", "bloodGroup");
    if (!donation) throw new AppError(404, "Donation record not found.", "NOT_FOUND");
    if (!donation.donor) throw new AppError(409, "Donation has no associated donor.", "INVALID_STATE");
    const now = new Date();
    const initialStatus = parsed.data.expiryDate <= now ? "EXPIRED" : parsed.data.status;
    const unit = await BloodUnit.create({
      unitId: parsed.data.unitId,
      donation: donation._id,
      donor: donation.donor._id,
      bloodGroup: donation.donor.bloodGroup,
      component: parsed.data.component,
      collectionDate: parsed.data.collectionDate,
      expiryDate: parsed.data.expiryDate,
      status: initialStatus,
      storageLocation: parsed.data.storageLocation || "",
      createdBy: req.user.id,
      updatedBy: req.user.id,
      history: [{
        fromStatus: null,
        toStatus: initialStatus,
        changedBy: req.user.id,
        reason: initialStatus === "EXPIRED" ? "Registered with elapsed expiry date" : (parsed.data.reason || "Unit registered")
      }]
    });
    await AuditLog.create({ actor: req.user.id, action: "BLOOD_UNIT_REGISTERED", targetType: "BLOOD_UNIT", targetId: unit.unitId });
    res.status(201).json({ success: true, data: unit });
  } catch (error) { next(error); }
}

export async function listBloodUnits(req, res, next) {
  const parsed = listSchema.safeParse(req.query);
  if (!parsed.success) return validationError(res, parsed.error);
  try {
    await reconcileExpired(req.user.id);
    const config = req.app.locals.inventoryConfig;
    const filter = filterFor(parsed.data, config.expiryWarningDays);
    const { page, limit } = parsed.data;
    const [items, total] = await Promise.all([
      BloodUnit.find(filter).populate("donor", "donorId fullName").populate("donation", "donationId donationDate").sort({ expiryDate: 1, unitId: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      BloodUnit.countDocuments(filter)
    ]);
    res.json({ success: true, data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
  } catch (error) { next(error); }
}

export async function getBloodUnit(req, res, next) {
  if (invalidId(req.params.id, next)) return;
  try {
    await reconcileExpired(req.user.id);
    const unit = await BloodUnit.findById(req.params.id).populate("donor", "donorId fullName").populate("donation", "donationId donationDate").populate("history.changedBy", "name identifier").lean();
    if (!unit) throw new AppError(404, "Blood unit not found.", "NOT_FOUND");
    res.json({ success: true, data: unit });
  } catch (error) { next(error); }
}

export async function updateBloodUnit(req, res, next) {
  if (invalidId(req.params.id, next)) return;
  const parsed = updateSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);
  try {
    const unit = await BloodUnit.findByIdAndUpdate(
      req.params.id,
      { $set: { ...parsed.data, updatedBy: req.user.id } },
      { returnDocument: "after", runValidators: true }
    );
    if (!unit) throw new AppError(404, "Blood unit not found.", "NOT_FOUND");
    await AuditLog.create({ actor: req.user.id, action: "BLOOD_UNIT_UPDATED", targetType: "BLOOD_UNIT", targetId: unit.unitId });
    res.json({ success: true, data: unit });
  } catch (error) { next(error); }
}

const transitions = {
  AVAILABLE: ["RESERVED", "DISCARDED"],
  RESERVED: ["AVAILABLE", "ISSUED", "DISCARDED"],
  ISSUED: [],
  EXPIRED: ["DISCARDED"],
  DISCARDED: []
};

export async function transitionBloodUnit(req, res, next) {
  if (invalidId(req.params.id, next)) return;
  const parsed = transitionSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);
  try {
    const unit = await BloodUnit.findById(req.params.id);
    if (!unit) throw new AppError(404, "Blood unit not found.", "NOT_FOUND");
    if (unit.allocation) {
      throw new AppError(409, "Allocated units must be changed through their allocation workflow.", "INVALID_STATE");
    }
    const now = new Date();
    const targetStatus = unit.expiryDate <= now && ["AVAILABLE", "RESERVED"].includes(unit.status)
      ? "EXPIRED"
      : parsed.data.status;
    if (targetStatus !== parsed.data.status) {
      const expired = await BloodUnit.findOneAndUpdate(
        { _id: unit._id, status: unit.status, expiryDate: { $lte: now } },
        [{
          $set: {
            history: { $concatArrays: ["$history", [{
              fromStatus: "$status", toStatus: "EXPIRED", changedBy: req.user.id,
              changedAt: now, reason: "System expiry reconciliation"
            }]] },
            status: "EXPIRED", updatedBy: req.user.id
          }
        }],
        { returnDocument: "after", updatePipeline: true }
      );
      if (expired) throw new AppError(409, "Expired units cannot be reserved, issued, or returned to available stock.", "INVALID_STATE");
    }
    if (!transitions[unit.status].includes(targetStatus)) {
      throw new AppError(409, `Cannot transition a ${unit.status.toLowerCase()} unit to ${targetStatus.toLowerCase()}.`, "INVALID_STATE");
    }

    const updated = await BloodUnit.findOneAndUpdate(
      { _id: unit._id, status: unit.status, expiryDate: targetStatus === "ISSUED" || targetStatus === "AVAILABLE" || targetStatus === "RESERVED" ? { $gt: now } : { $exists: true } },
      [{
        $set: {
          history: { $concatArrays: ["$history", [{
            fromStatus: "$status",
            toStatus: targetStatus,
            changedBy: req.user.id,
            changedAt: now,
            reason: parsed.data.reason || ""
          }]] },
          status: targetStatus,
          updatedBy: req.user.id
        }
      }],
      { returnDocument: "after", updatePipeline: true }
    );
    if (!updated) throw new AppError(409, "Blood unit changed concurrently or has expired. Reload and retry.", "STATE_CONFLICT");
    await AuditLog.create({ actor: req.user.id, action: `BLOOD_UNIT_${targetStatus}`, targetType: "BLOOD_UNIT", targetId: updated.unitId });
    res.json({ success: true, data: updated });
  } catch (error) { next(error); }
}

export async function getInventorySummary(req, res, next) {
  try {
    const config = req.app.locals.inventoryConfig;
    await reconcileExpired(req.user.id);
    const [totals, byGroup, byComponent, byGroupComponent, expiringUnits] = await Promise.all([
      BloodUnit.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      BloodUnit.aggregate([{ $match: { status: "AVAILABLE", expiryDate: { $gt: new Date() } } }, { $group: { _id: "$bloodGroup", count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
      BloodUnit.aggregate([{ $match: { status: "AVAILABLE", expiryDate: { $gt: new Date() } } }, { $group: { _id: "$component", count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
      BloodUnit.aggregate([{ $match: { status: "AVAILABLE", expiryDate: { $gt: new Date() } } }, { $group: { _id: { bloodGroup: "$bloodGroup", component: "$component" }, count: { $sum: 1 } } }]),
      BloodUnit.find({ status: "AVAILABLE", expiryDate: { $gt: new Date(), $lte: new Date(Date.now() + config.expiryWarningDays * 86400000) } }).select("unitId bloodGroup component expiryDate").sort({ expiryDate: 1 }).lean()
    ]);
    const counts = Object.fromEntries(statuses.map((status) => [status.toLowerCase(), 0]));
    for (const row of totals) counts[row._id.toLowerCase()] = row.count;
    const lowStock = [];
    for (const group of groups) {
      for (const component of components) {
        const count = byGroupComponent.find((entry) => entry._id.bloodGroup === group && entry._id.component === component)?.count || 0;
        if (count < config.lowStockThreshold) lowStock.push({ bloodGroup: group, component, count, threshold: config.lowStockThreshold });
      }
    }
    res.json({
      success: true,
      data: {
        totals: { total: Object.values(counts).reduce((sum, value) => sum + value, 0), ...counts },
        byBloodGroup: byGroup,
        byComponent,
        lowStock,
        expiringUnits,
        thresholds: { lowStockUnits: config.lowStockThreshold, expiryWarningDays: config.expiryWarningDays }
      }
    });
  } catch (error) { next(error); }
}

export async function getInventoryHistory(req, res, next) {
  if (invalidId(req.params.id, next)) return;
  try {
    const unit = await BloodUnit.findById(req.params.id).select("unitId history").populate("history.changedBy", "name identifier").lean();
    if (!unit) throw new AppError(404, "Blood unit not found.", "NOT_FOUND");
    res.json({ success: true, data: { unitId: unit.unitId, items: unit.history } });
  } catch (error) { next(error); }
}

export const inventoryComponents = components;

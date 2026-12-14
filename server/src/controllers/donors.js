import { z } from "zod";
import { AuditLog } from "../models/AuditLog.js";
import { Donor } from "../models/Donor.js";
import { AppError } from "../shared/errors.js";

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const donorIdPattern = /^[a-f\d]{24}$/i;

export const donorSchema = z.object({
  donorId: z.string().trim().min(2).max(40).regex(/^[A-Za-z0-9-]+$/),
  fullName: z.string().trim().min(2).max(120),
  age: z.number().int().min(0).max(120),
  contactNumber: z.string().trim().min(5).max(30),
  bloodGroup: z.enum(bloodGroups),
  registrationDate: z.coerce.date().optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional()
});

export const donorUpdateSchema = donorSchema.omit({
  donorId: true,
  registrationDate: true
}).partial().refine((value) => Object.keys(value).length > 0, "Provide at least one field to update.");

const donorListSchema = z.object({
  search: z.string().trim().max(100).optional(),
  bloodGroup: z.enum(bloodGroups).optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});

function sendValidationError(res, error) {
  return res.status(400).json({
    success: false,
    error: {
      code: "VALIDATION_ERROR",
      message: "Invalid request data.",
      details: error.flatten()
    }
  });
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listDonors(req, res, next) {
  const parsed = donorListSchema.safeParse(req.query);
  if (!parsed.success) return sendValidationError(res, parsed.error);

  const { search, bloodGroup, status, page, limit } = parsed.data;
  const filter = {};
  if (bloodGroup) filter.bloodGroup = bloodGroup;
  if (status) filter.status = status;
  if (search) {
    const matcher = new RegExp(escapeRegex(search), "i");
    filter.$or = [{ donorId: matcher }, { fullName: matcher }, { contactNumber: matcher }];
  }

  try {
    const [donors, total] = await Promise.all([
      Donor.find(filter).sort({ fullName: 1, _id: 1 }).skip((page - 1) * limit).limit(limit).lean(),
      Donor.countDocuments(filter)
    ]);
    res.json({
      success: true,
      data: { items: donors, pagination: { page, limit, total, pages: Math.ceil(total / limit) } }
    });
  } catch (error) {
    next(error);
  }
}

export async function createDonor(req, res, next) {
  const parsed = donorSchema.safeParse(req.body);
  if (!parsed.success) return sendValidationError(res, parsed.error);
  try {
    const donor = await Donor.create({ ...parsed.data, createdBy: req.user.id });
    await AuditLog.create({
      actor: req.user.id,
      action: "DONOR_CREATED",
      targetType: "DONOR",
      targetId: donor.donorId
    });
    res.status(201).json({ success: true, data: donor });
  } catch (error) {
    next(error);
  }
}

export async function getDonor(req, res, next) {
  if (!donorIdPattern.test(req.params.id)) {
    return next(new AppError(400, "Invalid donor identifier.", "VALIDATION_ERROR"));
  }
  try {
    const donor = await Donor.findById(req.params.id).lean();
    if (!donor) throw new AppError(404, "Donor not found.", "NOT_FOUND");
    res.json({ success: true, data: donor });
  } catch (error) {
    next(error);
  }
}

export async function updateDonor(req, res, next) {
  if (!donorIdPattern.test(req.params.id)) {
    return next(new AppError(400, "Invalid donor identifier.", "VALIDATION_ERROR"));
  }
  const parsed = donorUpdateSchema.safeParse(req.body);
  if (!parsed.success) return sendValidationError(res, parsed.error);
  try {
    const donor = await Donor.findByIdAndUpdate(
      req.params.id,
      { $set: parsed.data },
      { returnDocument: "after", runValidators: true }
    );
    if (!donor) throw new AppError(404, "Donor not found.", "NOT_FOUND");
    await AuditLog.create({
      actor: req.user.id,
      action: "DONOR_UPDATED",
      targetType: "DONOR",
      targetId: donor.donorId
    });
    res.json({ success: true, data: donor });
  } catch (error) {
    next(error);
  }
}

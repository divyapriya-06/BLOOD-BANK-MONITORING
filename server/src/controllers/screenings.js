import { randomUUID } from "node:crypto";
import { z } from "zod";
import { AuditLog } from "../models/AuditLog.js";
import { Donation } from "../models/Donation.js";
import { Donor } from "../models/Donor.js";
import { Screening } from "../models/Screening.js";
import { AppError } from "../shared/errors.js";

const objectId = /^[a-f\d]{24}$/i;
const screeningId = z.string().regex(objectId, "Invalid screening identifier.");
const createScreeningSchema = z.object({
  donorId: z.string().regex(objectId, "Invalid donor identifier."),
  notes: z.string().trim().max(1000).optional()
});
const listSchema = z.object({
  status: z.enum(["PENDING", "IN_PROGRESS", "APPROVED", "REJECTED"]).optional(),
  donorId: z.string().regex(objectId).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20)
});
const reviewSchema = z.object({
  decision: z.enum(["APPROVED", "REJECTED"]),
  notes: z.string().trim().max(1000).optional()
});
const progressSchema = z.object({
  notes: z.string().trim().max(1000).optional()
});
const donationSchema = z.object({
  donorId: z.string().regex(objectId, "Invalid donor identifier."),
  screeningId: z.string().regex(objectId, "Invalid screening identifier."),
  donationDate: z.coerce.date()
});
const donationListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50)
});

function validationError(res, error) {
  return res.status(400).json({
    success: false,
    error: { code: "VALIDATION_ERROR", message: "Invalid request data.", details: error.flatten() }
  });
}

function validateId(value, res, next) {
  if (!objectId.test(value)) {
    next(new AppError(400, "Invalid identifier.", "VALIDATION_ERROR"));
    return false;
  }
  return true;
}

export async function listScreenings(req, res, next) {
  const parsed = listSchema.safeParse(req.query);
  if (!parsed.success) return validationError(res, parsed.error);
  const { status, donorId, page, limit } = parsed.data;
  const filter = {};
  if (status) filter.status = status;
  if (donorId) filter.donor = donorId;
  try {
    const [items, total] = await Promise.all([
      Screening.find(filter).populate("donor", "donorId fullName bloodGroup").sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Screening.countDocuments(filter)
    ]);
    res.json({ success: true, data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
  } catch (error) { next(error); }
}

export async function createScreening(req, res, next) {
  const parsed = createScreeningSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);
  try {
    const donor = await Donor.findById(parsed.data.donorId);
    if (!donor) throw new AppError(404, "Donor not found.", "NOT_FOUND");
    const screening = await Screening.create({
      screeningId: `SCR-${randomUUID()}`,
      donor: donor._id,
      notes: parsed.data.notes,
      createdBy: req.user.id
    });
    await AuditLog.create({ actor: req.user.id, action: "SCREENING_CREATED", targetType: "SCREENING", targetId: screening.screeningId });
    res.status(201).json({ success: true, data: screening });
  } catch (error) { next(error); }
}

export async function getScreening(req, res, next) {
  if (!validateId(req.params.id, res, next)) return;
  try {
    const screening = await Screening.findById(req.params.id).populate("donor", "donorId fullName bloodGroup").populate("reviewedBy", "name identifier").lean();
    if (!screening) throw new AppError(404, "Screening not found.", "NOT_FOUND");
    const donation = await Donation.findOne({ screening: req.params.id }).select("donationId donationDate").lean();
    res.json({ success: true, data: { ...screening, donation } });
  } catch (error) { next(error); }
}

export async function markScreeningInProgress(req, res, next) {
  if (!validateId(req.params.id, res, next)) return;
  const parsed = progressSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);
  try {
    const screening = await Screening.findOneAndUpdate(
      { _id: req.params.id, status: "PENDING" },
      { $set: { status: "IN_PROGRESS", ...(parsed.data.notes === undefined ? {} : { notes: parsed.data.notes }) } },
      { returnDocument: "after", runValidators: true }
    );
    if (!screening) {
      const exists = await Screening.exists({ _id: req.params.id });
      if (!exists) throw new AppError(404, "Screening not found.", "NOT_FOUND");
      throw new AppError(409, "Only pending screenings can be started.", "INVALID_STATE");
    }
    await AuditLog.create({ actor: req.user.id, action: "SCREENING_STARTED", targetType: "SCREENING", targetId: screening.screeningId });
    res.json({ success: true, data: screening });
  } catch (error) { next(error); }
}

export async function reviewScreening(req, res, next) {
  if (!validateId(req.params.id, res, next)) return;
  const parsed = reviewSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);
  try {
    const screening = await Screening.findOneAndUpdate(
      { _id: req.params.id, status: { $in: ["PENDING", "IN_PROGRESS"] } },
      {
        $set: {
          status: parsed.data.decision,
          notes: parsed.data.notes ?? "",
          reviewedBy: req.user.id,
          reviewedAt: new Date()
        }
      },
      { returnDocument: "after", runValidators: true }
    );
    if (!screening) {
      const exists = await Screening.exists({ _id: req.params.id });
      if (!exists) throw new AppError(404, "Screening not found.", "NOT_FOUND");
      throw new AppError(409, "Screening has already been reviewed.", "INVALID_STATE");
    }
    await AuditLog.create({
      actor: req.user.id,
      action: `SCREENING_${parsed.data.decision}`,
      targetType: "SCREENING",
      targetId: screening.screeningId
    });
    res.json({ success: true, data: screening });
  } catch (error) { next(error); }
}

export async function createDonation(req, res, next) {
  const parsed = donationSchema.safeParse(req.body);
  if (!parsed.success) return validationError(res, parsed.error);
  try {
    const [donor, screening] = await Promise.all([
      Donor.findById(parsed.data.donorId),
      Screening.findById(parsed.data.screeningId)
    ]);
    if (!donor || !screening) throw new AppError(404, "Donor or screening not found.", "NOT_FOUND");
    if (screening.donor.toString() !== donor.id) {
      throw new AppError(400, "Screening does not belong to this donor.", "VALIDATION_ERROR");
    }
    if (screening.status !== "APPROVED") {
      throw new AppError(409, "Donation requires an explicitly approved screening.", "INVALID_STATE");
    }
    const donation = await Donation.create({
      donationId: `DON-${randomUUID()}`,
      donor: donor._id,
      screening: screening._id,
      donationDate: parsed.data.donationDate,
      recordedBy: req.user.id
    });
    await AuditLog.create({ actor: req.user.id, action: "DONATION_RECORDED", targetType: "DONATION", targetId: donation.donationId });
    res.status(201).json({ success: true, data: donation });
  } catch (error) { next(error); }
}

export async function listDonations(req, res, next) {
  const parsed = donationListSchema.safeParse(req.query);
  if (!parsed.success) return validationError(res, parsed.error);
  const { page, limit } = parsed.data;
  try {
    const [items, total] = await Promise.all([
      Donation.find().populate("donor", "donorId fullName bloodGroup").populate("screening", "screeningId status").sort({ donationDate: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Donation.countDocuments()
    ]);
    res.json({ success: true, data: { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } } });
  } catch (error) { next(error); }
}

export async function listDonationsForDonor(req, res, next) {
  if (!validateId(req.params.id, res, next)) return;
  try {
    const donor = await Donor.exists({ _id: req.params.id });
    if (!donor) throw new AppError(404, "Donor not found.", "NOT_FOUND");
    const [screenings, donations] = await Promise.all([
      Screening.find({ donor: req.params.id }).populate("reviewedBy", "name identifier").sort({ createdAt: -1 }).lean(),
      Donation.find({ donor: req.params.id }).populate("recordedBy", "name identifier").populate("screening", "screeningId status").sort({ donationDate: -1 }).lean()
    ]);
    res.json({ success: true, data: { screenings, donations } });
  } catch (error) { next(error); }
}

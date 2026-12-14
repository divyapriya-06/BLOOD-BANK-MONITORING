import { z } from "zod";
import mongoose from "mongoose";
import { AuditLog } from "../models/AuditLog.js";
import { Allocation } from "../models/Allocation.js";
import { BloodIssue } from "../models/BloodIssue.js";
import { BloodRequest } from "../models/BloodRequest.js";
import { BloodUnit } from "../models/BloodUnit.js";
import { Department } from "../models/Department.js";
import { Donor } from "../models/Donor.js";
import { Donation } from "../models/Donation.js";
import { Screening } from "../models/Screening.js";

const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const components = ["WHOLE_BLOOD", "PACKED_RED_CELLS", "PLATELETS", "FRESH_FROZEN_PLASMA", "CRYOPRECIPITATE"];

const dateOnly = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD format.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Date is not valid.");

const reportQueryBaseSchema = z.object({
  startDate: dateOnly.optional(),
  endDate: dateOnly.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional()
});

function validateDateRanges(schema, ranges) {
  return schema.superRefine((query, context) => {
    for (const [startKey, endKey, message] of ranges) {
      if (query[startKey] && query[endKey] && query[startKey] > query[endKey]) {
        context.addIssue({ code: "custom", path: [startKey], message });
      }
    }
  });
}

export const reportQuerySchema = validateDateRanges(reportQueryBaseSchema, [
  ["startDate", "endDate", "Start date must be on or before end date."]
]).transform(({ startDate, endDate, ...rest }) => ({
  ...rest,
  ...(startDate ? { startDate: new Date(`${startDate}T00:00:00.000Z`) } : {}),
  ...(endDate ? { endDate: new Date(`${endDate}T23:59:59.999Z`) } : {})
}));

export function dateRangeMatch(field, { startDate, endDate }) {
  const range = {};
  if (startDate) range.$gte = startDate;
  if (endDate) range.$lte = endDate;
  return Object.keys(range).length ? { [field]: range } : {};
}

export function escapeSearch(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function rangeMatch(field, { startDate, endDate }) {
  return dateRangeMatch(field, { startDate, endDate });
}

async function countByStatus(model, field, dateField, range) {
  return model.aggregate([
    { $match: { ...rangeMatch(dateField, range), ...(field ? { [field]: { $exists: true } } : {}) } },
    { $group: { _id: field ? `$${field}` : null, count: { $sum: 1 } } }
  ]);
}

function statusCounts(rows, statuses) {
  return Object.fromEntries(statuses.map((status) => [
    status.toLowerCase(),
    rows.find((row) => row._id === status)?.count || 0
  ]));
}

export async function getAdminDashboard(range) {
  const [
    donors,
    inventory,
    requests,
    departmentRequests,
    recentActivity
  ] = await Promise.all([
    Donor.countDocuments(rangeMatch("registrationDate", range)),
    BloodUnit.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
    countByStatus(BloodRequest, "status", "createdAt", range),
    BloodRequest.aggregate([
      { $match: rangeMatch("createdAt", range) },
      { $group: { _id: "$department", requests: { $sum: 1 }, pending: { $sum: { $cond: [{ $eq: ["$status", "PENDING"] }, 1, 0] } }, fulfilled: { $sum: { $cond: [{ $eq: ["$status", "FULFILLED"] }, 1, 0] } } } },
      { $lookup: { from: Department.collection.name, localField: "_id", foreignField: "_id", as: "department" } },
      { $unwind: { path: "$department", preserveNullAndEmptyArrays: true } },
      { $project: { _id: 1, name: { $ifNull: ["$department.name", "Unknown department"] }, code: { $ifNull: ["$department.code", ""] }, requests: 1, pending: 1, fulfilled: 1 } },
      { $sort: { requests: -1, name: 1 } },
      { $limit: 100 }
    ]),
    AuditLog.aggregate([
      { $match: rangeMatch("createdAt", range) },
      { $sort: { createdAt: -1, _id: -1 } },
      { $limit: 10 },
      { $project: { _id: 1, action: 1, targetType: 1, targetId: 1, createdAt: 1 } }
    ])
  ]);
  const inventoryCounts = statusCounts(inventory, ["AVAILABLE", "RESERVED", "ISSUED"]);
  const requestCounts = statusCounts(requests, ["PENDING", "APPROVED", "REJECTED", "FULFILLED"]);
  return {
    totals: {
      donors,
      inventoryUnits: inventory.reduce((sum, row) => sum + row.count, 0),
      ...inventoryCounts,
      requests: requestCounts
    },
    requestsByDepartment: departmentRequests,
    recentActivity
  };
}

export async function getStaffDashboard(range, inventoryConfig) {
  const now = new Date();
  const warningEnd = new Date(now.getTime() + inventoryConfig.expiryWarningDays * 86400000);
  const [
    donors,
    screenings,
    availableInventory,
    expiringUnits,
    stockByGroupComponent,
    pendingRequests
  ] = await Promise.all([
    Donor.countDocuments(rangeMatch("registrationDate", range)),
    countByStatus(Screening, "status", "createdAt", range),
    BloodUnit.countDocuments({ status: "AVAILABLE", expiryDate: { $gt: now } }),
    BloodUnit.countDocuments({ status: "AVAILABLE", expiryDate: { $gt: now, $lte: warningEnd } }),
    BloodUnit.aggregate([
      { $match: { status: "AVAILABLE", expiryDate: { $gt: now } } },
      { $group: { _id: { bloodGroup: "$bloodGroup", component: "$component" }, count: { $sum: 1 } } },
      { $sort: { "_id.bloodGroup": 1, "_id.component": 1 } }
    ]),
    BloodRequest.countDocuments({ status: "PENDING", ...rangeMatch("createdAt", range) })
  ]);
  const screeningCounts = statusCounts(screenings, ["PENDING", "IN_PROGRESS", "APPROVED", "REJECTED"]);
  const lowStock = bloodGroups.flatMap((bloodGroup) => components.flatMap((component) => {
    const stock = stockByGroupComponent.find((entry) =>
      entry._id.bloodGroup === bloodGroup && entry._id.component === component
    )?.count || 0;
    return stock < inventoryConfig.lowStockThreshold
      ? [{ bloodGroup, component, count: stock, threshold: inventoryConfig.lowStockThreshold }]
      : [];
  }));
  return {
    donorRegistrations: donors,
    screenings: screeningCounts,
    pendingScreeningReviews: screeningCounts.pending + screeningCounts.in_progress,
    availableInventory,
    expiringUnits,
    lowStock,
    pendingDepartmentRequests: pendingRequests,
    thresholds: {
      lowStockUnits: inventoryConfig.lowStockThreshold,
      expiryWarningDays: inventoryConfig.expiryWarningDays
    }
  };
}

export async function getDepartmentDashboard(departmentId, range) {
  const department = departmentId ? String(departmentId) : null;
  if (!department) {
    return {
      totals: { requests: 0, pending: 0, approved: 0, rejected: 0, partiallyFulfilled: 0, fulfilled: 0 },
      recentActivity: []
    };
  }
  const statusRows = await BloodRequest.aggregate([
    { $match: { department: departmentId, ...rangeMatch("createdAt", range) } },
    { $group: { _id: "$status", count: { $sum: 1 } } }
  ]);
  const recentActivity = await BloodRequest.aggregate([
    { $match: { department: departmentId, ...rangeMatch("createdAt", range) } },
    { $sort: { createdAt: -1, _id: -1 } },
    { $limit: 10 },
    {
      $project: {
        _id: 1,
        requestRef: 1,
        requestedBloodGroup: 1,
        component: 1,
        requestedQuantity: 1,
        allocatedQuantity: 1,
        issuedQuantity: 1,
        status: 1,
        urgency: 1,
        createdAt: 1,
        updatedAt: 1,
        history: { $slice: ["$history", -5] }
      }
    }
  ]);
  return {
    totals: {
      requests: statusRows.reduce((sum, row) => sum + row.count, 0),
      pending: statusRows.find((row) => row._id === "PENDING")?.count || 0,
      approved: statusRows.find((row) => row._id === "APPROVED")?.count || 0,
      rejected: statusRows.find((row) => row._id === "REJECTED")?.count || 0,
      partiallyFulfilled: statusRows.find((row) => row._id === "PARTIALLY_FULFILLED")?.count || 0,
      fulfilled: statusRows.find((row) => row._id === "FULFILLED")?.count || 0
    },
    recentActivity
  };
}

const inventoryReportSchema = reportQueryBaseSchema.extend({
  bloodGroup: z.enum(bloodGroups).optional(),
  component: z.enum(components).optional(),
  status: z.enum(["AVAILABLE", "RESERVED", "ISSUED", "EXPIRED", "DISCARDED"]).optional(),
  expiry: z.enum(["EXPIRED", "EXPIRING_SOON", "NOT_EXPIRED"]).optional(),
  collectionStartDate: dateOnly.optional(),
  collectionEndDate: dateOnly.optional(),
  expiryStartDate: dateOnly.optional(),
  expiryEndDate: dateOnly.optional()
});

const validatedInventoryReportSchema = validateDateRanges(inventoryReportSchema, [
  ["startDate", "endDate", "Start date must be on or before end date."],
  ["collectionStartDate", "collectionEndDate", "Collection start date must be on or before its end date."],
  ["expiryStartDate", "expiryEndDate", "Expiry start date must be on or before its end date."]
]);

const parsedInventoryReportSchema = validatedInventoryReportSchema.transform(({ collectionStartDate, collectionEndDate, expiryStartDate, expiryEndDate, startDate, endDate, ...query }) => ({
  ...query,
  ...(startDate ? { startDate: new Date(`${startDate}T00:00:00.000Z`) } : {}),
  ...(endDate ? { endDate: new Date(`${endDate}T23:59:59.999Z`) } : {}),
  ...(collectionStartDate ? { collectionStartDate: new Date(`${collectionStartDate}T00:00:00.000Z`) } : {}),
  ...(collectionEndDate ? { collectionEndDate: new Date(`${collectionEndDate}T23:59:59.999Z`) } : {}),
  ...(expiryStartDate ? { expiryStartDate: new Date(`${expiryStartDate}T00:00:00.000Z`) } : {}),
  ...(expiryEndDate ? { expiryEndDate: new Date(`${expiryEndDate}T23:59:59.999Z`) } : {})
}));

export function parseInventoryReportQuery(query) {
  return parsedInventoryReportSchema.safeParse(query);
}

export async function getInventoryReport(query, inventoryConfig) {
  const now = new Date();
  const expiryWarningEnd = new Date(now.getTime() + inventoryConfig.expiryWarningDays * 86400000);
  const match = {};
  if (query.bloodGroup) match.bloodGroup = query.bloodGroup;
  if (query.component) match.component = query.component;
  if (query.status) match.status = query.status;
  if (query.expiry === "EXPIRED") match.expiryDate = { $lte: now };
  if (query.expiry === "EXPIRING_SOON") match.expiryDate = { $gt: now, $lte: expiryWarningEnd };
  if (query.expiry === "NOT_EXPIRED") match.expiryDate = { $gt: now };
  const collectionRange = {
    startDate: query.collectionStartDate || query.startDate,
    endDate: query.collectionEndDate || query.endDate
  };
  if (collectionRange.startDate || collectionRange.endDate) match.collectionDate = rangeMatch("collectionDate", collectionRange).collectionDate;
  if (query.expiryStartDate || query.expiryEndDate) {
    const bounds = {
      ...(query.expiryStartDate ? { $gte: query.expiryStartDate } : {}),
      ...(query.expiryEndDate ? { $lte: query.expiryEndDate } : {})
    };
    match.$and = [...(match.$and || []), { expiryDate: bounds }];
  }
  if (query.search) {
    match.unitId = new RegExp(escapeSearch(query.search), "i");
  }

  const [inventory, totals, stockGroups, expiringUnits] = await Promise.all([
    aggregatePage(BloodUnit, [
      { $match: match },
      { $sort: { expiryDate: 1, unitId: 1, _id: 1 } },
      {
        $lookup: {
          from: Donation.collection.name,
          localField: "donation",
          foreignField: "_id",
          pipeline: [{ $project: { donationId: 1, donationDate: 1 } }],
          as: "donation"
        }
      },
      { $unwind: { path: "$donation", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 1,
          unitId: 1,
          bloodGroup: 1,
          component: 1,
          collectionDate: 1,
          expiryDate: 1,
          status: 1,
          storageLocation: 1,
          donationId: "$donation.donationId",
          donationDate: "$donation.donationDate"
        }
      }
    ], query),
    BloodUnit.aggregate([
      { $match: { ...match, status: { $in: ["AVAILABLE", "RESERVED", "ISSUED", "EXPIRED", "DISCARDED"] } } },
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ]),
    BloodUnit.aggregate([
      { $match: { expiryDate: { $gt: now }, status: { $in: ["AVAILABLE", "RESERVED"] } } },
      { $group: { _id: { bloodGroup: "$bloodGroup", component: "$component", status: "$status" }, count: { $sum: 1 } } },
      { $sort: { "_id.bloodGroup": 1, "_id.component": 1, "_id.status": 1 } }
    ]),
    BloodUnit.find({ status: "AVAILABLE", expiryDate: { $gt: now, $lte: expiryWarningEnd } })
      .select("unitId bloodGroup component expiryDate")
      .sort({ expiryDate: 1, unitId: 1 })
      .limit(100)
      .lean()
  ]);
  const byStatus = statusCounts(totals, ["AVAILABLE", "RESERVED", "ISSUED", "EXPIRED", "DISCARDED"]);
  const stockMap = new Map(stockGroups.map((row) => [
    `${row._id.bloodGroup}:${row._id.component}:${row._id.status}`,
    row.count
  ]));
  const byBloodGroupAndComponent = bloodGroups.flatMap((bloodGroup) => components.map((component) => ({
    bloodGroup,
    component,
    available: stockMap.get(`${bloodGroup}:${component}:AVAILABLE`) || 0,
    reserved: stockMap.get(`${bloodGroup}:${component}:RESERVED`) || 0
  })));
  const lowStock = byBloodGroupAndComponent
    .filter((stock) => stock.available < inventoryConfig.lowStockThreshold)
    .map((stock) => ({ ...stock, threshold: inventoryConfig.lowStockThreshold }));

  return {
    ...inventory,
    totals: byStatus,
    byBloodGroupAndComponent,
    lowStock,
    expiringUnits,
    thresholds: {
      lowStockUnits: inventoryConfig.lowStockThreshold,
      expiryWarningDays: inventoryConfig.expiryWarningDays
    }
  };
}

const reportStatusSchemas = {
  donations: z.enum(["ALL"]).optional(),
  screenings: z.enum(["PENDING", "IN_PROGRESS", "APPROVED", "REJECTED"]).optional(),
  requests: z.enum(["PENDING", "UNDER_REVIEW", "APPROVED", "REJECTED", "PARTIALLY_FULFILLED", "FULFILLED", "CANCELLED"]).optional(),
  allocations: z.enum(["RESERVING", "ACTIVE", "CANCELLING", "CANCELLED", "ISSUING", "PARTIALLY_ISSUED", "ISSUED"]).optional(),
  issues: z.enum(["ISSUING", "ISSUED", "FAILED"]).optional()
};

const eventReportSchemas = Object.fromEntries(Object.entries(reportStatusSchemas).map(([name, status]) => [
  name,
  reportQueryBaseSchema.extend({
    status,
    department: z.string().regex(/^[a-f\d]{24}$/i).optional()
  })
]));

export function parseEventReportQuery(name, query) {
  return eventReportSchemas[name]?.safeParse(query) || { success: false, error: new Error("Unsupported report type.") };
}

function eventDateMatch(query, field) {
  const { startDate, endDate } = query;
  return rangeMatch(field, {
    ...(startDate ? { startDate: new Date(`${startDate}T00:00:00.000Z`) } : {}),
    ...(endDate ? { endDate: new Date(`${endDate}T23:59:59.999Z`) } : {})
  });
}

function searchMatch(search, fields) {
  if (!search) return {};
  const pattern = new RegExp(escapeSearch(search), "i");
  return { $or: fields.map((field) => ({ [field]: pattern })) };
}

function reportStatusMatch(query, field = "status") {
  return query.status && query.status !== "ALL" ? { [field]: query.status } : {};
}

function donorSafeLookup(from, localField = "donor") {
  return {
    $lookup: {
      from,
      localField,
      foreignField: "_id",
      pipeline: [{ $project: { donorId: 1, bloodGroup: 1 } }],
      as: "donor"
    }
  };
}

export async function getDonationReport(query) {
  const match = {
    ...eventDateMatch(query, "donationDate"),
    ...searchMatch(query.search, ["donationId"])
  };
  const result = await aggregatePage(Donation, [
    { $match: match },
    { $sort: { donationDate: -1, _id: -1 } },
    donorSafeLookup(Donor.collection.name),
    { $unwind: { path: "$donor", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: Screening.collection.name,
        localField: "screening",
        foreignField: "_id",
        pipeline: [{ $project: { screeningId: 1, status: 1 } }],
        as: "screening"
      }
    },
    { $unwind: { path: "$screening", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 1,
        donationId: 1,
        donationDate: 1,
        donor: 1,
        screening: 1
      }
    }
  ], query);
  return result;
}

export async function getScreeningReport(query) {
  const match = {
    ...eventDateMatch(query, "createdAt"),
    ...reportStatusMatch(query),
    ...searchMatch(query.search, ["screeningId"])
  };
  return aggregatePage(Screening, [
    { $match: match },
    { $sort: { createdAt: -1, _id: -1 } },
    { $lookup: { from: Donor.collection.name, localField: "donor", foreignField: "_id", pipeline: [{ $project: { donorId: 1, bloodGroup: 1 } }], as: "donor" } },
    { $unwind: { path: "$donor", preserveNullAndEmptyArrays: true } },
    { $project: { _id: 1, screeningId: 1, status: 1, createdAt: 1, reviewedAt: 1, donor: 1 } }
  ], query);
}

export async function getRequestReport(query, user) {
  const departmentId = user.role === "DEPARTMENT_STAFF"
    ? user.department
    : query.department ? new mongoose.Types.ObjectId(query.department) : null;
  if (user.role === "DEPARTMENT_STAFF" && !departmentId) {
    return { items: [], pagination: { page: query.page, limit: query.limit, total: 0, pages: 0 } };
  }
  const match = {
    ...eventDateMatch(query, "createdAt"),
    ...reportStatusMatch(query),
    ...(departmentId ? { department: departmentId } : {}),
    ...searchMatch(query.search, ["requestRef"])
  };
  return aggregatePage(BloodRequest, [
    { $match: match },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $lookup: {
        from: Department.collection.name,
        localField: "department",
        foreignField: "_id",
        pipeline: [{ $project: { name: 1, code: 1 } }],
        as: "department"
      }
    },
    { $unwind: { path: "$department", preserveNullAndEmptyArrays: true } },
    {
      $project: {
        _id: 1,
        requestRef: 1,
        department: 1,
        requestedBloodGroup: 1,
        component: 1,
        requestedQuantity: 1,
        allocatedQuantity: 1,
        issuedQuantity: 1,
        urgency: 1,
        status: 1,
        rejectionReason: 1,
        createdAt: 1,
        updatedAt: 1,
        history: { $slice: ["$history", -10] }
      }
    }
  ], query);
}

export async function getAllocationReport(query) {
  const departmentId = query.department ? new mongoose.Types.ObjectId(query.department) : null;
  const match = {
    ...eventDateMatch(query, "createdAt"),
    ...reportStatusMatch(query),
    ...(departmentId ? { "request.department": departmentId } : {}),
    ...searchMatch(query.search, ["allocationRef"])
  };
  return aggregatePage(Allocation, [
    ...(departmentId ? [
      { $lookup: { from: BloodRequest.collection.name, localField: "request", foreignField: "_id", as: "request" } },
      { $unwind: "$request" }
    ] : []),
    { $match: match },
    { $sort: { createdAt: -1, _id: -1 } },
    {
      $lookup: {
        from: BloodRequest.collection.name,
        localField: "request",
        foreignField: "_id",
        pipeline: [
          { $lookup: { from: Department.collection.name, localField: "department", foreignField: "_id", pipeline: [{ $project: { name: 1, code: 1 } }], as: "department" } },
          { $unwind: { path: "$department", preserveNullAndEmptyArrays: true } },
          { $project: { requestRef: 1, department: 1, status: 1 } }
        ],
        as: "request"
      }
    },
    { $unwind: { path: "$request", preserveNullAndEmptyArrays: true } },
    { $lookup: { from: BloodUnit.collection.name, localField: "units", foreignField: "_id", pipeline: [{ $project: { unitId: 1, status: 1, bloodGroup: 1, component: 1 } }], as: "units" } },
    { $project: { _id: 1, allocationRef: 1, request: 1, units: 1, quantity: 1, status: 1, allocatedBy: 1, cancelledBy: 1, cancelledAt: 1, createdAt: 1, history: { $slice: ["$history", -10] } } }
  ], query);
}

export async function getIssueReport(query) {
  const departmentId = query.department ? new mongoose.Types.ObjectId(query.department) : null;
  const match = {
    ...eventDateMatch(query, "issuedAt"),
    ...reportStatusMatch(query),
    ...searchMatch(query.search, ["issueRef", "issueReference"])
  };
  return aggregatePage(BloodIssue, [
    ...(departmentId ? [
      { $lookup: { from: BloodRequest.collection.name, localField: "request", foreignField: "_id", as: "request" } },
      { $unwind: "$request" },
      { $match: { "request.department": departmentId } }
    ] : []),
    { $match: match },
    { $sort: { issuedAt: -1, _id: -1 } },
    {
      $lookup: {
        from: BloodRequest.collection.name,
        localField: "request",
        foreignField: "_id",
        pipeline: [
          { $lookup: { from: Department.collection.name, localField: "department", foreignField: "_id", pipeline: [{ $project: { name: 1, code: 1 } }], as: "department" } },
          { $unwind: { path: "$department", preserveNullAndEmptyArrays: true } },
          { $project: { requestRef: 1, department: 1, requestedBloodGroup: 1, component: 1, requestedQuantity: 1, status: 1 } }
        ],
        as: "request"
      }
    },
    { $unwind: { path: "$request", preserveNullAndEmptyArrays: true } },
    { $lookup: { from: Allocation.collection.name, localField: "allocation", foreignField: "_id", pipeline: [{ $project: { allocationRef: 1, status: 1 } }], as: "allocation" } },
    { $unwind: { path: "$allocation", preserveNullAndEmptyArrays: true } },
    { $lookup: { from: BloodUnit.collection.name, localField: "units", foreignField: "_id", pipeline: [{ $project: { unitId: 1, bloodGroup: 1, component: 1, status: 1 } }], as: "units" } },
    {
      $project: {
        _id: 1,
        issueRef: 1,
        issueReference: 1,
        request: 1,
        allocation: 1,
        units: 1,
        quantity: 1,
        authorizedBy: 1,
        clinicalAuthorizationReference: 1,
        compatibilityDecisionReference: 1,
        issuedBy: 1,
        issuedAt: 1,
        status: 1,
        history: { $slice: ["$history", -10] }
      }
    }
  ], query);
}

export async function aggregatePage(model, pipeline, { page, limit }) {
  const [result = { items: [], metadata: [] }] = await model.aggregate([
    ...pipeline,
    {
      $facet: {
        items: [{ $skip: (page - 1) * limit }, { $limit: limit }],
        metadata: [{ $count: "total" }]
      }
    }
  ]);
  const total = result.metadata[0]?.total || 0;
  return {
    items: result.items,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  };
}

import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { connectDatabase } from "../config/db.js";
import { AuditLog } from "../models/AuditLog.js";
import { Allocation } from "../models/Allocation.js";
import { BloodUnit } from "../models/BloodUnit.js";
import { BloodIssue } from "../models/BloodIssue.js";
import { BloodRequest } from "../models/BloodRequest.js";
import { Department } from "../models/Department.js";
import { Donation } from "../models/Donation.js";
import { Donor } from "../models/Donor.js";
import { RevokedToken } from "../models/RevokedToken.js";
import { Screening } from "../models/Screening.js";
import { User } from "../models/User.js";
import { runSeed } from "../seed.js";
import { reconcileExpired } from "../controllers/inventory.js";

const databaseName = "blood_bank_sprint6_test";
const enabled = process.env.MONGODB_INTEGRATION_TEST === "1";
const integration = describe.skipIf(!enabled);

integration("Mongoose and MongoDB integration", () => {
  const suffix = randomUUID();
  const identifiers = [`migration-admin-${suffix}`, `migration-staff-${suffix}`, `migration-department-${suffix}`, `migration-department-two-${suffix}`];
  const departmentCode = `MIG-${suffix.slice(0, 8).toUpperCase()}`;
  const directDepartmentCode = `CRUD-${suffix.slice(0, 8).toUpperCase()}`;
  const secondDepartmentCode = `REQ-${suffix.slice(0, 8).toUpperCase()}`;
  const userIds = [];
  const departmentIds = [];
  const donorIds = [];
  const screeningIds = [];
  const donationIds = [];
  const bloodUnitIds = [];
  const bloodRequestIds = [];
  const previousJwtSecret = process.env.JWT_SECRET;
  let app;
  let adminId;
  let mongoVersion;

  beforeAll(async () => {
    const uri = process.env.MONGODB_URI;
    if (!uri || new URL(uri).pathname.replace(/^\//, "") !== databaseName) {
      throw new Error(`MONGODB_URI must target the dedicated ${databaseName} database.`);
    }

    process.env.JWT_SECRET = "8a34f0961bd12c77e9a43f5c2d7b6e108c54a21f96b3d8704a1ef5c29d7b630e";
    await connectDatabase(uri);
    await Promise.all([User.init(), Department.init(), Donor.init(), Screening.init(), Donation.init(), BloodUnit.init(), BloodRequest.init(), Allocation.init(), BloodIssue.init()]);
    const buildInfo = await mongoose.connection.db.admin().command({ buildInfo: 1 });
    mongoVersion = buildInfo.version;
    app = createApp();
  }, 30000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await AuditLog.deleteMany({
        $or: [
          { actor: { $in: userIds } },
          { targetId: { $in: [...identifiers, ...bloodUnitIds] } },
          { targetType: "BLOOD_REQUEST", targetId: { $in: bloodRequestIds } }
        ]
      });
      for (const id of userIds) await User.deleteOne({ _id: id });
      for (const id of departmentIds) await Department.deleteOne({ _id: id });
      for (const id of donorIds) await Donor.deleteOne({ _id: id });
      for (const id of screeningIds) await Screening.deleteOne({ _id: id });
      for (const id of donationIds) await Donation.deleteOne({ _id: id });
      await BloodIssue.deleteMany({ request: { $in: bloodRequestIds } });
      await Allocation.deleteMany({ request: { $in: bloodRequestIds } });
      for (const id of bloodUnitIds) await BloodUnit.deleteOne({ _id: id });
      for (const id of bloodRequestIds) await BloodRequest.deleteOne({ _id: id });
      await mongoose.disconnect();
    }

    if (previousJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousJwtSecret;
  });

  it("verifies MongoDB version, CRUD, model validation, authentication, and admin APIs", async () => {
    expect(mongoVersion).toMatch(/^\d+\.\d+\.\d+/);
    console.log(`MongoDB server version: ${mongoVersion}`);

    const admin = await User.create({
      name: "Synthetic Migration Admin",
      identifier: identifiers[0],
      passwordHash: await bcrypt.hash("MigrationAdminPass123", 4),
      role: "ADMIN"
    });
    adminId = admin._id;
    userIds.push(admin._id);

    const login = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: identifiers[0], password: "MigrationAdminPass123" });
    expect(login.status).toBe(200);
    const adminToken = login.body.data.token;

    const userList = await request(app)
      .get("/api/v1/users")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(userList.status).toBe(200);
    expect(userList.body.data.some((user) => user.identifier === identifiers[0])).toBe(true);

    const department = await request(app)
      .post("/api/v1/departments")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ name: "Synthetic Migration Department", code: departmentCode });
    expect(department.status).toBe(201);
    departmentIds.push(department.body.data._id);

    const departmentList = await request(app)
      .get("/api/v1/departments")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(departmentList.status).toBe(200);
    expect(departmentList.body.data.some((item) => item.code === departmentCode)).toBe(true);

    const staff = await request(app)
      .post("/api/v1/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Synthetic Migration Staff",
        identifier: identifiers[1],
        password: "MigrationStaffPass123",
        role: "BLOOD_BANK_STAFF"
      });
    expect(staff.status).toBe(201);
    const staffId = staff.body.data._id;
    userIds.push(staffId);
    const staffLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: identifiers[1], password: "MigrationStaffPass123" });
    expect(staffLogin.status).toBe(200);

    const departmentUser = await request(app)
      .post("/api/v1/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Synthetic Migration Department User",
        identifier: identifiers[2],
        password: "MigrationDepartmentPass123",
        role: "DEPARTMENT_STAFF",
        department: department.body.data._id
      });
    expect(departmentUser.status).toBe(201);
    userIds.push(departmentUser.body.data._id);
    const departmentLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: identifiers[2], password: "MigrationDepartmentPass123" });
    expect(departmentLogin.status).toBe(200);
    const departmentDonorAccess = await request(app)
      .get("/api/v1/donors")
      .set("Authorization", `Bearer ${departmentLogin.body.data.token}`);
    const departmentScreeningAccess = await request(app)
      .get("/api/v1/screenings")
      .set("Authorization", `Bearer ${departmentLogin.body.data.token}`);
    expect(departmentDonorAccess.status).toBe(403);
    expect(departmentScreeningAccess.status).toBe(403);
    const adminDashboard = await request(app)
      .get("/api/v1/analytics/admin/dashboard")
      .query({ startDate: "2000-01-01", endDate: "2000-01-31" })
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminDashboard.status).toBe(200);
    expect(adminDashboard.body.data.totals.donors).toBe(0);
    expect(adminDashboard.body.data.totals.requests.pending).toBe(0);
    expect(adminDashboard.body.data.totals.inventoryUnits).toBe(0);
    expect(adminDashboard.body.data.recentActivity.every((item) => !("ipAddress" in item) && !("metadata" in item))).toBe(true);

    const staffDashboard = await request(app)
      .get("/api/v1/analytics/staff/dashboard")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(staffDashboard.status).toBe(200);
    expect(staffDashboard.body.data.donorRegistrations).toBe(0);
    expect(staffDashboard.body.data.pendingDepartmentRequests).toBe(0);
    expect(staffDashboard.body.data.thresholds).toEqual({ lowStockUnits: 5, expiryWarningDays: 30 });
    expect(staffDashboard.body.data.lowStock).toContainEqual({ bloodGroup: "A+", component: "WHOLE_BLOOD", count: 0, threshold: 5 });

    const invalidDashboardRange = await request(app)
      .get("/api/v1/analytics/admin/dashboard")
      .query({ startDate: "2026-12-31", endDate: "2026-12-01" })
      .set("Authorization", `Bearer ${adminToken}`);
    expect(invalidDashboardRange.status).toBe(400);

    const forbiddenAdminDashboard = await request(app)
      .get("/api/v1/analytics/admin/dashboard")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    const forbiddenStaffDashboard = await request(app)
      .get("/api/v1/analytics/staff/dashboard")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(forbiddenAdminDashboard.status).toBe(403);
    expect(forbiddenStaffDashboard.status).toBe(403);
    const emptyDepartmentDashboard = await request(app)
      .get("/api/v1/analytics/department/dashboard")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(emptyDepartmentDashboard.status).toBe(403);
    const departmentDashboard = await request(app)
      .get("/api/v1/analytics/department/dashboard")
      .query({ startDate: "2000-01-01", endDate: "2000-01-31" })
      .set("Authorization", `Bearer ${departmentLogin.body.data.token}`);
    expect(departmentDashboard.status).toBe(200);
    expect(departmentDashboard.body.data.totals).toEqual({
      requests: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
      partiallyFulfilled: 0,
      fulfilled: 0
    });
    expect(departmentDashboard.body.data.recentActivity).toEqual([]);

    const requestPayload = {
      requestedBloodGroup: "O+",
      component: "PACKED_RED_CELLS",
      requestedQuantity: 2,
      urgency: "URGENT",
      clinicalReference: `Synthetic case ${suffix}`,
      department: new mongoose.Types.ObjectId().toString()
    };
    const createdRequest = await request(app)
      .post("/api/v1/requests")
      .set("Authorization", `Bearer ${departmentLogin.body.data.token}`)
      .send(requestPayload);
    expect(createdRequest.status).toBe(201);
    expect(createdRequest.body.data.department).toBe(department.body.data._id);
    expect(createdRequest.body.data.requestedBy).toBe(departmentUser.body.data._id);
    expect(createdRequest.body.data.status).toBe("PENDING");
    expect(createdRequest.body.data.history).toHaveLength(1);
    bloodRequestIds.push(createdRequest.body.data._id);
    const departmentRequestReport = await request(app)
      .get("/api/v1/analytics/reports/requests")
      .query({ search: createdRequest.body.data.requestRef, page: 1, limit: 5 })
      .set("Authorization", `Bearer ${departmentLogin.body.data.token}`);
    expect(departmentRequestReport.status).toBe(200);
    expect(departmentRequestReport.body.data.items).toHaveLength(1);
    expect(departmentRequestReport.body.data.items[0].requestRef).toBe(createdRequest.body.data.requestRef);
    expect(departmentRequestReport.body.data.items[0].clinicalReference).toBeUndefined();
    const populatedDepartmentDashboard = await request(app)
      .get("/api/v1/analytics/department/dashboard")
      .set("Authorization", `Bearer ${departmentLogin.body.data.token}`);
    expect(populatedDepartmentDashboard.status).toBe(200);
    expect(populatedDepartmentDashboard.body.data.totals).toMatchObject({ requests: 1, pending: 1 });
    expect(populatedDepartmentDashboard.body.data.recentActivity).toHaveLength(1);
    expect(populatedDepartmentDashboard.body.data.recentActivity[0].requestRef).toBe(createdRequest.body.data.requestRef);
    expect(populatedDepartmentDashboard.body.data.recentActivity[0]).not.toHaveProperty("clinicalReference");
    const populatedStaffDashboard = await request(app)
      .get("/api/v1/analytics/staff/dashboard")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(populatedStaffDashboard.status).toBe(200);
    expect(populatedStaffDashboard.body.data.pendingDepartmentRequests).toBe(1);

    const invalidRequest = await request(app)
      .post("/api/v1/requests")
      .set("Authorization", `Bearer ${departmentLogin.body.data.token}`)
      .send({ ...requestPayload, requestedBloodGroup: "X", requestedQuantity: 0 });
    expect(invalidRequest.status).toBe(400);

    const myRequests = await request(app)
      .get("/api/v1/requests/mine")
      .query({ page: 1, limit: 1 })
      .set("Authorization", `Bearer ${departmentLogin.body.data.token}`);
    expect(myRequests.status).toBe(200);
    expect(myRequests.body.data.items.map((item) => item._id)).toContain(createdRequest.body.data._id);
    expect(myRequests.body.data.pagination.total).toBe(1);

    const ownRequest = await request(app)
      .get(`/api/v1/requests/mine/${createdRequest.body.data._id}`)
      .set("Authorization", `Bearer ${departmentLogin.body.data.token}`);
    expect(ownRequest.status).toBe(200);
    expect(ownRequest.body.data.history[0].action).toBe("REQUEST_CREATED");

    const otherDepartment = await Department.create({ name: "Synthetic Other Department", code: secondDepartmentCode });
    departmentIds.push(otherDepartment._id);
    const secondDepartmentUser = await request(app)
      .post("/api/v1/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Synthetic Other Department User",
        identifier: identifiers[3],
        password: "MigrationDepartmentTwoPass123",
        role: "DEPARTMENT_STAFF",
        department: otherDepartment.id
      });
    expect(secondDepartmentUser.status).toBe(201);
    userIds.push(secondDepartmentUser.body.data._id);
    const otherRequest = await BloodRequest.create({
      requestRef: `REQ-${randomUUID()}`,
      department: otherDepartment._id,
      requestedBloodGroup: "A+",
      component: "PLATELETS",
      requestedQuantity: 1,
      urgency: "ROUTINE",
      clinicalReference: "Synthetic other department case",
      requestedBy: secondDepartmentUser.body.data._id
    });
    bloodRequestIds.push(otherRequest._id);
    const departmentIsolation = await request(app)
      .get(`/api/v1/requests/mine/${otherRequest.id}`)
      .set("Authorization", `Bearer ${departmentLogin.body.data.token}`);
    expect(departmentIsolation.status).toBe(404);
    const secondDepartmentLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: identifiers[3], password: "MigrationDepartmentTwoPass123" });
    expect(secondDepartmentLogin.status).toBe(200);
    const secondDepartmentDashboard = await request(app)
      .get("/api/v1/analytics/department/dashboard")
      .set("Authorization", `Bearer ${secondDepartmentLogin.body.data.token}`);
    expect(secondDepartmentDashboard.status).toBe(200);
    expect(secondDepartmentDashboard.body.data.totals.requests).toBe(1);
    expect(secondDepartmentDashboard.body.data.recentActivity[0].requestRef).toBe(otherRequest.requestRef);
    const secondDepartmentRequestReport = await request(app)
      .get("/api/v1/analytics/reports/requests")
      .query({ page: 1, limit: 5 })
      .set("Authorization", `Bearer ${secondDepartmentLogin.body.data.token}`);
    expect(secondDepartmentRequestReport.status).toBe(200);
    expect(secondDepartmentRequestReport.body.data.items.map((item) => item.requestRef)).toEqual([otherRequest.requestRef]);
    expect(secondDepartmentRequestReport.body.data.items.map((item) => item.requestRef)).not.toContain(createdRequest.body.data.requestRef);
    expect(secondDepartmentRequestReport.body.data.pagination.total).toBe(1);
    const departmentReportForbidden = await request(app)
      .get("/api/v1/analytics/reports/issues")
      .set("Authorization", `Bearer ${secondDepartmentLogin.body.data.token}`);
    expect(departmentReportForbidden.status).toBe(403);
    const missingDepartmentDashboardUser = await request(app)
      .post("/api/v1/users")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Synthetic Unassigned Department User",
        identifier: `unassigned-${suffix}`,
        password: "UnassignedDepartmentPass123",
        role: "DEPARTMENT_STAFF"
      });
    expect(missingDepartmentDashboardUser.status).toBe(201);
    userIds.push(missingDepartmentDashboardUser.body.data._id);
    const unassignedLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: `unassigned-${suffix}`, password: "UnassignedDepartmentPass123" });
    expect(unassignedLogin.status).toBe(200);
    const unassignedDashboard = await request(app)
      .get("/api/v1/analytics/department/dashboard")
      .set("Authorization", `Bearer ${unassignedLogin.body.data.token}`);
    expect(unassignedDashboard.status).toBe(200);
    expect(unassignedDashboard.body.data.totals.requests).toBe(0);
    const rejectedRequest = await request(app)
      .post(`/api/v1/requests/${otherRequest.id}/review`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ decision: "REJECTED", rejectionReason: "No available supply for this request." });
    expect(rejectedRequest.status).toBe(200);
    expect(rejectedRequest.body.data.status).toBe("REJECTED");
    expect(rejectedRequest.body.data.rejectionReason).toBe("No available supply for this request.");
    expect(rejectedRequest.body.data.reviewedBy).toBe(staff.body.data._id);

    const storedStaff = await User.findById(staffId).select("+passwordHash");
    expect(storedStaff.passwordHash).not.toBe("MigrationStaffPass123");
    expect(await bcrypt.compare("MigrationStaffPass123", storedStaff.passwordHash)).toBe(true);

    const unauthorizedRequestCreate = await request(app)
      .post("/api/v1/requests")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send(requestPayload);
    const unauthorizedDepartmentList = await request(app)
      .get("/api/v1/requests/mine")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(unauthorizedRequestCreate.status).toBe(403);
    expect(unauthorizedDepartmentList.status).toBe(403);
    const staffRequestList = await request(app)
      .get("/api/v1/requests")
      .query({ status: "PENDING", search: suffix, page: 1, limit: 1 })
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(staffRequestList.status).toBe(200);
    expect(staffRequestList.body.data.items[0]._id).toBe(createdRequest.body.data._id);
    expect(staffRequestList.body.data.pagination).toMatchObject({ page: 1, limit: 1, total: 1, pages: 1 });
    const staffRequestDetail = await request(app)
      .get(`/api/v1/requests/${createdRequest.body.data._id}`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(staffRequestDetail.status).toBe(200);
    expect(staffRequestDetail.body.data.department.code).toBe(departmentCode);
    const invalidRejection = await request(app)
      .post(`/api/v1/requests/${createdRequest.body.data._id}/review`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ decision: "REJECTED" });
    expect(invalidRejection.status).toBe(400);
    const simultaneousReviews = await Promise.all([
      request(app)
        .post(`/api/v1/requests/${createdRequest.body.data._id}/review`)
        .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
        .send({ decision: "APPROVED" }),
      request(app)
        .post(`/api/v1/requests/${createdRequest.body.data._id}/review`)
        .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
        .send({ decision: "APPROVED" })
    ]);
    expect(simultaneousReviews.map((response) => response.status).sort()).toEqual([200, 409]);
    const approvedRequest = await BloodRequest.findById(createdRequest.body.data._id);
    expect(approvedRequest.status).toBe("APPROVED");
    expect(approvedRequest.reviewedBy.toString()).toBe(staff.body.data._id);
    expect(approvedRequest.reviewedAt).toBeInstanceOf(Date);
    expect(approvedRequest.history.at(-1).action).toBe("REQUEST_APPROVED");
    const adminRequestList = await request(app)
      .get("/api/v1/requests")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminRequestList.status).toBe(200);
    const adminReview = await request(app)
      .post(`/api/v1/requests/${createdRequest.body.data._id}/review`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ decision: "APPROVED" });
    expect(adminReview.status).toBe(403);
    const departmentReview = await request(app)
      .post(`/api/v1/requests/${createdRequest.body.data._id}/review`)
      .set("Authorization", `Bearer ${departmentLogin.body.data.token}`)
      .send({ decision: "APPROVED" });
    expect(departmentReview.status).toBe(403);
    const forbidden = await request(app)
      .get("/api/v1/users")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(forbidden.status).toBe(403);

    const donorPayload = {
      donorId: `SYN-${suffix.slice(0, 10).toUpperCase()}`,
      fullName: "Synthetic Blood Donor",
      age: 24,
      contactNumber: "555-0101",
      bloodGroup: "O+"
    };
    const donorCreate = await request(app)
      .post("/api/v1/donors")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send(donorPayload);
    expect(donorCreate.status).toBe(201);
    const donorId = donorCreate.body.data._id;
    donorIds.push(donorId);
    expect((await Donor.findById(donorId)).donorId).toBe(donorPayload.donorId);

    const donorList = await request(app)
      .get("/api/v1/donors")
      .query({ search: "synthetic blood", bloodGroup: "O+", page: 1, limit: 1 })
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(donorList.status).toBe(200);
    expect(donorList.body.data.items[0].donorId).toBe(donorPayload.donorId);
    expect(donorList.body.data.pagination.total).toBe(1);

    const donorProfile = await request(app)
      .get(`/api/v1/donors/${donorId}`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(donorProfile.status).toBe(200);
    expect(donorProfile.body.data.fullName).toBe(donorPayload.fullName);

    const donorUpdate = await request(app)
      .patch(`/api/v1/donors/${donorId}`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ contactNumber: "555-0102" });
    expect(donorUpdate.status).toBe(200);
    expect((await Donor.findById(donorId)).contactNumber).toBe("555-0102");

    const invalidDonor = await request(app)
      .post("/api/v1/donors")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ ...donorPayload, donorId: `BAD-${suffix.slice(0, 8)}`, bloodGroup: "X" });
    expect(invalidDonor.status).toBe(400);

    const duplicateDonor = await request(app)
      .post("/api/v1/donors")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send(donorPayload);
    expect(duplicateDonor.status).toBe(409);

    const adminDonorList = await request(app)
      .get("/api/v1/donors")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminDonorList.status).toBe(403);
    const unauthenticatedDonorList = await request(app).get("/api/v1/donors");
    expect(unauthenticatedDonorList.status).toBe(401);

    const screeningResponse = await request(app)
      .post("/api/v1/screenings")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ donorId });
    expect(screeningResponse.status).toBe(201);
    const screeningId = screeningResponse.body.data._id;
    screeningIds.push(screeningId);
    expect((await Screening.findById(screeningId)).status).toBe("PENDING");
    const screeningReport = await request(app)
      .get("/api/v1/analytics/reports/screenings")
      .query({ status: "PENDING", search: screeningResponse.body.data.screeningId, startDate: new Date().toISOString().slice(0, 10), endDate: new Date().toISOString().slice(0, 10) })
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(screeningReport.status).toBe(200);
    expect(screeningReport.body.data.items[0].screeningId).toBe(screeningResponse.body.data.screeningId);
    expect(screeningReport.body.data.items[0].donor).toEqual({ _id: donorId, donorId: donorPayload.donorId, bloodGroup: "O+" });

    const pendingDonation = await request(app)
      .post("/api/v1/screenings/donations")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ donorId, screeningId, donationDate: new Date().toISOString() });
    expect(pendingDonation.status).toBe(409);

    const progress = await request(app)
      .patch(`/api/v1/screenings/${screeningId}/progress`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ notes: "Synthetic screening in progress" });
    expect(progress.status).toBe(200);
    expect(progress.body.data.status).toBe("IN_PROGRESS");

    const reviewed = await request(app)
      .post(`/api/v1/screenings/${screeningId}/review`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ decision: "APPROVED", notes: "Synthetic authorized review" });
    expect(reviewed.status).toBe(200);
    expect(reviewed.body.data.status).toBe("APPROVED");
    expect(reviewed.body.data.reviewedBy).toBe(staffId);
    expect(reviewed.body.data.reviewedAt).toBeTruthy();

    const donationResponse = await request(app)
      .post("/api/v1/screenings/donations")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ donorId, screeningId, donationDate: new Date().toISOString() });
    expect(donationResponse.status).toBe(201);
    const donationId = donationResponse.body.data._id;
    donationIds.push(donationId);
    expect((await Donation.findById(donationId)).donor.toString()).toBe(donorId);
    const donationReport = await request(app)
      .get("/api/v1/analytics/reports/donations")
      .query({ search: donationResponse.body.data.donationId, page: 1, limit: 1 })
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(donationReport.status).toBe(200);
    expect(donationReport.body.data.items[0].donationId).toBe(donationResponse.body.data.donationId);
    expect(donationReport.body.data.items[0].donor).not.toHaveProperty("fullName");
    expect(donationReport.body.data.items[0].donor).not.toHaveProperty("contactNumber");
    const screeningDetail = await request(app)
      .get(`/api/v1/screenings/${screeningId}`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(screeningDetail.body.data.donation.donationId).toBe(donationResponse.body.data.donationId);

    const duplicateDonation = await request(app)
      .post("/api/v1/screenings/donations")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ donorId, screeningId, donationDate: new Date().toISOString() });
    expect(duplicateDonation.status).toBe(409);

    const donorHistory = await request(app)
      .get(`/api/v1/donors/${donorId}/history`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(donorHistory.status).toBe(200);
    expect(donorHistory.body.data.screenings[0].status).toBe("APPROVED");
    expect(donorHistory.body.data.donations[0].donationId).toBe(donationResponse.body.data.donationId);

    const adminScreenings = await request(app)
      .get("/api/v1/screenings")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminScreenings.status).toBe(403);

    const inventoryDates = {
      collectionDate: new Date(Date.now() - 86400000).toISOString(),
      expiryDate: new Date(Date.now() + 5 * 86400000).toISOString()
    };
    const unitPayload = {
      unitId: `UNIT-${suffix.slice(0, 10).toUpperCase()}`,
      donationId,
      component: "PACKED_RED_CELLS",
      ...inventoryDates,
      storageLocation: "Synthetic fridge A"
    };
    const unitCreate = await request(app)
      .post("/api/v1/inventory")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send(unitPayload);
    expect(unitCreate.status).toBe(201);
    const unitObjectId = unitCreate.body.data._id;
    bloodUnitIds.push(unitObjectId);
    expect(unitCreate.body.data.status).toBe("AVAILABLE");
    expect(unitCreate.body.data.donor).toBe(donorId);
    expect((await BloodUnit.findById(unitObjectId)).createdBy.toString()).toBe(staffId);

    const allocationUnits = [];
    for (const suffixPart of ["A", "B"]) {
      const response = await request(app)
        .post("/api/v1/inventory")
        .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
        .send({ ...unitPayload, unitId: `ALLOC-${suffixPart}-${suffix.slice(0, 8).toUpperCase()}` });
      expect(response.status).toBe(201);
      allocationUnits.push(response.body.data._id);
      bloodUnitIds.push(response.body.data._id);
    }

    const competingRequest = await BloodRequest.create({
      requestRef: `REQ-${randomUUID()}`,
      department: department.body.data._id,
      requestedBloodGroup: "O+",
      component: "PACKED_RED_CELLS",
      requestedQuantity: 1,
      urgency: "ROUTINE",
      clinicalReference: "Synthetic concurrent allocation",
      status: "APPROVED",
      requestedBy: departmentUser.body.data._id,
      reviewedBy: staffId,
      reviewedAt: new Date()
    });
    bloodRequestIds.push(competingRequest._id);
    const concurrentAllocations = await Promise.all([
      request(app)
        .post("/api/v1/allocations")
        .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
        .send({ requestId: createdRequest.body.data._id, unitIds: [allocationUnits[0]] }),
      request(app)
        .post("/api/v1/allocations")
        .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
        .send({ requestId: competingRequest.id, unitIds: [allocationUnits[0]] })
    ]);
    expect(concurrentAllocations.map((response) => response.status).sort()).toEqual([201, 409]);
    const temporaryAllocation = concurrentAllocations.find((response) => response.status === 201).body.data;
    expect((await BloodUnit.findById(allocationUnits[0])).allocation.toString()).toBe(temporaryAllocation._id);
    const cancelledAllocation = await request(app)
      .post(`/api/v1/allocations/${temporaryAllocation._id}/cancel`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(cancelledAllocation.status).toBe(200);
    expect(cancelledAllocation.body.data.status).toBe("CANCELLED");
    const allocationRequest = await BloodRequest.findById(temporaryAllocation.request);
    expect(allocationRequest.allocatedQuantity).toBe(0);
    expect((await BloodUnit.findById(allocationUnits[0])).status).toBe("AVAILABLE");

    const allocationResponse = await request(app)
      .post("/api/v1/allocations")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ requestId: createdRequest.body.data._id, unitIds: allocationUnits });
    expect(allocationResponse.status).toBe(201);
    expect(allocationResponse.body.data.status).toBe("ACTIVE");
    expect(allocationResponse.body.data.quantity).toBe(2);
    const allocationReport = await request(app)
      .get("/api/v1/analytics/reports/allocations")
      .query({ search: allocationResponse.body.data.allocationRef, department: department.body.data._id, page: 1, limit: 1 })
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(allocationReport.status).toBe(200);
    expect(allocationReport.body.data.items[0].allocationRef).toBe(allocationResponse.body.data.allocationRef);
    expect(allocationReport.body.data.items[0].history.some((entry) => entry.action === "ALLOCATION_CREATED")).toBe(true);
    for (const unitId of allocationUnits) {
      const unit = await BloodUnit.findById(unitId);
      expect(unit.status).toBe("RESERVED");
      expect(unit.allocation.toString()).toBe(allocationResponse.body.data._id);
      expect(unit.history.at(-1)).toMatchObject({ fromStatus: "AVAILABLE", toStatus: "RESERVED" });
    }
    expect((await BloodRequest.findById(createdRequest.body.data._id)).allocatedQuantity).toBe(2);
    const duplicateUnitSelection = await request(app)
      .post("/api/v1/allocations")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ requestId: createdRequest.body.data._id, unitIds: [allocationUnits[0], allocationUnits[0]] });
    expect(duplicateUnitSelection.status).toBe(400);
    const overAllocation = await request(app)
      .post("/api/v1/allocations")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ requestId: createdRequest.body.data._id, unitIds: [unitObjectId] });
    expect(overAllocation.status).toBe(409);
    const unavailableAllocation = await request(app)
      .post("/api/v1/allocations")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ requestId: competingRequest.id, unitIds: [allocationUnits[0]] });
    expect(unavailableAllocation.status).toBe(409);
    const departmentAllocation = await request(app)
      .post("/api/v1/allocations")
      .set("Authorization", `Bearer ${departmentLogin.body.data.token}`)
      .send({ requestId: createdRequest.body.data._id, unitIds: [unitObjectId] });
    expect(departmentAllocation.status).toBe(403);
    const directAllocatedUnitChange = await request(app)
      .post(`/api/v1/inventory/${allocationUnits[0]}/status`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ status: "AVAILABLE" });
    expect(directAllocatedUnitChange.status).toBe(409);
    const allocationList = await request(app)
      .get("/api/v1/allocations")
      .query({ requestId: createdRequest.body.data._id, status: "ACTIVE" })
      .set("Authorization", `Bearer ${adminToken}`);
    expect(allocationList.status).toBe(200);
    expect(allocationList.body.data.items.some((item) => item._id === allocationResponse.body.data._id)).toBe(true);

    const issuePayload = {
      allocationId: allocationResponse.body.data._id,
      unitIds: [allocationUnits[0]],
      issueReference: `HOSP-${suffix.slice(0, 8)}`,
      authorizedBy: { name: "Synthetic Qualified Clinician", credential: "SYN-CLIN-001" },
      clinicalAuthorizationReference: `CLINICAL-AUTH-${suffix.slice(0, 8)}`,
      compatibilityDecisionReference: `COMPAT-${suffix.slice(0, 8)}`,
      releaseAuthorized: true
    };
    const missingAuthorization = await request(app)
      .post("/api/v1/issues")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ ...issuePayload, releaseAuthorized: false });
    expect(missingAuthorization.status).toBe(400);
    const departmentIssue = await request(app)
      .post("/api/v1/issues")
      .set("Authorization", `Bearer ${departmentLogin.body.data.token}`)
      .send(issuePayload);
    expect(departmentIssue.status).toBe(403);
    const issueOutsideAllocation = await request(app)
      .post("/api/v1/issues")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ ...issuePayload, unitIds: [unitObjectId] });
    expect(issueOutsideAllocation.status).toBe(409);

    const concurrentBloodIssueResponses = await Promise.all([
      request(app)
        .post("/api/v1/issues")
        .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
        .send(issuePayload),
      request(app)
        .post("/api/v1/issues")
        .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
        .send(issuePayload)
    ]);
    expect(concurrentBloodIssueResponses.map((response) => response.status).sort()).toEqual([201, 409]);
    const firstIssue = concurrentBloodIssueResponses.find((response) => response.status === 201).body.data;
    expect(firstIssue.status).toBe("ISSUED");
    expect(firstIssue.issuedBy).toBe(staffId);
    expect(firstIssue.issuedAt).toBeTruthy();
    expect(firstIssue.authorizedBy.name).toBe("Synthetic Qualified Clinician");
    const firstIssuedUnit = await BloodUnit.findById(allocationUnits[0]);
    expect(firstIssuedUnit.status).toBe("ISSUED");
    expect(firstIssuedUnit.issueRecord.toString()).toBe(firstIssue._id);
    expect((await BloodRequest.findById(createdRequest.body.data._id)).status).toBe("PARTIALLY_FULFILLED");
    expect((await Allocation.findById(allocationResponse.body.data._id)).status).toBe("PARTIALLY_ISSUED");

    const secondIssue = await request(app)
      .post("/api/v1/issues")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ ...issuePayload, unitIds: [allocationUnits[1]], issueReference: `HOSP-SECOND-${suffix.slice(0, 8)}` });
    expect(secondIssue.status).toBe(201);
    expect((await BloodRequest.findById(createdRequest.body.data._id)).status).toBe("FULFILLED");
    expect((await BloodRequest.findById(createdRequest.body.data._id)).issuedQuantity).toBe(2);
    expect((await Allocation.findById(allocationResponse.body.data._id)).status).toBe("ISSUED");
    const duplicateIssue = await request(app)
      .post("/api/v1/issues")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send(issuePayload);
    expect(duplicateIssue.status).toBe(409);

    const issueList = await request(app)
      .get("/api/v1/issues")
      .query({ requestId: createdRequest.body.data._id, status: "ISSUED" })
      .set("Authorization", `Bearer ${adminToken}`);
    expect(issueList.status).toBe(200);
    expect(issueList.body.data.pagination.total).toBe(2);
    const issueDetail = await request(app)
      .get(`/api/v1/issues/${firstIssue._id}`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(issueDetail.status).toBe(200);
    expect(issueDetail.body.data.compatibilityDecisionReference).toBe(issuePayload.compatibilityDecisionReference);
    const issueReport = await request(app)
      .get("/api/v1/analytics/reports/issues")
      .query({ search: firstIssue.issueRef, department: department.body.data._id, page: 1, limit: 1 })
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(issueReport.status).toBe(200);
    expect(issueReport.body.data.items[0].issueRef).toBe(firstIssue.issueRef);

    await reconcileExpired(staffId);

    const duplicateUnit = await request(app)
      .post("/api/v1/inventory")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send(unitPayload);
    expect(duplicateUnit.status).toBe(409);

    const invalidComponent = await request(app)
      .post("/api/v1/inventory")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ ...unitPayload, unitId: `BAD-${suffix.slice(0, 8)}`, component: "UNKNOWN" });
    expect(invalidComponent.status).toBe(400);

    const unitList = await request(app)
      .get("/api/v1/inventory")
      .query({ search: unitPayload.unitId, bloodGroup: "O+", component: "PACKED_RED_CELLS", status: "AVAILABLE", page: 1, limit: 1 })
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    if (unitList.status !== 200) throw new Error(JSON.stringify(unitList.body));
    expect(unitList.status).toBe(200);
    expect(unitList.body.data.items).toHaveLength(1);
    expect(unitList.body.data.pagination.total).toBe(1);

    const inventoryReport = await request(app)
      .get("/api/v1/analytics/reports/inventory")
      .query({
        search: unitPayload.unitId,
        bloodGroup: "O+",
        component: "PACKED_RED_CELLS",
        status: "AVAILABLE",
        collectionStartDate: new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10),
        collectionEndDate: new Date().toISOString().slice(0, 10),
        expiryStartDate: new Date().toISOString().slice(0, 10),
        page: 1,
        limit: 1
      })
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(inventoryReport.status).toBe(200);
    expect(inventoryReport.body.data.items).toHaveLength(1);
    expect(inventoryReport.body.data.items[0].unitId).toBe(unitPayload.unitId);
    expect(inventoryReport.body.data.items[0]).not.toHaveProperty("donor");
    expect(inventoryReport.body.data.pagination).toMatchObject({ page: 1, limit: 1, total: 1, pages: 1 });
    expect(inventoryReport.body.data.totals.available).toBe(1);
    expect(inventoryReport.body.data.byBloodGroupAndComponent).toContainEqual({
      bloodGroup: "O+",
      component: "PACKED_RED_CELLS",
      available: 1,
      reserved: 0
    });
    const invalidInventoryDateRange = await request(app)
      .get("/api/v1/analytics/reports/inventory")
      .query({ expiryStartDate: "2026-12-20", expiryEndDate: "2026-12-01" })
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(invalidInventoryDateRange.status).toBe(400);
    const forbiddenDepartmentInventoryReport = await request(app)
      .get("/api/v1/analytics/reports/inventory")
      .set("Authorization", `Bearer ${departmentLogin.body.data.token}`);
    expect(forbiddenDepartmentInventoryReport.status).toBe(403);

    const unitDetail = await request(app)
      .get(`/api/v1/inventory/${unitObjectId}`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(unitDetail.status).toBe(200);

    const invalidDirectIssue = await request(app)
      .post(`/api/v1/inventory/${unitObjectId}/status`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ status: "ISSUED" });
    expect(invalidDirectIssue.status).toBe(409);

    const reserved = await request(app)
      .post(`/api/v1/inventory/${unitObjectId}/status`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ status: "RESERVED", reason: "Synthetic allocation reservation" });
    expect(reserved.status).toBe(200);

    const concurrentIssues = await Promise.all([
      request(app).post(`/api/v1/inventory/${unitObjectId}/status`).set("Authorization", `Bearer ${staffLogin.body.data.token}`).send({ status: "ISSUED" }),
      request(app).post(`/api/v1/inventory/${unitObjectId}/status`).set("Authorization", `Bearer ${staffLogin.body.data.token}`).send({ status: "ISSUED" })
    ]);
    expect(concurrentIssues.filter((response) => response.status === 200)).toHaveLength(1);
    expect(concurrentIssues.filter((response) => response.status === 409)).toHaveLength(1);
    expect((await BloodUnit.findById(unitObjectId)).status).toBe("ISSUED");

    const unitHistory = await request(app)
      .get(`/api/v1/inventory/${unitObjectId}/history`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(unitHistory.status).toBe(200);
    expect(unitHistory.body.data.items.map((entry) => entry.toStatus)).toEqual(["AVAILABLE", "RESERVED", "ISSUED"]);

    const expiredUnitPayload = {
      ...unitPayload,
      unitId: `EXPIRED-${suffix.slice(0, 8).toUpperCase()}`,
      collectionDate: new Date(Date.now() - 10 * 86400000).toISOString(),
      expiryDate: new Date(Date.now() - 86400000).toISOString()
    };
    const expiredUnit = await request(app)
      .post("/api/v1/inventory")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send(expiredUnitPayload);
    expect(expiredUnit.status).toBe(201);
    bloodUnitIds.push(expiredUnit.body.data._id);
    expect(expiredUnit.body.data.status).toBe("EXPIRED");

    const issueExpired = await request(app)
      .post(`/api/v1/inventory/${expiredUnit.body.data._id}/status`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ status: "ISSUED" });
    expect(issueExpired.status).toBe(409);

    const discardedUnit = await request(app)
      .post("/api/v1/inventory")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({
        ...unitPayload,
        unitId: `DISCARD-${suffix.slice(0, 8).toUpperCase()}`,
        status: "DISCARDED",
        reason: "Synthetic damaged unit"
      });
    expect(discardedUnit.status).toBe(201);
    bloodUnitIds.push(discardedUnit.body.data._id);
    const issueDiscarded = await request(app)
      .post(`/api/v1/inventory/${discardedUnit.body.data._id}/status`)
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send({ status: "ISSUED" });
    expect(issueDiscarded.status).toBe(409);
    for (const unavailableUnitId of [unitObjectId, expiredUnit.body.data._id, discardedUnit.body.data._id]) {
      const invalidAllocation = await request(app)
        .post("/api/v1/allocations")
        .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
        .send({ requestId: competingRequest.id, unitIds: [unavailableUnitId] });
      expect(invalidAllocation.status).toBe(409);
    }

    const alertUnitPayload = {
      ...unitPayload,
      unitId: `ALERT-${suffix.slice(0, 8).toUpperCase()}`,
      component: "PLATELETS"
    };
    const alertUnit = await request(app)
      .post("/api/v1/inventory")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send(alertUnitPayload);
    expect(alertUnit.status).toBe(201);
    bloodUnitIds.push(alertUnit.body.data._id);

    const reconciliationUnitPayload = {
      ...unitPayload,
      unitId: `RECON-${suffix.slice(0, 8).toUpperCase()}`,
      component: "WHOLE_BLOOD"
    };
    const reconciliationUnit = await request(app)
      .post("/api/v1/inventory")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`)
      .send(reconciliationUnitPayload);
    expect(reconciliationUnit.status).toBe(201);
    bloodUnitIds.push(reconciliationUnit.body.data._id);
    await BloodUnit.updateOne(
      { _id: reconciliationUnit.body.data._id },
      { $set: { expiryDate: new Date(Date.now() - 86400000) } }
    );

    const summary = await request(app)
      .get("/api/v1/inventory/summary")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(summary.status).toBe(200);
    expect(summary.body.data.totals).toMatchObject({ total: 7, issued: 3, expired: 2, available: 1, reserved: 0, discarded: 1 });
    expect(summary.body.data.expiringUnits.some((item) => item.unitId === alertUnitPayload.unitId)).toBe(true);
    expect(summary.body.data.byBloodGroup).toContainEqual({ _id: "O+", count: 1 });
    expect(summary.body.data.byComponent).toContainEqual({ _id: "PLATELETS", count: 1 });
    expect(summary.body.data.lowStock).toContainEqual({ bloodGroup: "O+", component: "PACKED_RED_CELLS", count: 0, threshold: 5 });
    expect(summary.body.data.thresholds).toEqual({ lowStockUnits: 5, expiryWarningDays: 30 });
    expect((await BloodUnit.findById(reconciliationUnit.body.data._id)).status).toBe("EXPIRED");

    const adminSummary = await request(app)
      .get("/api/v1/inventory/summary")
      .set("Authorization", `Bearer ${adminToken}`);
    const adminInventory = await request(app)
      .get("/api/v1/inventory")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(adminSummary.status).toBe(200);
    expect(adminInventory.status).toBe(403);
    const departmentInventory = await request(app)
      .get("/api/v1/inventory")
      .set("Authorization", `Bearer ${departmentLogin.body.data.token}`);
    expect(departmentInventory.status).toBe(403);

    const reset = await request(app)
      .post(`/api/v1/users/${staffId}/password-reset`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ password: "MigrationStaffPass456" });
    expect(reset.status).toBe(200);
    expect((await User.findById(staffId)).tokenVersion).toBe(1);
    const resetInvalidatesSession = await request(app)
      .get("/api/v1/departments")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(resetInvalidatesSession.status).toBe(401);

    const deactivated = await request(app)
      .patch(`/api/v1/users/${staffId}/deactivate`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.data.active).toBe(false);

    const disabledLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: identifiers[1], password: "MigrationStaffPass456" });
    expect(disabledLogin.status).toBe(401);

    await expect(new Department({ code: `BAD-${suffix.slice(0, 8)}` }).validate())
      .rejects.toMatchObject({ name: "ValidationError" });

    const directRecord = await Department.create({
      name: "Synthetic CRUD Record",
      code: directDepartmentCode
    });
    departmentIds.push(directRecord._id);
    const readRecord = await Department.findOne({ code: directDepartmentCode });
    expect(readRecord.name).toBe("Synthetic CRUD Record");

    const updatedRecord = await Department.findByIdAndUpdate(
      directRecord._id,
      { name: "Synthetic CRUD Record Updated" },
      { returnDocument: "after", runValidators: true }
    );
    expect(updatedRecord.name).toBe("Synthetic CRUD Record Updated");

    await Department.deleteOne({ _id: directRecord._id });
    expect(await Department.findById(directRecord._id)).toBeNull();
    departmentIds.pop();

    const logout = await request(app)
      .post("/api/v1/auth/logout")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(logout.status).toBe(200);

    const adminClaims = jwt.decode(adminToken);
    const persistedRevocation = await RevokedToken.findOne({ jti: adminClaims.jti });
    expect(persistedRevocation).not.toBeNull();
    expect(persistedRevocation.expiresAt).toBeInstanceOf(Date);

    const revokedReplay = await request(app)
      .get("/api/v1/users")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(revokedReplay.status).toBe(401);
  }, 30000);

  it("rejects production seeding before database dependencies are loaded", async () => {
    const loadDependencies = vi.fn();

    await expect(runSeed({ nodeEnv: "production", loadDependencies }))
      .rejects.toThrow("Demo seeding is disabled in production.");
    expect(loadDependencies).not.toHaveBeenCalled();
  });
});

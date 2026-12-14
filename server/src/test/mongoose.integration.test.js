import { randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp } from "../app.js";
import { connectDatabase } from "../config/db.js";
import { AuditLog } from "../models/AuditLog.js";
import { Department } from "../models/Department.js";
import { RevokedToken } from "../models/RevokedToken.js";
import { User } from "../models/User.js";
import { runSeed } from "../seed.js";

const databaseName = "blood_bank_mongoose_migration_test";
const enabled = process.env.MONGODB_INTEGRATION_TEST === "1";
const integration = describe.skipIf(!enabled);

integration("Mongoose and MongoDB integration", () => {
  const suffix = randomUUID();
  const identifiers = [`migration-admin-${suffix}`, `migration-staff-${suffix}`];
  const departmentCode = `MIG-${suffix.slice(0, 8).toUpperCase()}`;
  const directDepartmentCode = `CRUD-${suffix.slice(0, 8).toUpperCase()}`;
  const userIds = [];
  const departmentIds = [];
  const previousJwtSecret = process.env.JWT_SECRET;
  let app;
  let adminId;
  let mongoVersion;

  beforeAll(async () => {
    const uri = process.env.MONGODB_URI;
    if (!uri || new URL(uri).pathname.replace(/^\//, "") !== databaseName) {
      throw new Error(`MONGODB_URI must target the dedicated ${databaseName} database.`);
    }

    process.env.JWT_SECRET = randomBytes(32).toString("hex");
    await connectDatabase(uri);
    await Promise.all([User.init(), Department.init()]);
    const buildInfo = await mongoose.connection.db.admin().command({ buildInfo: 1 });
    mongoVersion = buildInfo.version;
    app = createApp();
  }, 30000);

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await AuditLog.deleteMany({
        $or: [
          ...(adminId ? [{ actor: adminId }] : []),
          { targetId: { $in: identifiers } }
        ]
      });
      for (const id of userIds) await User.deleteOne({ _id: id });
      for (const id of departmentIds) await Department.deleteOne({ _id: id });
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

    const storedStaff = await User.findById(staffId).select("+passwordHash");
    expect(storedStaff.passwordHash).not.toBe("MigrationStaffPass123");
    expect(await bcrypt.compare("MigrationStaffPass123", storedStaff.passwordHash)).toBe(true);

    const staffLogin = await request(app)
      .post("/api/v1/auth/login")
      .send({ identifier: identifiers[1], password: "MigrationStaffPass123" });
    expect(staffLogin.status).toBe(200);
    const forbidden = await request(app)
      .get("/api/v1/users")
      .set("Authorization", `Bearer ${staffLogin.body.data.token}`);
    expect(forbidden.status).toBe(403);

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

import { beforeEach, beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

vi.mock("bcryptjs", () => ({
  default: {
    hash: vi.fn(async (value) => `hashed:${value}`),
    compare: vi.fn(async (value, hash) => hash === `hashed:${value}`)
  }
}));
vi.mock("../models/User.js", () => ({
  User: {
    findById: vi.fn(),
    findByIdAndUpdate: vi.fn(),
    create: vi.fn()
  }
}));
vi.mock("../models/Department.js", () => ({
  Department: {
    find: vi.fn(),
    create: vi.fn()
  }
}));
vi.mock("../models/AuditLog.js", () => ({ AuditLog: { create: vi.fn() } }));
vi.mock("../models/RevokedToken.js", () => ({ RevokedToken: { exists: vi.fn() } }));

import { createApp } from "../app.js";
import bcrypt from "bcryptjs";
import { User } from "../models/User.js";
import { Department } from "../models/Department.js";
import { AuditLog } from "../models/AuditLog.js";
import { RevokedToken } from "../models/RevokedToken.js";

const secret = "6a1e2b9c4d7f0a3e8b5c1d9f2a6e4c7083b1d5f9a2c6e0b47d3f8a1c5e9b6204";
const adminId = "507f1f77bcf86cd799439011";
const bloodBankId = "507f1f77bcf86cd799439012";
const departmentStaffId = "507f1f77bcf86cd799439015";
const userId = "507f1f77bcf86cd799439013";
const departmentId = "507f1f77bcf86cd799439014";
const previousEnvironment = {};

function tokenFor(id) {
  return jwt.sign({ tokenVersion: 0 }, secret, {
    subject: id,
    jwtid: `token-${id}`,
    expiresIn: "1h",
    algorithm: "HS256"
  });
}

function authorized(role = "ADMIN") {
  const id = {
    ADMIN: adminId,
    BLOOD_BANK_STAFF: bloodBankId,
    DEPARTMENT_STAFF: departmentStaffId
  }[role];
  const app = createApp();
  const authToken = tokenFor(id);
  return {
    get: (path) => request(app).get(path).set("Authorization", `Bearer ${authToken}`),
    post: (path) => request(app).post(path).set("Authorization", `Bearer ${authToken}`),
    patch: (path) => request(app).patch(path).set("Authorization", `Bearer ${authToken}`)
  };
}

describe("administration APIs", () => {
  beforeAll(() => {
    for (const key of ["MONGODB_URI", "JWT_SECRET"]) previousEnvironment[key] = process.env[key];
    process.env.MONGODB_URI = "mongodb://127.0.0.1:27017/test";
    process.env.JWT_SECRET = secret;
  });

  afterAll(() => {
    for (const [key, value] of Object.entries(previousEnvironment)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  beforeEach(() => {
    vi.clearAllMocks();

    const accounts = {
      [adminId]: { id: adminId, active: true, role: "ADMIN", tokenVersion: 0 },
      [bloodBankId]: { id: bloodBankId, active: true, role: "BLOOD_BANK_STAFF", tokenVersion: 0 },
      [departmentStaffId]: { id: departmentStaffId, active: true, role: "DEPARTMENT_STAFF", tokenVersion: 0 }
    };
    User.findById.mockImplementation((id) => {
      if (accounts[id]) return Promise.resolve(accounts[id]);
      return { select: vi.fn().mockResolvedValue({ id: userId, active: true }) };
    });
    User.create.mockResolvedValue({ id: userId, name: "Synthetic Staff", identifier: "staff-1", role: "BLOOD_BANK_STAFF" });
    User.findByIdAndUpdate.mockReturnValue({
      select: vi.fn().mockResolvedValue({ id: userId, active: false })
    });
    Department.find.mockReturnValue({
      sort: vi.fn().mockResolvedValue([{ id: departmentId, name: "Emergency", code: "EMR", active: true }])
    });
    Department.create.mockResolvedValue({ id: departmentId, name: "Emergency", code: "EMR", active: true });
    AuditLog.create.mockResolvedValue({});
    RevokedToken.exists.mockResolvedValue(null);
  });

  it("allows administrators to create users with hashed passwords", async () => {
    const response = await authorized()
      .post("/api/v1/users")
      .send({ name: "Synthetic Staff", identifier: "staff-1", password: "SyntheticPass123", role: "BLOOD_BANK_STAFF" });

    expect(response.status).toBe(201);
    const created = User.create.mock.calls[0][0];
    expect(created.passwordHash).not.toBe("SyntheticPass123");
    expect(await bcrypt.compare("SyntheticPass123", created.passwordHash)).toBe(true);
    expect(created).not.toHaveProperty("password");
  });

  it("prevents non-administrators from creating privileged users", async () => {
    const response = await authorized("BLOOD_BANK_STAFF")
      .post("/api/v1/users")
      .send({ name: "Synthetic Admin", identifier: "admin-2", password: "SyntheticPass123", role: "ADMIN" });

    expect(response.status).toBe(403);
    expect(User.create).not.toHaveBeenCalled();
  });

  it("restricts user and department administration to administrators", async () => {
    const userListResponse = await authorized("DEPARTMENT_STAFF").get("/api/v1/users");
    const departmentCreateResponse = await authorized("DEPARTMENT_STAFF")
      .post("/api/v1/departments")
      .send({ name: "Restricted", code: "RSTR" });
    const privilegedUserResponse = await authorized("DEPARTMENT_STAFF")
      .post("/api/v1/users")
      .send({ name: "Synthetic Admin", identifier: "admin-2", password: "SyntheticPass123", role: "ADMIN" });

    expect(userListResponse.status).toBe(403);
    expect(departmentCreateResponse.status).toBe(403);
    expect(privilegedUserResponse.status).toBe(403);
    expect(User.create).not.toHaveBeenCalled();
    expect(Department.create).not.toHaveBeenCalled();
  });

  it("returns a conflict for a duplicate user identifier", async () => {
    User.create.mockRejectedValue({ code: 11000 });

    const response = await authorized()
      .post("/api/v1/users")
      .send({ name: "Synthetic Staff", identifier: "staff-1", password: "SyntheticPass123", role: "BLOOD_BANK_STAFF" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("DUPLICATE_RECORD");
  });

  it("deactivates an existing user", async () => {
    const response = await authorized().patch(`/api/v1/users/${userId}/deactivate`);

    expect(response.status).toBe(200);
    expect(response.body.data.active).toBe(false);
    expect(User.findByIdAndUpdate).toHaveBeenCalledWith(
      userId,
      { active: false },
      { returnDocument: "after" }
    );
  });

  it("rejects malformed user IDs as validation errors", async () => {
    const response = await authorized().patch("/api/v1/users/not-an-id/deactivate");

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(User.findByIdAndUpdate).not.toHaveBeenCalled();
  });

  it("hashes reset passwords and invalidates prior sessions", async () => {
    const response = await authorized()
      .post(`/api/v1/users/${userId}/password-reset`)
      .send({ password: "NewSyntheticPass456" });

    expect(response.status).toBe(200);
    const [targetId, update] = User.findByIdAndUpdate.mock.calls[0];
    expect(targetId).toBe(userId);
    expect(update.$inc).toEqual({ tokenVersion: 1 });
    expect(await bcrypt.compare("NewSyntheticPass456", update.$set.passwordHash)).toBe(true);
  });

  it("creates and lists departments", async () => {
    const createResponse = await authorized()
      .post("/api/v1/departments")
      .send({ name: "Emergency", code: "EMR" });
    const listResponse = await request(createApp())
      .get("/api/v1/departments")
      .set("Authorization", `Bearer ${tokenFor(bloodBankId)}`);

    expect(createResponse.status).toBe(201);
    expect(listResponse.status).toBe(200);
    expect(listResponse.body.data[0].code).toBe("EMR");
  });

  it("returns a conflict for a duplicate department code", async () => {
    Department.create.mockRejectedValue({ code: 11000 });

    const response = await authorized()
      .post("/api/v1/departments")
      .send({ name: "Emergency", code: "EMR" });

    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe("DUPLICATE_RECORD");
  });
});

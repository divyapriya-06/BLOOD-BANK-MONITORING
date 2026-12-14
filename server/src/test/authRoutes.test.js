import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";
import jwt from "jsonwebtoken";

vi.mock("bcryptjs", () => ({
  default: {
    compare: vi.fn(async (password, hash) => password === "correct-password" && hash === "known-password-hash")
  }
}));
vi.mock("../models/User.js", () => ({
  User: {
    findOne: vi.fn(),
    findById: vi.fn()
  }
}));
vi.mock("../models/Department.js", () => ({ Department: {} }));
vi.mock("../models/AuditLog.js", () => ({ AuditLog: { create: vi.fn() } }));
vi.mock("../models/RevokedToken.js", () => ({
  RevokedToken: {
    exists: vi.fn(),
    findOneAndUpdate: vi.fn()
  }
}));

import { createApp } from "../app.js";
import { User } from "../models/User.js";
import { AuditLog } from "../models/AuditLog.js";
import { RevokedToken } from "../models/RevokedToken.js";

const secret = "93b5e7d1024c68af3e9b5d71c0a2468f5d1e3b7a9c2f4068b4e6d0a1f3c5972e";
const userId = "507f1f77bcf86cd799439011";
const previousEnvironment = {};

function createToken(options = {}) {
  const claims = { tokenVersion: 0 };
  if (options.jwtid !== false) claims.jti = options.jwtid || "auth-route-token";
  if (options.noVersion) delete claims.tokenVersion;
  return jwt.sign(claims, options.secret || secret, {
    algorithm: options.algorithm || "HS256",
    ...(options.noExpiry ? {} : { expiresIn: options.expiresIn === undefined ? "1h" : options.expiresIn }),
    ...(options.subject === false ? {} : { subject: options.subject || userId })
  });
}

function appRequest() {
  return request(createApp());
}

describe("authentication routes", () => {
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
    User.findOne.mockReturnValue({
      select: vi.fn().mockResolvedValue({
        id: userId,
        name: "Synthetic Admin",
        identifier: "admin-demo",
        role: "ADMIN",
        department: null,
        active: true,
        tokenVersion: 0,
        passwordHash: "known-password-hash"
      })
    });
    User.findById.mockResolvedValue({
      id: userId,
      active: true,
      role: "ADMIN",
      tokenVersion: 0
    });
    AuditLog.create.mockResolvedValue({});
    RevokedToken.exists.mockResolvedValue(null);
    RevokedToken.findOneAndUpdate.mockResolvedValue({});
  });

  it("authenticates valid credentials and issues a signed expiring token", async () => {
    const response = await appRequest()
      .post("/api/v1/auth/login")
      .send({ identifier: "admin-demo", password: "correct-password" });

    expect(response.status).toBe(200);
    expect(response.body.data.user.role).toBe("ADMIN");
    const claims = jwt.verify(response.body.data.token, secret, { algorithms: ["HS256"] });
    expect(claims.sub).toBe(userId);
    expect(claims.jti).toBeTruthy();
    expect(claims.exp).toBeGreaterThan(claims.iat);
    expect(AuditLog.create).toHaveBeenCalledWith(expect.objectContaining({ action: "LOGIN" }));
  });

  it.each([
    ["unknown account", null],
    ["wrong password", {
      id: userId,
      active: true,
      passwordHash: "known-password-hash"
    }]
  ])("rejects invalid credentials (%s)", async (_caseName, user) => {
    User.findOne.mockReturnValue({ select: vi.fn().mockResolvedValue(user) });
    const response = await appRequest()
      .post("/api/v1/auth/login")
      .send({ identifier: "admin-demo", password: "wrong-password" });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("rejects disabled accounts during login", async () => {
    User.findOne.mockReturnValue({
      select: vi.fn().mockResolvedValue({
        id: userId,
        active: false,
        passwordHash: "known-password-hash"
      })
    });

    const response = await appRequest()
      .post("/api/v1/auth/login")
      .send({ identifier: "admin-demo", password: "correct-password" });

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe("INVALID_CREDENTIALS");
  });

  it("rejects malformed login payloads before querying accounts", async () => {
    const response = await appRequest()
      .post("/api/v1/auth/login")
      .send({ identifier: "", password: "short" });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(User.findOne).not.toHaveBeenCalled();
  });

  it.each([
    ["invalid signature", createToken({ secret: "different-test-secret-with-32-characters" })],
    ["expired", createToken({ expiresIn: -1 })],
    ["missing subject", createToken({ subject: false })],
    ["missing token ID", createToken({ jwtid: false })],
    ["missing expiry", createToken({ noExpiry: true })]
  ])("rejects protected API access with a %s token", async (_caseName, token) => {
    const response = await appRequest()
      .get("/api/v1/users")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("requires authentication on logout", async () => {
    const response = await appRequest().post("/api/v1/auth/logout");

    expect(response.status).toBe(401);
  });

  it.each(["/api/v1/users", "/api/v1/departments"])("requires authentication for protected API %s", async (path) => {
    const response = await appRequest().get(path);

    expect(response.status).toBe(401);
  });

  it("rejects a disabled account on a protected API", async () => {
    User.findById.mockResolvedValue({ id: userId, active: false, tokenVersion: 0 });
    const response = await appRequest()
      .get("/api/v1/departments")
      .set("Authorization", `Bearer ${createToken()}`);

    expect(response.status).toBe(401);
  });

  it("revokes a token on logout so it cannot be reused", async () => {
    const token = createToken();
    const logoutResponse = await appRequest()
      .post("/api/v1/auth/logout")
      .set("Authorization", `Bearer ${token}`);

    expect(logoutResponse.status).toBe(200);
    expect(RevokedToken.findOneAndUpdate).toHaveBeenCalledWith(
      { jti: "auth-route-token" },
      expect.objectContaining({ jti: "auth-route-token", expiresAt: expect.any(Date) }),
      { upsert: true, setDefaultsOnInsert: true }
    );

    RevokedToken.exists.mockResolvedValue({ jti: "auth-route-token" });
    const replayResponse = await appRequest()
      .get("/api/v1/users")
      .set("Authorization", `Bearer ${token}`);
    expect(replayResponse.status).toBe(401);
  });
});

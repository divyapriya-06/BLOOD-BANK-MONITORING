import express from "express";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getEnv } from "./config/env.js";
import { User } from "./models/User.js";
import { Department } from "./models/Department.js";
import { AuditLog } from "./models/AuditLog.js";
import { RevokedToken } from "./models/RevokedToken.js";
import { validate } from "./middleware/validate.js";
import { authenticate } from "./middleware/authenticate.js";
import { authorize } from "./middleware/authorize.js";
import { errorHandler } from "./middleware/errorHandler.js";
import { AppError } from "./shared/errors.js";
import { createDonorRouter } from "./routes/donors.js";
import { createScreeningRouter } from "./routes/screenings.js";
import { createInventoryRouter } from "./routes/inventory.js";
import { createRequestRouter } from "./routes/requests.js";
import { createAllocationRouter } from "./routes/allocations.js";
import { createIssueRouter } from "./routes/issues.js";
import { createAnalyticsRouter } from "./routes/analytics.js";

export function createApp(options = {}) {
  const env = getEnv();
  const app = express();
  app.locals.inventoryConfig = {
    lowStockThreshold: env.inventoryLowStockThreshold,
    expiryWarningDays: env.inventoryExpiryWarningDays
  };
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: env.corsOrigin, credentials: true }));
  app.use(express.json({ limit: "100kb" }));
  app.use("/api/v1/donors", createDonorRouter(env.jwtSecret));
  app.use("/api/v1/screenings", createScreeningRouter(env.jwtSecret));
  app.use("/api/v1/inventory", createInventoryRouter(env.jwtSecret));
  app.use("/api/v1/requests", createRequestRouter(env.jwtSecret));
  app.use("/api/v1/allocations", createAllocationRouter(env.jwtSecret));
  app.use("/api/v1/issues", createIssueRouter(env.jwtSecret));
  app.use("/api/v1/analytics", createAnalyticsRouter(env.jwtSecret));

  app.get("/api/v1/health", (req, res) => res.json({ success: true, data: { status: "ok" } }));

  const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false });
  const loginSchema = z.object({ identifier: z.string().trim().min(1).max(100), password: z.string().min(8).max(128) });

  app.post("/api/v1/auth/login", loginLimiter, validate(loginSchema), async (req, res, next) => {
    try {
      const user = await User.findOne({ identifier: req.body.identifier }).select("+passwordHash");
      if (!user || !user.active || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
        await AuditLog.create({ action: "LOGIN_FAILED", targetType: "USER", targetId: req.body.identifier, ipAddress: req.ip });
        return next(new AppError(401, "Invalid credentials.", "INVALID_CREDENTIALS"));
      }
      const token = jwt.sign(
        { role: user.role, tokenVersion: user.tokenVersion ?? 0 },
        env.jwtSecret,
        { subject: user.id, jwtid: randomUUID(), expiresIn: env.jwtExpiresIn, algorithm: "HS256" }
      );
      await AuditLog.create({ actor: user.id, action: "LOGIN", targetType: "USER", targetId: user.id, ipAddress: req.ip });
      res.json({ success: true, data: { token, user: { id: user.id, name: user.name, identifier: user.identifier, role: user.role, department: user.department } } });
    } catch (error) { next(error); }
  });

  app.post("/api/v1/auth/logout", authenticate(env.jwtSecret), async (req, res, next) => {
    try {
      await RevokedToken.findOneAndUpdate(
        { jti: req.auth.jti },
        { jti: req.auth.jti, expiresAt: req.auth.expiresAt },
        { upsert: true, setDefaultsOnInsert: true }
      );
      res.json({ success: true, data: { loggedOut: true } });
    } catch (error) { next(error); }
  });

  const userSchema = z.object({
    name: z.string().trim().min(2).max(100),
    identifier: z.string().trim().min(2).max(100),
    password: z.string().min(8).max(128),
    role: z.enum(["ADMIN", "BLOOD_BANK_STAFF", "DEPARTMENT_STAFF", "AUDITOR"]),
    department: z.string().regex(/^[a-f\d]{24}$/i).nullable().optional()
  });

  const validateUserId = (req, res, next) => {
    if (!/^[a-f\d]{24}$/i.test(req.params.id)) {
      return res.status(400).json({
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Invalid request data.",
          details: { fieldErrors: { id: ["Invalid identifier."] }, formErrors: [] }
        }
      });
    }
    next();
  };

  app.get("/api/v1/users", authenticate(env.jwtSecret), authorize("ADMIN"), async (req, res, next) => {
    try { res.json({ success: true, data: await User.find().select("-passwordHash").populate("department") }); }
    catch (error) { next(error); }
  });

  app.post("/api/v1/users", authenticate(env.jwtSecret), authorize("ADMIN"), validate(userSchema), async (req, res, next) => {
    try {
      const passwordHash = await bcrypt.hash(req.body.password, 12);
      const { password, ...fields } = req.body;
      const user = await User.create({ ...fields, passwordHash });
      await AuditLog.create({ actor: req.user.id, action: "USER_CREATED", targetType: "USER", targetId: user.id });
      res.status(201).json({ success: true, data: await User.findById(user.id).select("-passwordHash") });
    } catch (error) { next(error); }
  });

  app.patch("/api/v1/users/:id/deactivate", authenticate(env.jwtSecret), authorize("ADMIN"), validateUserId, async (req, res, next) => {
    try {
      const user = await User.findByIdAndUpdate(
        req.params.id,
        { active: false },
        { returnDocument: "after" }
      ).select("-passwordHash");
      if (!user) throw new AppError(404, "User not found.", "NOT_FOUND");
      await AuditLog.create({ actor: req.user.id, action: "USER_DEACTIVATED", targetType: "USER", targetId: user.id });
      res.json({ success: true, data: user });
    } catch (error) { next(error); }
  });

  app.post("/api/v1/users/:id/password-reset", authenticate(env.jwtSecret), authorize("ADMIN"), validateUserId, validate(z.object({ password: z.string().min(8).max(128) })), async (req, res, next) => {
    try {
      const passwordHash = await bcrypt.hash(req.body.password, 12);
      const user = await User.findByIdAndUpdate(
        req.params.id,
        { $set: { passwordHash }, $inc: { tokenVersion: 1 } },
        { returnDocument: "after" }
      ).select("-passwordHash");
      if (!user) throw new AppError(404, "User not found.", "NOT_FOUND");
      await AuditLog.create({ actor: req.user.id, action: "PASSWORD_RESET", targetType: "USER", targetId: user.id });
      res.json({ success: true, data: { id: user.id, passwordReset: true } });
    } catch (error) { next(error); }
  });

  const departmentSchema = z.object({ name: z.string().trim().min(2).max(100), code: z.string().trim().min(2).max(20), active: z.boolean().optional() });
  app.get("/api/v1/departments", authenticate(env.jwtSecret), async (req, res, next) => {
    try { res.json({ success: true, data: await Department.find().sort({ name: 1 }) }); }
    catch (error) { next(error); }
  });
  app.post("/api/v1/departments", authenticate(env.jwtSecret), authorize("ADMIN"), validate(departmentSchema), async (req, res, next) => {
    try { res.status(201).json({ success: true, data: await Department.create(req.body) }); }
    catch (error) { next(error); }
  });

  app.use(errorHandler);
  return app;
}

import jwt from "jsonwebtoken";
import { AppError } from "../shared/errors.js";
import { User } from "../models/User.js";
import { RevokedToken } from "../models/RevokedToken.js";

export function authenticate(jwtSecret) {
  return async (req, res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      return next(new AppError(401, "Authentication required.", "UNAUTHORIZED"));
    }

    let payload;
    try {
      payload = jwt.verify(header.slice(7), jwtSecret, { algorithms: ["HS256"] });
    } catch (error) {
      return next(new AppError(401, "Invalid or expired token.", "UNAUTHORIZED"));
    }

    if (
      typeof payload.sub !== "string" ||
      typeof payload.jti !== "string" ||
      !Number.isInteger(payload.exp) ||
      !Number.isInteger(payload.tokenVersion)
    ) {
      return next(new AppError(401, "Invalid or expired token.", "UNAUTHORIZED"));
    }

    const [user, revokedToken] = await Promise.all([
      User.findById(payload.sub),
      RevokedToken.exists({ jti: payload.jti })
    ]);

    if (!user || !user.active || user.tokenVersion !== payload.tokenVersion || revokedToken) {
      return next(new AppError(401, "Account is unavailable.", "UNAUTHORIZED"));
    }

    req.user = user;
    req.auth = { jti: payload.jti, expiresAt: new Date(payload.exp * 1000) };
    next();
  };
}

import jwt from "jsonwebtoken";
import { AppError } from "../shared/errors.js";
import { User } from "../models/User.js";

export function authenticate(jwtSecret) {
  return async (req, res, next) => {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
      throw new AppError(401, "Authentication required.", "UNAUTHORIZED");
    }
    try {
      const payload = jwt.verify(header.slice(7), jwtSecret);
      const user = await User.findById(payload.sub);
      if (!user || !user.active) {
        throw new AppError(401, "Account is unavailable.", "UNAUTHORIZED");
      }
      req.user = user;
      next();
    } catch (error) {
      if (error instanceof AppError) return next(error);
      next(new AppError(401, "Invalid or expired token.", "UNAUTHORIZED"));
    }
  };
}

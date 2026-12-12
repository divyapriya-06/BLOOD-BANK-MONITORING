import { AppError } from "../shared/errors.js";

export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError(403, "You do not have permission for this action.", "FORBIDDEN"));
    }
    next();
  };
}

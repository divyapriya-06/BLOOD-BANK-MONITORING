export function errorHandler(error, req, res, next) {
  if (error?.code === 11000) {
    return res.status(409).json({
      success: false,
      error: { code: "DUPLICATE_RECORD", message: "A record with that identifier already exists." }
    });
  }

  if (error?.name === "ValidationError" || error?.name === "CastError") {
    return res.status(400).json({
      success: false,
      error: { code: "VALIDATION_ERROR", message: "Invalid request data." }
    });
  }

  const status = error.status || 500;
  res.status(status).json({
    success: false,
    error: {
      code: error.code || "INTERNAL_ERROR",
      message: status === 500 ? "An unexpected error occurred." : error.message,
      ...(error.details ? { details: error.details } : {})
    }
  });
}

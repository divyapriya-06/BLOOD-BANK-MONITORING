import {
  getAdminDashboard,
  getAllocationReport,
  getDepartmentDashboard,
  getDonationReport,
  getIssueReport,
  getInventoryReport,
  getRequestReport,
  getScreeningReport,
  getStaffDashboard,
  parseEventReportQuery,
  parseInventoryReportQuery,
  reportQuerySchema
} from "../services/analytics.js";

export function sendAnalyticsValidationError(res, error) {
  return res.status(400).json({
    success: false,
    error: {
      code: "VALIDATION_ERROR",
      message: "Invalid report query.",
      details: error.flatten()
    }
  });
}

function parseDashboardQuery(req, res) {
  const parsed = reportQuerySchema.safeParse(req.query);
  if (!parsed.success) sendAnalyticsValidationError(res, parsed.error);
  return parsed;
}

export async function adminDashboard(req, res, next) {
  const parsed = parseDashboardQuery(req, res);
  if (!parsed.success) return;
  try {
    const data = await getAdminDashboard(parsed.data);
    res.json({ success: true, data });
  } catch (error) { next(error); }
}

export async function staffDashboard(req, res, next) {
  const parsed = parseDashboardQuery(req, res);
  if (!parsed.success) return;
  try {
    const data = await getStaffDashboard(parsed.data, req.app.locals.inventoryConfig);
    res.json({ success: true, data });
  } catch (error) { next(error); }
}

export async function departmentDashboard(req, res, next) {
  const parsed = parseDashboardQuery(req, res);
  if (!parsed.success) return;
  try {
    const data = await getDepartmentDashboard(req.user.department, parsed.data);
    res.json({ success: true, data });
  } catch (error) { next(error); }
}

export async function inventoryReport(req, res, next) {
  const parsed = parseInventoryReportQuery(req.query);
  if (!parsed.success) {
    sendAnalyticsValidationError(res, parsed.error);
    return;
  }
  try {
    const data = await getInventoryReport(parsed.data, req.app.locals.inventoryConfig);
    res.json({ success: true, data });
  } catch (error) { next(error); }
}

const eventReportHandlers = {
  donations: getDonationReport,
  screenings: getScreeningReport,
  requests: getRequestReport,
  allocations: getAllocationReport,
  issues: getIssueReport
};

export function eventReport(reportName) {
  const handler = eventReportHandlers[reportName];
  return async (req, res, next) => {
    const parsed = parseEventReportQuery(reportName, req.query);
    if (!parsed.success) {
      sendAnalyticsValidationError(res, parsed.error);
      return;
    }
    try {
      const data = reportName === "requests"
        ? await handler(parsed.data, req.user)
        : await handler(parsed.data);
      res.json({ success: true, data });
    } catch (error) { next(error); }
  };
}

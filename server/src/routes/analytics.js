import { Router } from "express";
import { adminDashboard, departmentDashboard, eventReport, inventoryReport, staffDashboard } from "../controllers/analytics.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

export function createAnalyticsRouter(jwtSecret) {
  const router = Router();
  router.use(authenticate(jwtSecret));
  router.get("/admin/dashboard", authorize("ADMIN"), adminDashboard);
  router.get("/staff/dashboard", authorize("BLOOD_BANK_STAFF"), staffDashboard);
  router.get("/department/dashboard", authorize("DEPARTMENT_STAFF"), departmentDashboard);
  router.get("/reports/inventory", authorize("BLOOD_BANK_STAFF", "ADMIN"), inventoryReport);
  router.get("/reports/donations", authorize("BLOOD_BANK_STAFF", "ADMIN"), eventReport("donations"));
  router.get("/reports/screenings", authorize("BLOOD_BANK_STAFF", "ADMIN"), eventReport("screenings"));
  router.get("/reports/requests", authorize("BLOOD_BANK_STAFF", "ADMIN", "DEPARTMENT_STAFF"), eventReport("requests"));
  router.get("/reports/allocations", authorize("BLOOD_BANK_STAFF", "ADMIN"), eventReport("allocations"));
  router.get("/reports/issues", authorize("BLOOD_BANK_STAFF", "ADMIN"), eventReport("issues"));
  return router;
}

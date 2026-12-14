import { Router } from "express";
import { authorize } from "../middleware/authorize.js";
import { authenticate } from "../middleware/authenticate.js";
import {
  getBloodUnit,
  getInventoryHistory,
  getInventorySummary,
  listBloodUnits,
  registerBloodUnit,
  transitionBloodUnit,
  updateBloodUnit
} from "../controllers/inventory.js";

export function createInventoryRouter(jwtSecret) {
  const router = Router();
  router.use(authenticate(jwtSecret));
  router.get("/summary", authorize("ADMIN", "BLOOD_BANK_STAFF"), getInventorySummary);
  router.get("/", authorize("BLOOD_BANK_STAFF"), listBloodUnits);
  router.post("/", authorize("BLOOD_BANK_STAFF"), registerBloodUnit);
  router.get("/:id/history", authorize("BLOOD_BANK_STAFF"), getInventoryHistory);
  router.get("/:id", authorize("BLOOD_BANK_STAFF"), getBloodUnit);
  router.patch("/:id", authorize("BLOOD_BANK_STAFF"), updateBloodUnit);
  router.post("/:id/status", authorize("BLOOD_BANK_STAFF"), transitionBloodUnit);
  return router;
}

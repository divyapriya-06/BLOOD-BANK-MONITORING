import { Router } from "express";
import { cancelAllocation, createAllocation, getAllocation, listAllocations } from "../controllers/allocations.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

export function createAllocationRouter(jwtSecret) {
  const router = Router();
  router.use(authenticate(jwtSecret));
  router.get("/", authorize("BLOOD_BANK_STAFF", "ADMIN"), listAllocations);
  router.get("/:id", authorize("BLOOD_BANK_STAFF", "ADMIN"), getAllocation);
  router.post("/", authorize("BLOOD_BANK_STAFF"), createAllocation);
  router.post("/:id/cancel", authorize("BLOOD_BANK_STAFF"), cancelAllocation);
  return router;
}

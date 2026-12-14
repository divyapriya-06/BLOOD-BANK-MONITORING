import { Router } from "express";
import { authorize } from "../middleware/authorize.js";
import { authenticate } from "../middleware/authenticate.js";
import { createDonor, getDonor, listDonors, updateDonor } from "../controllers/donors.js";
import { listDonationsForDonor } from "../controllers/screenings.js";

export function createDonorRouter(jwtSecret) {
  const router = Router();
  router.use(authenticate(jwtSecret), authorize("BLOOD_BANK_STAFF"));
  router.get("/", listDonors);
  router.post("/", createDonor);
  router.get("/:id/history", listDonationsForDonor);
  router.get("/:id", getDonor);
  router.patch("/:id", updateDonor);
  return router;
}

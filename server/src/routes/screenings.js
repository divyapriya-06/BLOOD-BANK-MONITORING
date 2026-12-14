import { Router } from "express";
import { authorize } from "../middleware/authorize.js";
import { authenticate } from "../middleware/authenticate.js";
import {
  createDonation,
  createScreening,
  getScreening,
  listDonationsForDonor,
  listDonations,
  listScreenings,
  markScreeningInProgress,
  reviewScreening
} from "../controllers/screenings.js";

export function createScreeningRouter(jwtSecret) {
  const router = Router();
  router.use(authenticate(jwtSecret), authorize("BLOOD_BANK_STAFF"));
  router.get("/", listScreenings);
  router.post("/", createScreening);
  router.get("/donations", listDonations);
  router.post("/donations", createDonation);
  router.get("/:id", getScreening);
  router.patch("/:id/progress", markScreeningInProgress);
  router.post("/:id/review", reviewScreening);
  return router;
}

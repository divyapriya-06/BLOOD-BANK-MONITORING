import { Router } from "express";
import { createBloodIssue, getBloodIssue, listBloodIssues } from "../controllers/issues.js";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";

export function createIssueRouter(jwtSecret) {
  const router = Router();
  router.use(authenticate(jwtSecret));
  router.get("/", authorize("BLOOD_BANK_STAFF", "ADMIN"), listBloodIssues);
  router.get("/:id", authorize("BLOOD_BANK_STAFF", "ADMIN"), getBloodIssue);
  router.post("/", authorize("BLOOD_BANK_STAFF"), createBloodIssue);
  return router;
}

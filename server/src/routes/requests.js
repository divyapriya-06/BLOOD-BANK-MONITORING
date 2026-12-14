import { Router } from "express";
import { authenticate } from "../middleware/authenticate.js";
import { authorize } from "../middleware/authorize.js";
import {
  createDepartmentRequest,
  getDepartmentRequest,
  getStaffRequest,
  listAllRequests,
  reviewRequest,
  listDepartmentRequests
} from "../controllers/requests.js";

export function createRequestRouter(jwtSecret) {
  const router = Router();
  router.use(authenticate(jwtSecret));
  router.post("/", authorize("DEPARTMENT_STAFF"), createDepartmentRequest);
  router.get("/mine", authorize("DEPARTMENT_STAFF"), listDepartmentRequests);
  router.get("/mine/:id", authorize("DEPARTMENT_STAFF"), getDepartmentRequest);
  router.get("/", authorize("BLOOD_BANK_STAFF", "ADMIN"), listAllRequests);
  router.get("/:id", authorize("BLOOD_BANK_STAFF", "ADMIN"), getStaffRequest);
  router.post("/:id/review", authorize("BLOOD_BANK_STAFF"), reviewRequest);
  return router;
}

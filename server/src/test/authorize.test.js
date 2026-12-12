import { describe, expect, it, vi } from "vitest";
import { authorize } from "../middleware/authorize.js";

describe("authorize", () => {
  it("allows an approved role", () => {
    const next = vi.fn();
    authorize("ADMIN")({ user: { role: "ADMIN" } }, {}, next);
    expect(next).toHaveBeenCalledWith();
  });

  it("rejects an unauthorized role", () => {
    const next = vi.fn();
    authorize("ADMIN")({ user: { role: "DEPARTMENT_STAFF" } }, {}, next);
    expect(next).toHaveBeenCalledOnce();
    expect(next.mock.calls[0][0].status).toBe(403);
  });
});

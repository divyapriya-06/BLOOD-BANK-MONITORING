import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { validate } from "../middleware/validate.js";

describe("validate", () => {
  const middleware = validate(z.object({ name: z.string().min(2) }));

  it("passes valid data", () => {
    const next = vi.fn();
    middleware({ body: { name: "Ward A" } }, {}, next);
    expect(next).toHaveBeenCalledWith();
  });

  it("rejects invalid data", () => {
    const next = vi.fn();
    const json = vi.fn();
    middleware({ body: { name: "" } }, { status: vi.fn(() => ({ json })) }, next);
    expect(json).toHaveBeenCalledOnce();
  });
});

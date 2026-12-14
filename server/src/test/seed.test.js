import { describe, expect, it, vi } from "vitest";
import { runSeed } from "../seed.js";

function createSeedDependencies() {
  const emergency = { id: "synthetic-emergency-id" };
  const dependencies = {
    bcrypt: { hash: vi.fn(async (password) => `hashed:${password}`) },
    connectDatabase: vi.fn(async () => {}),
    getEnv: vi.fn(() => ({ mongoUri: "mongodb://synthetic-test-db" })),
    Department: {
      findOneAndUpdate: vi.fn(async () => emergency)
    },
    User: {
      findOneAndUpdate: vi.fn(async () => ({}))
    }
  };
  return dependencies;
}

describe("demo seed safety", () => {
  it("rejects production seeding before loading database or model dependencies", async () => {
    const loadDependencies = vi.fn();

    await expect(runSeed({ nodeEnv: "production", loadDependencies }))
      .rejects.toThrow("Demo seeding is disabled in production.");

    expect(loadDependencies).not.toHaveBeenCalled();
  });

  it.each(["development", "test"])("preserves synthetic seeding in %s", async (nodeEnv) => {
    const dependencies = createSeedDependencies();
    const loadDependencies = vi.fn(async () => dependencies);

    await expect(runSeed({ nodeEnv, loadDependencies }))
      .resolves.toEqual({ seededAccounts: 3 });

    expect(loadDependencies).toHaveBeenCalledOnce();
    expect(dependencies.getEnv).toHaveBeenCalledOnce();
    expect(dependencies.connectDatabase).toHaveBeenCalledWith("mongodb://synthetic-test-db");
    expect(dependencies.Department.findOneAndUpdate).toHaveBeenCalledWith(
      { code: "EMR" },
      { name: "Emergency", code: "EMR", active: true },
      { upsert: true, returnDocument: "after" }
    );
    expect(dependencies.User.findOneAndUpdate).toHaveBeenCalledTimes(3);
    expect(dependencies.bcrypt.hash).toHaveBeenCalledTimes(3);
    expect(dependencies.User.findOneAndUpdate.mock.calls.map(([filter, update]) => ({
      identifier: filter.identifier,
      role: update.role,
      department: update.department
    }))).toEqual([
      { identifier: "admin-demo", role: "ADMIN", department: null },
      { identifier: "bloodbank-demo", role: "BLOOD_BANK_STAFF", department: null },
      { identifier: "department-demo", role: "DEPARTMENT_STAFF", department: "synthetic-emergency-id" }
    ]);
  });
});

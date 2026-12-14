import { describe, expect, it } from "vitest";
import { getEnv } from "../config/env.js";

const validEnvironment = {
  MONGODB_URI: "mongodb://127.0.0.1:27017/hospital-blood-bank",
  JWT_SECRET: "8a34f0961bd12c77e9a43f5c2d7b6e108c54a21f96b3d8704a1ef5c29d7b630e"
};

describe("getEnv", () => {
  it("parses required values and defaults optional values", () => {
    expect(getEnv(validEnvironment)).toEqual({
      mongoUri: validEnvironment.MONGODB_URI,
      jwtSecret: validEnvironment.JWT_SECRET,
      jwtExpiresIn: "15m",
      inventoryLowStockThreshold: 5,
      inventoryExpiryWarningDays: 30,
      port: 5000,
      corsOrigin: "http://localhost:5173"
    });
  });

  it.each([
    [{ JWT_SECRET: validEnvironment.JWT_SECRET }, "MONGODB_URI"],
    [{ MONGODB_URI: validEnvironment.MONGODB_URI }, "JWT_SECRET"],
    [{ ...validEnvironment, JWT_SECRET: "development-only-secret-change-before-deployment" }, "64 hexadecimal"],
    [{ ...validEnvironment, JWT_SECRET: "a".repeat(64) }, "repeated pattern"],
    [{ ...validEnvironment, JWT_SECRET: "0123456789abcdef".repeat(4) }, "repeated pattern"],
    [{ ...validEnvironment, JWT_SECRET: "z".repeat(64) }, "64 hexadecimal"],
    [{ ...validEnvironment, JWT_SECRET: `${"0".repeat(63)}1` }, "sufficiently varied"],
    [{ ...validEnvironment, JWT_SECRET: "0000000000000000000000000000000000000000000000000000000000000001" }, "sufficiently varied"],
    [{ ...validEnvironment, JWT_SECRET: "0123456789abcdeffedcba987654321000123456789abcdef0123456789abcde" }, "sufficiently varied"],
    [{ ...validEnvironment, JWT_SECRET: "0f1e2d3c4b5a6978f1e2d3c4b5a697801e2d3c4b5a69780fe2d3c4b5a69780f1" }, "sufficiently varied"],
    [{ ...validEnvironment, JWT_SECRET: "too-short" }, "64 hexadecimal"],
    [{ ...validEnvironment, MONGODB_URI: "https://example.com/db" }, "MongoDB"],
    [{ ...validEnvironment, PORT: "70000" }, "PORT"],
    [{ ...validEnvironment, INVENTORY_LOW_STOCK_THRESHOLD: "0" }, "INVENTORY_LOW_STOCK_THRESHOLD"],
    [{ ...validEnvironment, INVENTORY_EXPIRY_WARNING_DAYS: "400" }, "INVENTORY_EXPIRY_WARNING_DAYS"]
  ])("rejects invalid configuration", (source, expectedError) => {
    expect(() => getEnv(source)).toThrow(expectedError);
  });

  it("does not include provided secret values in validation errors", () => {
    const secret = "predictable-secret-value";
    let message;
    try {
      getEnv({ ...validEnvironment, JWT_SECRET: secret });
    } catch (error) {
      message = error.message;
    }

    expect(message).toContain("JWT_SECRET");
    expect(message).not.toContain(secret);
  });
});

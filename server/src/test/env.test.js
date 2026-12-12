import { describe, expect, it } from "vitest";
import { getEnv } from "../config/env.js";

const validEnvironment = {
  MONGODB_URI: "mongodb://127.0.0.1:27017/hospital-blood-bank",
  JWT_SECRET: "a-secure-random-test-secret-with-more-than-32-characters"
};

describe("getEnv", () => {
  it("parses required values and defaults optional values", () => {
    expect(getEnv(validEnvironment)).toEqual({
      mongoUri: validEnvironment.MONGODB_URI,
      jwtSecret: validEnvironment.JWT_SECRET,
      jwtExpiresIn: "15m",
      port: 5000,
      corsOrigin: "http://localhost:5173"
    });
  });

  it.each([
    [{ JWT_SECRET: validEnvironment.JWT_SECRET }, "MONGODB_URI"],
    [{ MONGODB_URI: validEnvironment.MONGODB_URI }, "JWT_SECRET"],
    [{ ...validEnvironment, JWT_SECRET: "development-only-secret-change-before-deployment" }, "placeholder"],
    [{ ...validEnvironment, JWT_SECRET: "too-short" }, "32"],
    [{ ...validEnvironment, MONGODB_URI: "https://example.com/db" }, "MongoDB"],
    [{ ...validEnvironment, PORT: "70000" }, "PORT"]
  ])("rejects invalid configuration", (source, expectedError) => {
    expect(() => getEnv(source)).toThrow(expectedError);
  });
});

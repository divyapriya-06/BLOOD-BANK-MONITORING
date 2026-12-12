import { beforeEach, describe, expect, it, vi } from "vitest";
import jwt from "jsonwebtoken";

vi.mock("../models/User.js", () => ({ User: { findById: vi.fn() } }));
vi.mock("../models/RevokedToken.js", () => ({ RevokedToken: { exists: vi.fn() } }));

import { User } from "../models/User.js";
import { RevokedToken } from "../models/RevokedToken.js";
import { authenticate } from "../middleware/authenticate.js";

const secret = "test-signing-secret-with-at-least-32-characters";
const subject = "507f1f77bcf86cd799439011";
const tokenClaims = { sub: subject, jti: "test-token-id", tokenVersion: 0 };

function createToken(claims = tokenClaims, options = {}) {
  return jwt.sign(claims, options.secret || secret, {
    algorithm: "HS256",
    expiresIn: options.expiresIn === undefined ? "1h" : options.expiresIn
  });
}

describe("authenticate", () => {
  let user;

  beforeEach(() => {
    vi.clearAllMocks();
    user = { id: subject, active: true, tokenVersion: 0 };
    User.findById.mockResolvedValue(user);
    RevokedToken.exists.mockResolvedValue(null);
  });

  it("accepts a valid signed, unexpired token for an active account", async () => {
    const next = vi.fn();
    const req = { headers: { authorization: `Bearer ${createToken()}` } };

    await authenticate(secret)(req, {}, next);

    expect(next).toHaveBeenCalledWith();
    expect(req.user).toBe(user);
    expect(req.auth.jti).toBe("test-token-id");
    expect(req.auth.expiresAt).toBeInstanceOf(Date);
  });

  it("rejects an invalid signature", async () => {
    const next = vi.fn();
    await authenticate(secret)(
      { headers: { authorization: `Bearer ${createToken(tokenClaims, { secret: "a-different-signing-secret-long-enough" })}` } },
      {},
      next
    );

    expect(next.mock.calls[0][0].status).toBe(401);
    expect(User.findById).not.toHaveBeenCalled();
  });

  it("rejects expired tokens", async () => {
    const next = vi.fn();
    await authenticate(secret)(
      { headers: { authorization: `Bearer ${createToken(tokenClaims, { expiresIn: -1 })}` } },
      {},
      next
    );

    expect(next.mock.calls[0][0].status).toBe(401);
    expect(User.findById).not.toHaveBeenCalled();
  });

  it("rejects inactive accounts", async () => {
    user.active = false;
    const next = vi.fn();
    await authenticate(secret)(
      { headers: { authorization: `Bearer ${createToken()}` } },
      {},
      next
    );

    expect(next.mock.calls[0][0].status).toBe(401);
  });

  it("rejects revoked tokens", async () => {
    RevokedToken.exists.mockResolvedValue({ _id: "revoked" });
    const next = vi.fn();
    await authenticate(secret)(
      { headers: { authorization: `Bearer ${createToken()}` } },
      {},
      next
    );

    expect(RevokedToken.exists).toHaveBeenCalledWith({ jti: "test-token-id" });
    expect(next.mock.calls[0][0].status).toBe(401);
  });

  it("rejects tokens created before the user's password reset", async () => {
    user.tokenVersion = 1;
    const next = vi.fn();
    await authenticate(secret)(
      { headers: { authorization: `Bearer ${createToken()}` } },
      {},
      next
    );

    expect(next.mock.calls[0][0].status).toBe(401);
  });
});

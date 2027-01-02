import { describe, expect, it } from "vitest";

import {
  buildOtpAuthUri,
  generateBackupCodes,
  generateTotpSecret,
  generateTotpToken,
  hashBackupCode,
  verifyTotpToken,
} from "./totp.service.js";

describe("totp.service", () => {
  it("generates a valid Base32 secret, otpauth URI, and verifies current token", () => {
    const secret = generateTotpSecret();
    expect(secret.length).toBeGreaterThanOrEqual(32);

    const uri = buildOtpAuthUri({ email: "admin@school.edu", secret });
    expect(uri).toContain("otpauth://totp/");
    expect(uri).toContain(secret);

    const token = generateTotpToken(secret);
    expect(token).toMatch(/^\d{6}$/);
    expect(verifyTotpToken(secret, token)).toBe(true);
    expect(verifyTotpToken(secret, "000000")).toBe(
      generateTotpToken(secret) === "000000",
    );
  });

  it("generates formatted backup codes and matching SHA-256 hashes", () => {
    const { codes, hashes } = generateBackupCodes(8);
    expect(codes).toHaveLength(8);
    expect(hashes).toHaveLength(8);
    expect(codes[0]).toMatch(/^[A-F0-9]{4}-[A-F0-9]{4}$/);
    expect(hashBackupCode(codes[0]!)).toBe(hashes[0]);
    expect(hashBackupCode(codes[0]!.toLowerCase().replace("-", ""))).toBe(hashes[0]);
  });
});

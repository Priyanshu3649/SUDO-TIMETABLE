import { createHash, createHmac, randomBytes } from "node:crypto";
import argon2 from "argon2";
import { Router } from "express";
import { z } from "zod";

import { env } from "../../config/env.js";
import { getPrisma } from "../../config/prisma.js";
import {
  getUserUiPreferences,
  resetUserUiPreferences,
  saveUserUiPreferences,
  userUiPreferencesSchema,
} from "./user-prefs.store.js";
import { requireAuth } from "../../middleware/auth.middleware.js";
import { sendEmailNotification } from "../notifications/delivery.service.js";
import { ApiError } from "../../utils/api-error.js";
import { asyncHandler } from "../../utils/async-handler.js";
import { sendData } from "../../utils/http-response.js";
import { authRateLimiter } from "./auth.rate-limit.js";
import { authService } from "./auth.service.js";
import { verifyLoginOtp } from "./login-otp.service.js";
import { generateBackupCodes } from "./totp.service.js";
import {
  currentUserController,
  exchangeGoogleRedirectCodeController,
  googleRedirectCallbackController,
  loginWithEmailController,
  loginWithGoogleController,
  logoutController,
  refreshTokenController,
  registerWithEmailController,
  registerWithGoogleController,
  startGoogleRedirectController,
} from "./auth.controller.js";

export const authRouter = Router();

const passwordResetTtlMs = 60 * 60 * 1_000;

/** Resolve the public base URL used inside the reset link (client origin by default). */
const resolvePasswordResetBaseUrl = (): string => {
  const configuredBase = process.env.PASSWORD_RESET_URL_BASE?.trim() || env.CLIENT_ORIGINS[0];

  return (configuredBase ?? "").replace(/\/$/, "");
};

const buildPasswordResetUrl = (rawToken: string): string =>
  `${resolvePasswordResetBaseUrl()}/reset-password?token=${encodeURIComponent(rawToken)}`;

const postalAddressFooter = (): string => {
  const address = process.env.EMAIL_POSTAL_ADDRESS?.trim();
  return address
    ? `<p style="margin-top:24px;font-size:12px;color:#6B7280">Sudo Timetable · ${address}</p>`
    : "";
};

const renderPasswordResetEmail = (resetUrl: string): string => `<!doctype html>
<html lang="en">
  <body style="font-family:Arial,Helvetica,sans-serif;color:#111827;line-height:1.5">
    <h2 style="margin:0 0 12px">Reset your Sudo Timetable password</h2>
    <p>We received a request to reset the password for your account.</p>
    <p>Click the button below to choose a new password. This link expires in 60 minutes and can be used only once.</p>
    <p style="margin:24px 0">
      <a href="${resetUrl}" style="background:#2454D7;color:#ffffff;padding:10px 18px;text-decoration:none;border-radius:4px">Reset password</a>
    </p>
    <p>If the button does not work, copy and paste this address into your browser:</p>
    <p style="word-break:break-all"><a href="${resetUrl}">${resetUrl}</a></p>
    <p>If you did not request a password reset you can safely ignore this email.</p>
    ${postalAddressFooter()}
  </body>
</html>`;

authRouter.post("/login", authRateLimiter, loginWithEmailController);
authRouter.post(
  "/login/verify-otp",
  authRateLimiter,
  asyncHandler(async (request, response) => {
    const { otpChallengeId, code } = z
      .object({
        otpChallengeId: z.string().uuid(),
        code: z.string().trim().min(4).max(10),
      })
      .parse(request.body);
    const userId = await verifyLoginOtp(otpChallengeId, code);
    const session = await authService.issueSessionForUser(userId);
    const prisma = await getPrisma();
    await prisma.loginActivity
      .create({
        data: {
          userId: session.user.id,
          email: session.user.email,
          ipAddress: request.ip ?? null,
          userAgent: request.get("user-agent")?.slice(0, 250) ?? null,
          status: "Success",
        },
      })
      .catch(() => {});
    sendData(response, request, session);
  }),
);
authRouter.post("/google", authRateLimiter, loginWithGoogleController);
authRouter.get("/google/start", authRateLimiter, startGoogleRedirectController);
authRouter.get("/google/callback", googleRedirectCallbackController);
authRouter.post(
  "/google/exchange",
  authRateLimiter,
  exchangeGoogleRedirectCodeController,
);
authRouter.post("/register", authRateLimiter, registerWithEmailController);
authRouter.post("/register/google", authRateLimiter, registerWithGoogleController);
authRouter.post("/refresh", refreshTokenController);
authRouter.post("/logout", logoutController);
authRouter.get("/me", requireAuth, currentUserController);

authRouter.patch(
  "/me",
  requireAuth,
  asyncHandler(async (request, response) => {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const input = z
      .object({
        name: z.string().trim().min(1, "Name cannot be empty").max(120).optional(),
        email: z.string().trim().email("Enter a valid email address").max(255).optional(),
        phone: z.string().trim().max(32).nullable().optional(),
        preferredLocale: z.enum(["en", "hi", "as"]).optional(),
      })
      .parse(request.body);

    const prisma = await getPrisma();
    const existing = await prisma.user.findUnique({
      where: { id: request.auth.userId },
      select: { id: true, email: true, teacher: { select: { id: true } } },
    });
    if (!existing) throw new ApiError(404, "USER_NOT_FOUND", "User not found.");

    const normalizedEmail = input.email?.toLowerCase();
    if (normalizedEmail && normalizedEmail !== existing.email.toLowerCase()) {
      const conflict = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (conflict && conflict.id !== existing.id) {
        throw new ApiError(409, "EMAIL_IN_USE", "Another account already uses this email.");
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existing.id },
        data: {
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(normalizedEmail !== undefined ? { email: normalizedEmail } : {}),
          ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
          ...(input.preferredLocale !== undefined ? { preferredLocale: input.preferredLocale } : {}),
        },
      });

      if (existing.teacher && (input.name !== undefined || input.phone !== undefined)) {
        await tx.teacher.update({
          where: { id: existing.teacher.id },
          data: {
            ...(input.name !== undefined ? { fullName: input.name } : {}),
            ...(input.phone !== undefined ? { phone: input.phone || null } : {}),
          },
        });
      }
    });

    const { authService } = await import("./auth.service.js");
    const updated = await authService.currentUser(existing.id);
    sendData(response, request, updated);
  }),
);

authRouter.post(
  "/change-password",
  requireAuth,
  asyncHandler(async (request, response) => {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const { currentPassword, newPassword } = z
      .object({
        currentPassword: z.string().min(1).max(128),
        newPassword: z.string().min(8).max(128),
      })
      .parse(request.body);

    const prisma = await getPrisma();
    const user = await prisma.user.findUnique({ where: { id: request.auth.userId } });
    if (!user) throw new ApiError(404, "USER_NOT_FOUND", "User not found.");

    if (!user.passwordHash) {
      throw new ApiError(
        400,
        "NO_PASSWORD_SET",
        "This account has no password (signed up with Google). Use 'Forgot password' to set one.",
      );
    }
    const valid = await argon2.verify(user.passwordHash, currentPassword).catch(() => false);
    if (!valid) {
      throw new ApiError(400, "INVALID_CURRENT_PASSWORD", "Current password is incorrect.");
    }

    const passwordHash = await argon2.hash(newPassword, {
      memoryCost: 19456,
      parallelism: 1,
      timeCost: 2,
      type: argon2.argon2id,
    });

    await prisma.$transaction([
      prisma.user.update({ where: { id: user.id }, data: { passwordHash } }),
      prisma.refreshToken.deleteMany({ where: { userId: user.id } }),
    ]);

    sendData(response, request, { message: "Password updated successfully. Please sign in again." });
  }),
);

authRouter.post(
  "/forgot-password",
  authRateLimiter,
  asyncHandler(async (request, response) => {
    const { email } = z.object({ email: z.string().trim().email() }).parse(request.body);
    const normalizedEmail = email.toLowerCase();
    const prisma = await getPrisma();
    const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

    if (user) {
      const rawToken = randomBytes(32).toString("hex");
      const tokenHash = createHash("sha256").update(rawToken).digest("hex");
      const expiresAt = new Date(Date.now() + passwordResetTtlMs);

      // Invalidate any previously issued, still-unused reset links for this user.
      await prisma.passwordResetToken.updateMany({
        data: { usedAt: new Date() },
        where: { usedAt: null, userId: user.id },
      });

      await prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash, expiresAt },
      });

      const resetUrl = buildPasswordResetUrl(rawToken);
      const delivery = await sendEmailNotification({
        body: renderPasswordResetEmail(resetUrl),
        subject: "Reset your Sudo Timetable password",
        to: user.email,
      });

      if (delivery.status !== "sent") {
        console.error(
          `[auth] Password reset email for ${normalizedEmail} not delivered ` +
            `(status=${delivery.status}): ${delivery.error ?? "unknown error"}`,
        );
      } else {
        console.info(
          `[auth] Password reset email sent to ${normalizedEmail} (${delivery.providerMessageId ?? "no message id"}).`,
        );
      }

      // Do not expose plaintext token in production responses
      if (process.env.NODE_ENV !== "production") {
        console.info(`[auth] Password reset link generated for ${normalizedEmail}: ${resetUrl}`);
      }
    }

    // Constant message prevents email enumeration
    sendData(response, request, {
      message: "If an account exists for that email, a password reset link has been generated.",
    });
  }),
);

authRouter.post(
  "/reset-password",
  authRateLimiter,
  asyncHandler(async (request, response) => {
    const { token, newPassword } = z
      .object({
        token: z.string().min(16),
        newPassword: z.string().min(8).max(128),
      })
      .parse(request.body);

    const prisma = await getPrisma();
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new ApiError(400, "INVALID_RESET_TOKEN", "This password reset link is invalid or expired.");
    }

    const passwordHash = await argon2.hash(newPassword, {
      memoryCost: 19456,
      parallelism: 1,
      timeCost: 2,
      type: argon2.argon2id,
    });

    await prisma.$transaction([
      prisma.user.update({ where: { id: record.userId }, data: { passwordHash } }),
      prisma.passwordResetToken.update({ where: { id: record.id }, data: { usedAt: new Date() } }),
      prisma.refreshToken.deleteMany({ where: { userId: record.userId } }),
    ]);

    sendData(response, request, { message: "Password updated successfully. Please sign in again." });
  }),
);

// ── Active Sessions, Login Activity & TOTP MFA ───────────────────────────────
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function toBase32(buf: Buffer): string {
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return out;
}
function fromBase32(str: string): Buffer {
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const ch of str.toUpperCase().replace(/[^A-Z2-7]/g, "")) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}
function verifyTotpCode(secret: string, code: string): boolean {
  const key = fromBase32(secret);
  const step = Math.floor(Date.now() / 30_000);
  for (const offset of [-1, 0, 1]) {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(step + offset));
    const hmac = createHmac("sha1", key).update(counter).digest();
    const pos = hmac[hmac.length - 1]! & 0xf;
    const bin =
      ((hmac[pos]! & 0x7f) << 24) |
      ((hmac[pos + 1]! & 0xff) << 16) |
      ((hmac[pos + 2]! & 0xff) << 8) |
      (hmac[pos + 3]! & 0xff);
    const otp = String(bin % 1_000_000).padStart(6, "0");
    if (otp === code.trim()) return true;
  }
  return false;
}

authRouter.get(
  "/sessions",
  requireAuth,
  asyncHandler(async (request, response) => {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const prisma = await getPrisma();
    const sessions = await prisma.refreshToken.findMany({
      where: { userId: request.auth.userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: { id: true, createdAt: true, expiresAt: true },
      orderBy: { createdAt: "desc" },
    });
    sendData(response, request, sessions);
  }),
);

authRouter.delete(
  "/sessions/:id",
  requireAuth,
  asyncHandler(async (request, response) => {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const prisma = await getPrisma();
    await prisma.refreshToken.updateMany({
      where: { id: request.params.id, userId: request.auth.userId },
      data: { revokedAt: new Date() },
    });
    sendData(response, request, { revoked: true });
  }),
);

authRouter.get(
  "/login-activity",
  requireAuth,
  asyncHandler(async (request, response) => {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const prisma = await getPrisma();
    const logs = await prisma.loginActivity.findMany({
      where: { userId: request.auth.userId },
      orderBy: { createdAt: "desc" },
      take: 25,
    });
    sendData(response, request, logs);
  }),
);

authRouter.get(
  "/mfa/status",
  requireAuth,
  asyncHandler(async (request, response) => {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const prisma = await getPrisma();
    const user = await prisma.user.findUnique({
      where: { id: request.auth.userId },
      select: { mfaEnabled: true, preferredLocale: true },
    });
    const prefs = await getUserUiPreferences(request.auth.userId).catch(() => ({ mfaBackupHashes: [] }));
    sendData(response, request, {
      mfaEnabled: user?.mfaEnabled ?? false,
      preferredLocale: user?.preferredLocale ?? "en",
      backupCodesRemaining: prefs.mfaBackupHashes?.length ?? 0,
    });
  }),
);

authRouter.post(
  "/mfa/setup",
  requireAuth,
  asyncHandler(async (request, response) => {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const prisma = await getPrisma();
    const user = await prisma.user.findUnique({
      where: { id: request.auth.userId },
      select: { id: true, email: true },
    });
    if (!user) throw new ApiError(404, "USER_NOT_FOUND", "User not found.");
    const secret = toBase32(randomBytes(20));
    const { codes, hashes } = generateBackupCodes(8);
    await prisma.user.update({ where: { id: user.id }, data: { mfaSecret: secret } });
    await saveUserUiPreferences(user.id, { mfaBackupHashes: hashes });
    const otpauthUrl = `otpauth://totp/SudoTimetable:${encodeURIComponent(user.email)}?secret=${secret}&issuer=SudoTimetable`;
    sendData(response, request, { secret, otpauthUrl, backupCodes: codes });
  }),
);

authRouter.post(
  "/mfa/enable",
  requireAuth,
  asyncHandler(async (request, response) => {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const { code } = z.object({ code: z.string().length(6) }).parse(request.body);
    const prisma = await getPrisma();
    const user = await prisma.user.findUnique({
      where: { id: request.auth.userId },
      select: { id: true, mfaSecret: true },
    });
    if (!user?.mfaSecret) throw new ApiError(400, "MFA_NOT_SETUP", "Generate an MFA secret first.");
    if (!verifyTotpCode(user.mfaSecret, code)) {
      throw new ApiError(400, "INVALID_MFA_CODE", "Invalid 6-digit verification code.");
    }
    await prisma.user.update({ where: { id: user.id }, data: { mfaEnabled: true } });
    sendData(response, request, { mfaEnabled: true });
  }),
);

authRouter.post(
  "/mfa/disable",
  requireAuth,
  asyncHandler(async (request, response) => {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const prisma = await getPrisma();
    await prisma.user.update({
      where: { id: request.auth.userId },
      data: { mfaEnabled: false, mfaSecret: null },
    });
    sendData(response, request, { mfaEnabled: false });
  }),
);

// ── Per-User UI & Workspace Customizations ───────────────────────────────────
authRouter.get(
  "/preferences",
  requireAuth,
  asyncHandler(async (request, response) => {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const prefs = await getUserUiPreferences(request.auth.userId);
    sendData(response, request, prefs);
  }),
);

authRouter.put(
  "/preferences",
  requireAuth,
  asyncHandler(async (request, response) => {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const patch = userUiPreferencesSchema.parse(request.body);
    const updated = await saveUserUiPreferences(request.auth.userId, patch);
    sendData(response, request, updated);
  }),
);

authRouter.delete(
  "/preferences",
  requireAuth,
  asyncHandler(async (request, response) => {
    if (!request.auth) throw new ApiError(401, "AUTH_REQUIRED", "Authentication required.");
    const cleared = await resetUserUiPreferences(request.auth.userId);
    sendData(response, request, cleared);
  }),
);

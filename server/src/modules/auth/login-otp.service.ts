import { createHash, randomInt, randomUUID } from "node:crypto";
import { env } from "../../config/env.js";
import { getPrisma } from "../../config/prisma.js";
import { ApiError } from "../../utils/api-error.js";
import { deliveryService, sendEmailNotification } from "../notifications/delivery.service.js";
import { hashBackupCode, verifyTotpToken } from "./totp.service.js";
import { getUserUiPreferences, saveUserUiPreferences } from "./user-prefs.store.js";

interface PendingOtp {
  userId: string;
  codeHash: string;
  channel: "email" | "whatsapp" | "authenticator";
  expiresAt: number;
  attempts: number;
}

const pendingOtps = new Map<string, PendingOtp>();

const hashOtp = (code: string): string =>
  createHash("sha256").update(code).digest("hex");

const maskEmail = (email: string): string => {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "***";
  return `${local.slice(0, 2)}***@${domain}`;
};

const maskPhone = (phone: string): string =>
  phone.length <= 4 ? "****" : `${"*".repeat(phone.length - 4)}${phone.slice(-4)}`;

export async function issueLoginOtp({
  userId,
  email,
  phone,
  preferredChannel,
}: {
  userId: string;
  email: string;
  phone: string | null | undefined;
  preferredChannel: "email" | "whatsapp";
}): Promise<{
  requiresOtp: true;
  otpChallengeId: string;
  channel: "email" | "whatsapp";
  maskedDestination: string;
  devOtpPreview?: string;
}> {
  const channel: "email" | "whatsapp" =
    preferredChannel === "whatsapp" && phone ? "whatsapp" : "email";
  const code = String(randomInt(100000, 999999));
  const otpChallengeId = randomUUID();

  pendingOtps.set(otpChallengeId, {
    userId,
    codeHash: hashOtp(code),
    channel,
    expiresAt: Date.now() + 10 * 60_000,
    attempts: 0,
  });

  if (channel === "whatsapp" && phone) {
    await deliveryService.sendWhatsApp({
      to: phone,
      templateName: "sudo_timetable_login_otp",
      parameters: [code],
    });
  } else {
    await sendEmailNotification({
      to: email,
      subject: "Sudo Timetable — Your Login Verification Code",
      body: `<p>Your <strong>Sudo Timetable</strong> login verification code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px;color:#2454D7">${code}</p><p>This code expires in 10 minutes.</p>`,
    });
  }

  const maskedDestination = channel === "whatsapp" && phone ? maskPhone(phone) : maskEmail(email);

  if (env.NODE_ENV !== "production") {
    console.info(`[auth-otp] (${channel}) code for ${email}: ${code}`);
    return {
      requiresOtp: true,
      otpChallengeId,
      channel,
      maskedDestination,
      devOtpPreview: code,
    };
  }

  return {
    requiresOtp: true,
    otpChallengeId,
    channel,
    maskedDestination,
  };
}

export function issueTotpChallenge(userId: string): {
  requiresOtp: true;
  otpChallengeId: string;
  channel: "authenticator";
  maskedDestination: string;
} {
  const otpChallengeId = randomUUID();
  pendingOtps.set(otpChallengeId, {
    userId,
    codeHash: "",
    channel: "authenticator",
    expiresAt: Date.now() + 10 * 60_000,
    attempts: 0,
  });
  return {
    requiresOtp: true,
    otpChallengeId,
    channel: "authenticator",
    maskedDestination: "Authenticator App (or backup code)",
  };
}

export async function verifyLoginOtp(otpChallengeId: string, code: string): Promise<string> {
  const record = pendingOtps.get(otpChallengeId);
  if (!record || record.expiresAt < Date.now()) {
    pendingOtps.delete(otpChallengeId);
    throw new ApiError(400, "OTP_EXPIRED", "Verification code expired. Please sign in again.");
  }

  record.attempts += 1;
  if (record.attempts > 5) {
    pendingOtps.delete(otpChallengeId);
    throw new ApiError(429, "OTP_TOO_MANY_ATTEMPTS", "Too many failed attempts. Please sign in again.");
  }

  if (record.channel === "authenticator") {
    const prisma = await getPrisma();
    const user = await prisma.user.findUnique({
      where: { id: record.userId },
      select: { mfaEnabled: true, mfaSecret: true },
    });
    if (!user?.mfaEnabled || !user.mfaSecret) {
      pendingOtps.delete(otpChallengeId);
      throw new ApiError(400, "MFA_NOT_ENABLED", "Authenticator MFA is not enabled.");
    }
    if (verifyTotpToken(user.mfaSecret, code)) {
      pendingOtps.delete(otpChallengeId);
      return record.userId;
    }
    const prefs = await getUserUiPreferences(record.userId);
    const candidateHash = hashBackupCode(code);
    const hashes = prefs.mfaBackupHashes ?? [];
    if (hashes.includes(candidateHash)) {
      await saveUserUiPreferences(record.userId, {
        mfaBackupHashes: hashes.filter((h) => h !== candidateHash),
      });
      pendingOtps.delete(otpChallengeId);
      return record.userId;
    }
    throw new ApiError(400, "INVALID_OTP", "Incorrect authenticator or backup code.");
  }

  if (record.codeHash !== hashOtp(code.trim())) {
    throw new ApiError(400, "INVALID_OTP", "Incorrect verification code.");
  }

  pendingOtps.delete(otpChallengeId);
  return record.userId;
}

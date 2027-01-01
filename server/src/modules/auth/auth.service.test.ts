import { UserRole } from "@prisma/client";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { getPrisma } from "../../config/prisma.js";
import type { ApiError } from "../../utils/api-error.js";
import { authService } from "./auth.service.js";
import {
  createAuthTestPrisma,
  createTestUser,
  type AuthTestDatabase,
} from "./auth.test-helpers.js";
import { resetGoogleAuthCodesForTests } from "./google-auth-code.service.js";
import { verifyGoogleIdToken } from "./google-oauth.service.js";
import { hashRefreshToken } from "./token.service.js";

vi.mock("../../config/prisma.js", () => ({
  getPrisma: vi.fn(),
}));

vi.mock("./google-oauth.service.js", () => ({
  verifyGoogleIdToken: vi.fn(),
}));

const mockedGetPrisma = vi.mocked(getPrisma);
const mockedVerifyGoogleIdToken = vi.mocked(verifyGoogleIdToken);

beforeEach(() => {
  resetGoogleAuthCodesForTests();
  mockedVerifyGoogleIdToken.mockReset();
});

const setupAuthTest = async (): Promise<AuthTestDatabase> => {
  const user = await createTestUser({
    email: "teacher@school.test",
    role: UserRole.Teacher,
  });
  const database: AuthTestDatabase = {
    refreshTokens: [],
    users: [user],
  };

  mockedGetPrisma.mockResolvedValue(
    createAuthTestPrisma(database) as unknown as Awaited<ReturnType<typeof getPrisma>>,
  );

  return database;
};

describe("authService", () => {
  it("logs in with valid email and password", async () => {
    await setupAuthTest();

    const session = await authService.loginWithEmail({
      email: "teacher@school.test",
      password: "CorrectHorseBatteryStaple#2026",
    });

    expect(session.accessToken).toEqual(expect.any(String));
    expect(session.refreshToken).toEqual(expect.any(String));
    expect(session.user.email).toBe("teacher@school.test");
    expect(session.user).not.toHaveProperty("passwordHash");
  });

  it("uses generic failure for invalid passwords", async () => {
    await setupAuthTest();

    await expect(
      authService.loginWithEmail({
        email: "teacher@school.test",
        password: "wrong-password",
      }),
    ).rejects.toMatchObject({
      code: "AUTH_INVALID_CREDENTIALS",
      statusCode: 401,
    } satisfies Partial<ApiError>);
  });

  it("rotates refresh tokens", async () => {
    const database = await setupAuthTest();
    const firstSession = await authService.loginWithEmail({
      email: "teacher@school.test",
      password: "CorrectHorseBatteryStaple#2026",
    });

    const secondSession = await authService.refreshSession({
      refreshToken: firstSession.refreshToken,
    });

    const oldTokenHash = hashRefreshToken(firstSession.refreshToken);
    const oldStoredToken = database.refreshTokens.find(
      (token) => token.tokenHash === oldTokenHash,
    );

    expect(secondSession.refreshToken).not.toBe(firstSession.refreshToken);
    expect(oldStoredToken?.revokedAt).toBeInstanceOf(Date);
    expect(database.refreshTokens).toHaveLength(2);
  });

  it("revokes refresh tokens on logout", async () => {
    const database = await setupAuthTest();
    const session = await authService.loginWithEmail({
      email: "teacher@school.test",
      password: "CorrectHorseBatteryStaple#2026",
    });

    await authService.logout({ refreshToken: session.refreshToken });

    const storedToken = database.refreshTokens.find(
      (token) => token.tokenHash === hashRefreshToken(session.refreshToken),
    );

    expect(storedToken?.revokedAt).toBeInstanceOf(Date);
    await expect(
      authService.refreshSession({ refreshToken: session.refreshToken }),
    ).rejects.toMatchObject({
      code: "REFRESH_TOKEN_INVALID",
      statusCode: 401,
    } satisfies Partial<ApiError>);
  });

  it("logs in an existing Google account", async () => {
    const googleUser = await createTestUser({
      email: "google.teacher@school.test",
      googleId: "google-user-123",
    });
    const database: AuthTestDatabase = {
      refreshTokens: [],
      schoolMemberships: [{ id: "membership-1", userId: googleUser.id }],
      users: [googleUser],
    };

    mockedGetPrisma.mockResolvedValue(
      createAuthTestPrisma(database) as unknown as Awaited<ReturnType<typeof getPrisma>>,
    );
    mockedVerifyGoogleIdToken.mockResolvedValue({
      email: "google.teacher@school.test",
      googleId: "google-user-123",
      name: "Google Teacher",
    });

    const session = await authService.loginWithGoogle({ idToken: "google-id-token" });

    expect(session.user.email).toBe("google.teacher@school.test");
    expect(session.refreshToken).toEqual(expect.any(String));
  });

  it("rejects Google sign-in for identities with no school membership", async () => {
    const database: AuthTestDatabase = {
      refreshTokens: [],
      users: [],
    };

    mockedGetPrisma.mockResolvedValue(
      createAuthTestPrisma(database) as unknown as Awaited<ReturnType<typeof getPrisma>>,
    );
    mockedVerifyGoogleIdToken.mockResolvedValue({
      email: "unknown@school.test",
      googleId: "unknown-google-user",
      name: "Unknown Teacher",
    });

    await expect(
      authService.loginWithGoogle({ idToken: "google-id-token" }),
    ).rejects.toMatchObject({
      code: "NOT_INSTITUTION_MEMBER",
      statusCode: 403,
    } satisfies Partial<ApiError>);
    expect(database.users).toHaveLength(0);
  });

  it("rejects Google sign-in for existing users without a school", async () => {
    const outsider = await createTestUser({
      email: "outsider@school.test",
      googleId: "outsider-google-id",
    });
    const database: AuthTestDatabase = {
      refreshTokens: [],
      users: [outsider],
    };

    mockedGetPrisma.mockResolvedValue(
      createAuthTestPrisma(database) as unknown as Awaited<ReturnType<typeof getPrisma>>,
    );
    mockedVerifyGoogleIdToken.mockResolvedValue({
      email: "outsider@school.test",
      googleId: "outsider-google-id",
      name: "Outsider",
    });

    await expect(
      authService.loginWithGoogle({ idToken: "google-id-token" }),
    ).rejects.toMatchObject({
      code: "NOT_INSTITUTION_MEMBER",
      statusCode: 403,
    } satisfies Partial<ApiError>);
  });

  it("links an existing email account to its verified Google identity", async () => {
    const existingUser = await createTestUser({
      email: "link.me@school.test",
      googleId: null,
    });
    const database: AuthTestDatabase = {
      refreshTokens: [],
      schoolMemberships: [{ id: "membership-2", userId: existingUser.id }],
      users: [existingUser],
    };

    mockedGetPrisma.mockResolvedValue(
      createAuthTestPrisma(database) as unknown as Awaited<ReturnType<typeof getPrisma>>,
    );
    mockedVerifyGoogleIdToken.mockResolvedValue({
      email: existingUser.email,
      googleId: "new-google-id",
      name: "Linked Teacher",
    });

    const session = await authService.loginWithGoogle({
      idToken: "google-id-token",
    });

    expect(session.user.id).toBe(existingUser.id);
    expect(database.users[0]?.googleId).toBe("new-google-id");
  });

  it("exchanges a redirect code once and rejects reuse", async () => {
    const redirectUser = await createTestUser({
      email: "redirect@school.test",
      googleId: "redirect-google-id",
    });
    const database: AuthTestDatabase = {
      refreshTokens: [],
      schoolMemberships: [{ id: "membership-3", userId: redirectUser.id }],
      users: [redirectUser],
    };

    mockedGetPrisma.mockResolvedValue(
      createAuthTestPrisma(database) as unknown as Awaited<ReturnType<typeof getPrisma>>,
    );

    const code = await authService.createGoogleRedirectCode({
      email: "redirect@school.test",
      googleId: "redirect-google-id",
      name: "Redirect Teacher",
    });
    const session = await authService.exchangeGoogleRedirectCode({ code });

    expect(session.user.email).toBe("redirect@school.test");
    await expect(
      authService.exchangeGoogleRedirectCode({ code }),
    ).rejects.toMatchObject({
      code: "GOOGLE_AUTH_CODE_INVALID",
      statusCode: 401,
    } satisfies Partial<ApiError>);
  });
});

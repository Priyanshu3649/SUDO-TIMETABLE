import { z } from "zod";
import { getPrisma } from "../../config/prisma.js";

export const userUiPreferencesSchema = z.object({
  viewMode: z.enum(["user", "developer"]).optional(),
  sidebarWidth: z.number().int().min(140).max(420).optional(),
  rightPanelWidth: z.number().int().min(180).max(460).optional(),
  dashboardSplitPct: z.number().int().min(25).max(75).optional(),
  fieldSize: z.enum(["compact", "normal", "large"]).optional(),
  fontSize: z.enum(["xs", "sm", "md", "lg", "xl", "2xl"]).optional(),
  cellPadding: z.enum(["compact", "normal", "spacious"]).optional(),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  showTeacherCodes: z.boolean().optional(),
  showFreeLabel: z.boolean().optional(),
  showSunday: z.boolean().optional(),
  defaultTimetableView: z.enum(["/timetable-grid", "/schedule"]).optional(),
  mfaChannel: z.enum(["off", "email", "whatsapp"]).optional(),
  mfaBackupHashes: z.array(z.string()).optional(),
  customSubjectColors: z.record(z.string(), z.string()).optional(),
});

export type UserUiPreferences = z.infer<typeof userUiPreferencesSchema>;

let tableReady = false;

async function ensureTable(): Promise<void> {
  if (tableReady) return;
  const prisma = await getPrisma();
  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS user_ui_preferences (
      user_id CHAR(36) PRIMARY KEY,
      prefs_json JSON NOT NULL,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    )
  `);
  tableReady = true;
}

export async function getUserUiPreferences(userId: string): Promise<UserUiPreferences> {
  await ensureTable();
  const prisma = await getPrisma();
  const rows = await prisma.$queryRawUnsafe<Array<{ prefs_json: string | UserUiPreferences }>>(
    "SELECT prefs_json FROM user_ui_preferences WHERE user_id = ? LIMIT 1",
    userId,
  );
  if (!rows.length) return {};
  const raw = rows[0]!.prefs_json;
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    return userUiPreferencesSchema.parse(parsed ?? {});
  } catch {
    return {};
  }
}

export async function saveUserUiPreferences(
  userId: string,
  patch: UserUiPreferences,
): Promise<UserUiPreferences> {
  await ensureTable();
  const current = await getUserUiPreferences(userId);
  const merged: UserUiPreferences = {
    ...current,
    ...patch,
    customSubjectColors: {
      ...(current.customSubjectColors ?? {}),
      ...(patch.customSubjectColors ?? {}),
    },
  };
  const json = JSON.stringify(merged);
  const prisma = await getPrisma();
  await prisma.$executeRawUnsafe(
    `INSERT INTO user_ui_preferences (user_id, prefs_json) VALUES (?, ?)
     ON DUPLICATE KEY UPDATE prefs_json = VALUES(prefs_json)`,
    userId,
    json,
  );
  return merged;
}

export async function resetUserUiPreferences(userId: string): Promise<UserUiPreferences> {
  await ensureTable();
  const prisma = await getPrisma();
  await prisma.$executeRawUnsafe("DELETE FROM user_ui_preferences WHERE user_id = ?", userId);
  return {};
}

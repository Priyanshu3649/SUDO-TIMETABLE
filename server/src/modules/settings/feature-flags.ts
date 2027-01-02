import fs from "node:fs";
import path from "node:path";

export type FeatureFlags = {
  aiAssistant: boolean;
  voiceAssistant: boolean;
  twoFactorAuth: boolean;
  setupReadiness: boolean;
  commandPalette: boolean;
};

const DEFAULT_FLAGS: FeatureFlags = {
  aiAssistant: true,
  voiceAssistant: true,
  twoFactorAuth: true,
  setupReadiness: true,
  commandPalette: true,
};

const DATA_FILE = path.resolve(process.cwd(), "data/feature-flags.json");

export function readFeatureFlags(): FeatureFlags {
  try {
    if (!fs.existsSync(DATA_FILE)) return { ...DEFAULT_FLAGS };
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, "utf8")) as Partial<FeatureFlags>;
    return { ...DEFAULT_FLAGS, ...parsed };
  } catch {
    return { ...DEFAULT_FLAGS };
  }
}

export function updateFeatureFlags(patch: Partial<FeatureFlags>): FeatureFlags {
  const next = { ...readFeatureFlags(), ...patch };
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(next, null, 2));
  return next;
}

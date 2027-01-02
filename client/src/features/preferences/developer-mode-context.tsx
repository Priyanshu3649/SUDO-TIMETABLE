import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

import { useAuth } from "@/features/auth/auth-context";
import { apiRequest } from "@/lib/api";

export type ViewMode = "user" | "developer";

export type FontSizePreset = "xs" | "sm" | "md" | "lg" | "xl" | "2xl";

export const FONT_SIZE_PX: Record<FontSizePreset, string> = {
  xs: "13px",
  sm: "14.5px",
  md: "16px",
  lg: "18px",
  xl: "20px",
  "2xl": "22px",
};

export interface DeveloperLayoutState {
  viewMode: ViewMode;
  sidebarWidth: number;
  rightPanelWidth: number;
  dashboardSplitPct: number;
  fieldSize: "compact" | "normal" | "large";
  fontSize: FontSizePreset;
  cellPadding: "compact" | "normal" | "spacious";
  accentColor: string;
  customSubjectColors: Record<string, string>;
}

const DEFAULT_STATE: DeveloperLayoutState = {
  viewMode: "user",
  sidebarWidth: 192,
  rightPanelWidth: 240,
  dashboardSplitPct: 50,
  fieldSize: "normal",
  fontSize: "md",
  cellPadding: "normal",
  accentColor: "#2454D7",
  customSubjectColors: {},
};

interface DeveloperModeContextValue {
  canUseDeveloperView: boolean;
  isDeveloperView: boolean;
  state: DeveloperLayoutState;
  customizerOpen: boolean;
  setCustomizerOpen: (open: boolean) => void;
  setViewMode: (mode: ViewMode) => void;
  setSidebarWidth: (width: number) => void;
  setRightPanelWidth: (width: number) => void;
  setDashboardSplitPct: (pct: number) => void;
  setFieldSize: (size: DeveloperLayoutState["fieldSize"]) => void;
  setFontSize: (size: DeveloperLayoutState["fontSize"]) => void;
  setCellPadding: (padding: DeveloperLayoutState["cellPadding"]) => void;
  setAccentColor: (color: string) => void;
  setCustomSubjectColor: (subjectId: string, color: string) => void;
  applyExternalPreferences: (prefs: Record<string, unknown>) => void;
  resetLayout: () => void;
}

const DeveloperModeContext = createContext<DeveloperModeContextValue | null>(null);

export function DeveloperModeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const canUseDeveloperView = Boolean(user);
  const storageKey = `sudo-timetable.user-layout.${user?.id ?? "guest"}`;

  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [state, setState] = useState<DeveloperLayoutState>(DEFAULT_STATE);
  const syncTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Load local + server preferences whenever user changes
  useEffect(() => {
    let loaded = DEFAULT_STATE;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        loaded = { ...DEFAULT_STATE, ...(JSON.parse(raw) as Partial<DeveloperLayoutState>) };
      }
    } catch {
      // ignore storage errors
    }
    setState(loaded);

    if (!user?.id) return;
    apiRequest<Partial<DeveloperLayoutState>>("/api/auth/preferences")
      .then((serverPrefs) => {
        if (serverPrefs && Object.keys(serverPrefs).length > 0) {
          setState((prev) => ({
            ...prev,
            ...serverPrefs,
            customSubjectColors: {
              ...prev.customSubjectColors,
              ...(serverPrefs.customSubjectColors ?? {}),
            },
          }));
        }
      })
      .catch(() => {
        // ignore if offline or unauthenticated
      });
  }, [storageKey, user?.id]);

  // Persist to localStorage + apply root CSS variables
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
    const root = document.documentElement.style;
    const fieldPx = state.fieldSize === "compact" ? "28px" : state.fieldSize === "large" ? "40px" : "32px";
    const fontPx = FONT_SIZE_PX[state.fontSize] ?? "16px";
    root.fontSize = fontPx;
    root.setProperty("--ui-field-height", fieldPx);
    root.setProperty("--ui-font-size", fontPx);
    root.setProperty("--ui-accent", state.accentColor || "#2454D7");
  }, [state, storageKey]);

  const persistToServer = useCallback(
    (patch: Partial<DeveloperLayoutState>) => {
      if (!user?.id) return;
      if (syncTimer.current) clearTimeout(syncTimer.current);
      syncTimer.current = setTimeout(() => {
        apiRequest("/api/auth/preferences", {
          method: "PUT",
          body: JSON.stringify(patch),
        }).catch(() => {});
      }, 300);
    },
    [user?.id],
  );

  const isDeveloperView = canUseDeveloperView && state.viewMode === "developer";

  const setViewMode = useCallback(
    (viewMode: ViewMode) => {
      if (!canUseDeveloperView) return;
      setState((prev) => ({ ...prev, viewMode }));
      persistToServer({ viewMode });
    },
    [canUseDeveloperView, persistToServer],
  );

  const setSidebarWidth = useCallback(
    (sidebarWidth: number) => {
      const clamped = Math.max(140, Math.min(420, Math.round(sidebarWidth)));
      setState((prev) => ({ ...prev, sidebarWidth: clamped }));
      persistToServer({ sidebarWidth: clamped });
    },
    [persistToServer],
  );

  const setRightPanelWidth = useCallback(
    (rightPanelWidth: number) => {
      const clamped = Math.max(180, Math.min(460, Math.round(rightPanelWidth)));
      setState((prev) => ({ ...prev, rightPanelWidth: clamped }));
      persistToServer({ rightPanelWidth: clamped });
    },
    [persistToServer],
  );

  const setDashboardSplitPct = useCallback(
    (dashboardSplitPct: number) => {
      const clamped = Math.max(25, Math.min(75, Math.round(dashboardSplitPct)));
      setState((prev) => ({ ...prev, dashboardSplitPct: clamped }));
      persistToServer({ dashboardSplitPct: clamped });
    },
    [persistToServer],
  );

  const setFieldSize = useCallback(
    (fieldSize: DeveloperLayoutState["fieldSize"]) => {
      setState((prev) => ({ ...prev, fieldSize }));
      persistToServer({ fieldSize });
    },
    [persistToServer],
  );

  const setFontSize = useCallback(
    (fontSize: DeveloperLayoutState["fontSize"]) => {
      setState((prev) => ({ ...prev, fontSize }));
      persistToServer({ fontSize });
    },
    [persistToServer],
  );

  const setCellPadding = useCallback(
    (cellPadding: DeveloperLayoutState["cellPadding"]) => {
      setState((prev) => ({ ...prev, cellPadding }));
      persistToServer({ cellPadding });
    },
    [persistToServer],
  );

  const setAccentColor = useCallback(
    (accentColor: string) => {
      setState((prev) => ({ ...prev, accentColor }));
      persistToServer({ accentColor });
    },
    [persistToServer],
  );

  const setCustomSubjectColor = useCallback(
    (subjectId: string, color: string) => {
      setState((prev) => {
        const nextColors = { ...prev.customSubjectColors, [subjectId]: color };
        persistToServer({ customSubjectColors: nextColors });
        return { ...prev, customSubjectColors: nextColors };
      });
    },
    [persistToServer],
  );

  const applyExternalPreferences = useCallback((prefs: Record<string, unknown>) => {
    if (Object.keys(prefs).length === 0) {
      setState((prev) => ({ ...DEFAULT_STATE, viewMode: prev.viewMode }));
      return;
    }
    setState((prev) => ({
      ...prev,
      ...(prefs as Partial<DeveloperLayoutState>),
      customSubjectColors: {
        ...prev.customSubjectColors,
        ...((prefs.customSubjectColors as Record<string, string> | undefined) ?? {}),
      },
    }));
  }, []);

  const resetLayout = useCallback(() => {
    setState((prev) => ({
      ...DEFAULT_STATE,
      viewMode: prev.viewMode,
    }));
    if (user?.id) {
      apiRequest("/api/auth/preferences", { method: "DELETE" }).catch(() => {});
    }
  }, [user?.id]);

  return (
    <DeveloperModeContext.Provider
      value={{
        canUseDeveloperView,
        isDeveloperView,
        state,
        customizerOpen,
        setCustomizerOpen,
        setViewMode,
        setSidebarWidth,
        setRightPanelWidth,
        setDashboardSplitPct,
        setFieldSize,
        setFontSize,
        setCellPadding,
        setAccentColor,
        setCustomSubjectColor,
        applyExternalPreferences,
        resetLayout,
      }}
    >
      {children}
    </DeveloperModeContext.Provider>
  );
}

export function useDeveloperMode(): DeveloperModeContextValue {
  const ctx = useContext(DeveloperModeContext);
  if (!ctx) {
    return {
      canUseDeveloperView: false,
      isDeveloperView: false,
      state: DEFAULT_STATE,
      customizerOpen: false,
      setCustomizerOpen: () => {},
      setViewMode: () => {},
      setSidebarWidth: () => {},
      setRightPanelWidth: () => {},
      setDashboardSplitPct: () => {},
      setFieldSize: () => {},
      setFontSize: () => {},
      setCellPadding: () => {},
      setAccentColor: () => {},
      setCustomSubjectColor: () => {},
      applyExternalPreferences: () => {},
      resetLayout: () => {},
    };
  }
  return ctx;
}

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";

import { useAuth } from "@/features/auth/auth-context";

export type ViewMode = "user" | "developer";

export interface DeveloperLayoutState {
  viewMode: ViewMode;
  sidebarWidth: number;
  rightPanelWidth: number;
  dashboardSplitPct: number;
  cellPadding: "compact" | "normal" | "spacious";
  customSubjectColors: Record<string, string>;
}

const STORAGE_KEY = "sudo-timetable.dev-layout";

const DEFAULT_STATE: DeveloperLayoutState = {
  viewMode: "user",
  sidebarWidth: 192,
  rightPanelWidth: 240,
  dashboardSplitPct: 50,
  cellPadding: "normal",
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
  setCellPadding: (padding: DeveloperLayoutState["cellPadding"]) => void;
  setCustomSubjectColor: (subjectId: string, color: string) => void;
  resetLayout: () => void;
}

const DeveloperModeContext = createContext<DeveloperModeContextValue | null>(null);

export function DeveloperModeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const canUseDeveloperView =
    user?.role === "PlatformAdmin" || user?.role === "SuperAdmin";

  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [state, setState] = useState<DeveloperLayoutState>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_STATE, ...(JSON.parse(raw) as Partial<DeveloperLayoutState>) };
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_STATE;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  const isDeveloperView = canUseDeveloperView && state.viewMode === "developer";

  const setViewMode = useCallback(
    (viewMode: ViewMode) => {
      if (!canUseDeveloperView) return;
      setState((prev) => ({ ...prev, viewMode }));
    },
    [canUseDeveloperView],
  );

  const setSidebarWidth = useCallback((sidebarWidth: number) => {
    const clamped = Math.max(140, Math.min(420, Math.round(sidebarWidth)));
    setState((prev) => ({ ...prev, sidebarWidth: clamped }));
  }, []);

  const setRightPanelWidth = useCallback((rightPanelWidth: number) => {
    const clamped = Math.max(180, Math.min(460, Math.round(rightPanelWidth)));
    setState((prev) => ({ ...prev, rightPanelWidth: clamped }));
  }, []);

  const setDashboardSplitPct = useCallback((dashboardSplitPct: number) => {
    const clamped = Math.max(25, Math.min(75, Math.round(dashboardSplitPct)));
    setState((prev) => ({ ...prev, dashboardSplitPct: clamped }));
  }, []);

  const setCellPadding = useCallback((cellPadding: DeveloperLayoutState["cellPadding"]) => {
    setState((prev) => ({ ...prev, cellPadding }));
  }, []);

  const setCustomSubjectColor = useCallback((subjectId: string, color: string) => {
    setState((prev) => ({
      ...prev,
      customSubjectColors: { ...prev.customSubjectColors, [subjectId]: color },
    }));
  }, []);

  const resetLayout = useCallback(() => {
    setState((prev) => ({
      ...DEFAULT_STATE,
      viewMode: prev.viewMode,
    }));
  }, []);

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
        setCellPadding,
        setCustomSubjectColor,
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
      setCellPadding: () => {},
      setCustomSubjectColor: () => {},
      resetLayout: () => {},
    };
  }
  return ctx;
}

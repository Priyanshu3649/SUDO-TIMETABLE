import { motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { Outlet, useLocation } from "react-router";

import { DeveloperCustomizerModal } from "@/components/ui/developer-customizer-modal";
import { GlobalVoiceAssistant } from "@/components/ui/global-voice-assistant";
import { GuidedTour } from "@/components/ui/guided-tour";
import { SectionErrorBoundary } from "@/components/ui/section-error-boundary";
import { useSchool } from "@/features/schools/school-context";
import { useAuth } from "@/features/auth/auth-context";
import type { AuthRole } from "@/features/auth/auth-types";

import { BottomNavigation } from "./bottom-navigation";
import { ContextualSidebar } from "./contextual-sidebar";
import { KeyboardNavigator } from "./KeyboardNavigator";
import { TopNav } from "./top-nav";

export const AppShell = ({ role }: { role?: AuthRole | null }) => {
  const location = useLocation();
  const { activeWorkspaceRole } = useSchool();
  const { viewRole } = useAuth();
  const mainRef = useRef<HTMLElement | null>(null);
  const scrollPositions = useRef<Map<string, number>>(new Map());
  // Explicit `role` prop wins, then the manually selected view, then the workspace role.
  const effectiveRole = role ?? viewRole ?? activeWorkspaceRole;

  useEffect(() => {
    const el = mainRef.current;
    const positions = scrollPositions.current;
    if (!el) return;
    const saved = positions.get(location.pathname) ?? 0;
    el.scrollTo({ top: saved });
    return () => {
      positions.set(location.pathname, el.scrollTop);
    };
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen flex-col bg-[#C9DFEF]">
      <a
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-[#2454D7] focus:px-3 focus:py-1.5 focus:text-xs focus:font-medium focus:text-white"
        href="#main-content"
      >
        Skip to content
      </a>

      {/* Sticky top navigation */}
      <TopNav role={effectiveRole} />

      {/* Body: sidebar + main */}
      <div className="flex flex-1 min-h-0">
        <ContextualSidebar role={effectiveRole} />

        <main
          ref={mainRef}
          className="flex-1 min-w-0 overflow-x-hidden overflow-y-auto pb-28 lg:pb-10"
          id="main-content"
          tabIndex={-1}
        >
          <div className="p-2 sm:p-3">
            <SectionErrorBoundary sectionName="Page content">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.14, ease: "easeOut" }}
              >
                <Outlet />
              </motion.div>
            </SectionErrorBoundary>
          </div>
        </main>
      </div>

      <KeyboardNavigator role={effectiveRole} />

      <DeveloperCustomizerModal />

      <GlobalVoiceAssistant />

      <GuidedTour role={effectiveRole} />

      {/* Mobile bottom nav */}
      <BottomNavigation role={effectiveRole} />
    </div>
  );
};

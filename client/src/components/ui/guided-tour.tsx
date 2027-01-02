import { Compass, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router";

import { useAuth } from "@/features/auth/auth-context";
import type { AuthRole } from "@/features/auth/auth-types";

interface TourStep {
  id: string;
  route: string;
  title: string;
  instruction: string;
  description: string;
  highlightSelector?: string;
}

const ADMIN_TOUR_STEPS: TourStep[] = [
  {
    id: "dashboard",
    route: "/dashboard",
    title: "1. School Dashboard & Power BI Analytics",
    instruction: "Click any summary card or hover over the Power BI charts below.",
    description:
      "Your central command center showing live teacher/class/room counts, department lecture share, room seat occupancy, and quick actions.",
    highlightSelector: "main",
  },
  {
    id: "interactive-grid",
    route: "/timetable-grid",
    title: "2. Interactive Timetable Grid",
    instruction: "Click any lecture cell to edit/swap/cancel, or click '-' on a column header to hide Assembly/Lunch.",
    description:
      "Days are in rows and Periods in columns. You can also auto-generate conflict-free timetables and print clean A4 sheets.",
    highlightSelector: "a[href='/timetable-grid']",
  },
  {
    id: "schedule-editor",
    route: "/schedule",
    title: "3. Timetable Editor & Filterable Legend",
    instruction: "Switch between Single Class and All Classes, or filter short codes (e.g. ACC, SIM) in the Legend below.",
    description:
      "View and print all classes together on A4 landscape sheets with optional Assembly and Lunch toggles.",
  },
  {
    id: "classes",
    route: "/classes",
    title: "4. Classes, Sections & Class Teacher List",
    instruction: "Assign a Class Teacher (CT) for Period 1 daily, or click 'Print Class–Class Teacher List (A4)'.",
    description:
      "Manage grades, sections, streams, and generate a printable A4 directory of all classes and their class teachers.",
  },
  {
    id: "teachers",
    route: "/teachers",
    title: "5. Teachers & Atomic Teacher Switch",
    instruction: "Use 'Switch / Replace Teacher' to replace a departing teacher everywhere in one click.",
    description:
      "Automatically updates timetables, class-teacher assignments, duties, and substitutions across the database without duplicates.",
  },
  {
    id: "absences",
    route: "/absences",
    title: "6. Absences & Substitutions",
    instruction: "Mark a teacher absent to auto-queue pending substitutions, or delete an absence to restore them.",
    description:
      "Keeps daily teacher availability and substitution arrangements synchronized in real time.",
  },
  {
    id: "reports",
    route: "/reports",
    title: "7. Reports Center (Weekly / Monthly / Annual)",
    instruction: "Choose a Report Type and Period, then export CSV or print A4 reports.",
    description:
      "Generate workload, substitution fairness, and room seat occupancy reports with live charts.",
  },
  {
    id: "profile-voice",
    route: "/profile",
    title: "8. Personal Customization, 2FA & Voice Assistant",
    instruction: "Configure Email/WhatsApp OTP 2FA, font sizes (XS–2XL), or click the 40×40 microphone button at bottom-left!",
    description:
      "Customize your own login via the Customizer or by speaking to the Gemini Voice Assistant (e.g. 'Go to timetable page').",
    highlightSelector: "button[aria-label='Global Voice Assistant']",
  },
];

const TEACHER_TOUR_STEPS: TourStep[] = [
  {
    id: "t-dashboard",
    route: "/dashboard",
    title: "1. My Teaching Dashboard",
    instruction: "Review your scheduled lectures, classes taught, and today's arrangements.",
    description:
      "Shows only your own teaching metrics, assigned classes, and quick shortcuts.",
    highlightSelector: "main",
  },
  {
    id: "t-grid",
    route: "/timetable-grid",
    title: "2. My Interactive Timetable Grid",
    instruction: "Select any of your classes to view the weekly Day × Period timetable and filterable Legend.",
    description:
      "You can hide unused columns like Assembly or Lunch and print your class timetable on A4.",
    highlightSelector: "a[href='/timetable-grid']",
  },
  {
    id: "t-requests",
    route: "/requests",
    title: "3. My Schedule Requests",
    instruction: "Submit timetable change or swap requests for admin approval.",
    description:
      "Track pending, approved, or rejected requests in one place.",
  },
  {
    id: "t-profile",
    route: "/profile",
    title: "4. Profile, 2FA, Customizer & Voice Assistant",
    instruction: "Enable Email/WhatsApp OTP 2FA, adjust your font size, or click the 40×40 mic button at bottom-left.",
    description:
      "You can customize your own login layout and ask the Voice Assistant about your schedule anytime.",
    highlightSelector: "button[aria-label='Global Voice Assistant']",
  },
];

export const TOUR_OPEN_EVENT = "sudo-timetable:start-tour";

export function startGuidedTour() {
  window.dispatchEvent(new CustomEvent(TOUR_OPEN_EVENT));
}

export function GuidedTour({ role }: { role: AuthRole | null | undefined }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isTeacher = role === "Teacher" || role === "PersonalTeacher";
  const steps = isTeacher ? TEACHER_TOUR_STEPS : ADMIN_TOUR_STEPS;
  const storageKey = `sudo-timetable.tour-completed.${user?.id ?? "guest"}`;

  const [open, setOpen] = useState(false);
  const [stepIdx, setStepIdx] = useState(0);

  // Auto-open on first login for this user
  useEffect(() => {
    if (!user?.id) return;
    try {
      const done = localStorage.getItem(storageKey);
      if (!done) {
        setStepIdx(0);
        setOpen(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [storageKey, user?.id]);

  // Allow manual restart from TopNav "Tour" button
  useEffect(() => {
    const handler = () => {
      setStepIdx(0);
      setOpen(true);
      navigate(steps[0]!.route);
    };
    window.addEventListener(TOUR_OPEN_EVENT, handler);
    return () => window.removeEventListener(TOUR_OPEN_EVENT, handler);
  }, [navigate, steps]);

  const currentStep = steps[stepIdx];

  // Highlight target element if present on screen
  useEffect(() => {
    if (!open || !currentStep?.highlightSelector) return;
    const el = document.querySelector(currentStep.highlightSelector) as HTMLElement | null;
    if (!el) return;
    const prevOutline = el.style.outline;
    const prevOffset = el.style.outlineOffset;
    el.style.outline = "3px solid #F59E0B";
    el.style.outlineOffset = "2px";
    return () => {
      el.style.outline = prevOutline;
      el.style.outlineOffset = prevOffset;
    };
  }, [open, currentStep]);

  const finishTour = () => {
    setOpen(false);
    try {
      localStorage.setItem(storageKey, "1");
    } catch {
      // ignore
    }
  };

  const goToStep = (nextIdx: number) => {
    if (nextIdx < 0) return;
    if (nextIdx >= steps.length) {
      finishTour();
      return;
    }
    setStepIdx(nextIdx);
    navigate(steps[nextIdx]!.route);
  };

  if (!open || !currentStep) return null;

  return (
    <div className="fixed right-4 bottom-12 z-[9000] w-80 sm:w-96 border-2 border-[#2454D7] bg-white shadow-2xl">
      <div className="flex items-center justify-between bg-[#2454D7] px-3 py-2 text-xs font-semibold text-white">
        <span className="flex items-center gap-1.5">
          <Compass size={14} />
          Interactive Guide · Step {stepIdx + 1} of {steps.length}
        </span>
        <button
          type="button"
          onClick={finishTour}
          title="Close tour"
          className="rounded p-0.5 hover:bg-white/20"
        >
          <X size={14} />
        </button>
      </div>

      <div className="space-y-2.5 p-3.5 text-xs">
        <h3 className="text-sm font-bold text-[#111827]">{currentStep.title}</h3>
        <div className="rounded border border-amber-300 bg-[#F8F7C9] px-2.5 py-1.5 text-[11px] font-medium text-[#26394B]">
          <strong>Try this:</strong> {currentStep.instruction}
        </div>
        <p className="leading-relaxed text-[#374151]">{currentStep.description}</p>

        {/* Progress dots */}
        <div className="flex items-center gap-1 pt-1">
          {steps.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => goToStep(idx)}
              className={`h-1.5 flex-1 rounded-full transition-colors ${
                idx === stepIdx ? "bg-[#2454D7]" : idx < stepIdx ? "bg-[#2454D7]/40" : "bg-[#D9D9D9]"
              }`}
              title={s.title}
            />
          ))}
        </div>

        <div className="flex items-center justify-between pt-1">
          <button
            type="button"
            onClick={finishTour}
            className="text-[11px] text-[#555F68] hover:underline"
          >
            Skip Tour
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={stepIdx === 0}
              onClick={() => goToStep(stepIdx - 1)}
              className="inline-flex items-center gap-0.5 border border-[#B8C4CC] bg-white px-2.5 py-1 text-xs font-medium disabled:opacity-40 hover:bg-[#EAF4F6]"
            >
              <ChevronLeft size={12} /> Prev
            </button>
            <button
              type="button"
              onClick={() => goToStep(stepIdx + 1)}
              className="inline-flex items-center gap-0.5 bg-[#2454D7] px-3 py-1 text-xs font-semibold text-white hover:bg-[#1a3fa0]"
            >
              {stepIdx === steps.length - 1 ? "Finish" : "Next"}
              {stepIdx < steps.length - 1 && <ChevronRight size={12} />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

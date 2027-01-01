import { HelpCircle, X } from "lucide-react";
import { useState } from "react";

export interface HelpInfo {
  title: string;
  whatIsIt: string;
  howToUse: string;
  whatItDoes: string;
}

export function HelpTip({
  title,
  whatIsIt,
  howToUse,
  whatItDoes,
  className = "",
  light = false,
}: HelpInfo & { className?: string; light?: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        title={`Help: ${title}`}
        aria-label={`Help for ${title}`}
        className={`inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border text-[10px] font-bold transition-colors ${
          light
            ? "border-white/50 bg-white/15 text-white hover:bg-white/30"
            : "border-[#2454D7]/40 bg-[#EAF4F6] text-[#2454D7] hover:bg-[#2454D7] hover:text-white"
        } ${className}`}
      >
        <HelpCircle size={11} />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md border border-[#B8C4CC] bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between bg-[#2454D7] px-3 py-2 text-xs font-semibold text-white">
              <span className="flex items-center gap-1.5">
                <HelpCircle size={14} />
                {title}
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded p-0.5 hover:bg-white/20"
              >
                <X size={14} />
              </button>
            </div>
            <div className="space-y-3 p-4 text-xs text-[#111827]">
              <div>
                <p className="font-semibold text-[#2454D7] uppercase text-[10px] tracking-wider">
                  What this is
                </p>
                <p className="mt-0.5 leading-relaxed text-[#374151]">{whatIsIt}</p>
              </div>
              <div>
                <p className="font-semibold text-[#2454D7] uppercase text-[10px] tracking-wider">
                  How to use it
                </p>
                <p className="mt-0.5 leading-relaxed text-[#374151]">{howToUse}</p>
              </div>
              <div>
                <p className="font-semibold text-[#2454D7] uppercase text-[10px] tracking-wider">
                  What it does
                </p>
                <p className="mt-0.5 leading-relaxed text-[#374151]">{whatItDoes}</p>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="bg-[#2454D7] px-3 py-1 text-xs font-medium text-white hover:bg-[#1a3fa0]"
                >
                  Got it
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

const PAGE_HELP_MAP: Array<{ prefix: string; info: HelpInfo }> = [
  {
    prefix: "/dashboard",
    info: {
      title: "Dashboard",
      whatIsIt: "The central overview of your active school's classes, teachers, rooms, scheduled lectures, and pending operations.",
      howToUse: "Use the summary cards to inspect counts or click any Quick Action to jump directly to scheduling, teachers, or reports.",
      whatItDoes: "Aggregates live database metrics for the currently selected school and surfaces quick operational shortcuts.",
    },
  },
  {
    prefix: "/timetable-grid",
    info: {
      title: "Interactive Timetable Grid",
      whatIsIt: "A visual, day-by-period weekly timetable matrix for any class/section.",
      howToUse: "Select a class/section, click any cell to edit, cancel, or swap lectures, or click '-' on a column header to hide unused slots like Assembly or Lunch.",
      whatItDoes: "Reads and updates live timetable schedules in MySQL, enforces teacher/room conflict checks, and supports auto-generation and CSV/Print export.",
    },
  },
  {
    prefix: "/schedule",
    info: {
      title: "Timetable Editor",
      whatIsIt: "The full timetable workspace for viewing individual classes or all classes together, creating lectures, and exporting printable A4 PDFs.",
      howToUse: "Switch between single-class and All Classes views, filter by teacher/subject/room, or click slots to add/edit lectures.",
      whatItDoes: "Manages published and draft schedule entries across the school with conflict detection and PDF/CSV export.",
    },
  },
  {
    prefix: "/bell-schedules",
    info: {
      title: "Bell Schedules",
      whatIsIt: "Seasonal and day-type bell timing templates (Regular, Summer, Winter, Half-Day, Exam Day).",
      howToUse: "Create a schedule, expand it, and click 'Sync from Timetable Slots' to import your school's actual periods, or add/edit individual blocks.",
      whatItDoes: "Defines the start/end times and types (Assembly, Period, Break, Lunch) for different school days or seasons.",
    },
  },
  {
    prefix: "/teachers",
    info: {
      title: "Teachers Directory & Replacement",
      whatIsIt: "Master directory of all teachers, their employee IDs, short codes, departments, and account access.",
      howToUse: "Add/edit teachers, or click 'Switch / Replace Teacher' to replace a departing teacher or swap two teachers across the entire database.",
      whatItDoes: "Maintains teacher records, login accounts, and atomically updates timetables, class-teacher assignments, and duties when replacing a teacher.",
    },
  },
  {
    prefix: "/subject-allocations",
    info: {
      title: "Class–Subject Allocation",
      whatIsIt: "Defines which subjects from the master catalogue are taught in each specific class and section, and how many periods per week.",
      howToUse: "Pick a class/section and assign its subjects along with weekly lecture counts and double-period/lab flags.",
      whatItDoes: "Controls which subjects appear in manual timetable editing and instructs the auto-generator on weekly lecture quotas.",
    },
  },
  {
    prefix: "/teacher-assignments",
    info: {
      title: "Teacher–Subject Assignment",
      whatIsIt: "Maps which teacher teaches which allocated subject for each class and section.",
      howToUse: "Select a class/section and pair each allocated subject with its assigned teacher.",
      whatItDoes: "Enables automatic teacher selection in the Interactive Grid / Editor and feeds exact teacher eligibility to the timetable generator.",
    },
  },
  {
    prefix: "/classes",
    info: {
      title: "Classes & Sections",
      whatIsIt: "Manages grades, sections, capacities, rooms, and assigned class teachers.",
      howToUse: "Create or edit classes/sections and assign a Class Teacher (CT) who is prioritized for Period 1 daily.",
      whatItDoes: "Structures the school's student groups and links each class-section to its homeroom teacher and timetable.",
    },
  },
  {
    prefix: "/subjects",
    info: {
      title: "Subject Master Catalogue",
      whatIsIt: "The school-wide catalogue of subjects, short codes (e.g., HIN, MAT, ENG), categories (Core, Lab, Elective), and display colors.",
      howToUse: "Create subjects here, then allocate them per class in Subject Allocation.",
      whatItDoes: "Provides standardized subject definitions, short codes, and colors used across all timetables and legends.",
    },
  },
  {
    prefix: "/profile",
    info: {
      title: "Profile & Workspace Preferences",
      whatIsIt: "Your personal account details, security/MFA settings, and customizable workspace preferences.",
      howToUse: "Update your name/email/phone, change password, or customize grid density, teacher code badges, and default timetable view.",
      whatItDoes: "Saves your account settings to the server and applies your UI preferences across the application.",
    },
  },
];

export function getPageHelp(pathname: string): HelpInfo {
  const match = PAGE_HELP_MAP.find((item) => pathname.startsWith(item.prefix));
  if (match) return match.info;
  return {
    title: "Sudo Timetable — Page Guide",
    whatIsIt: "An operational module of the Sudo Timetable academic management platform.",
    howToUse: "Use the top toolbar to add, filter, edit, or export records for your currently selected school.",
    whatItDoes: "Reads and persists school-scoped data in MySQL with role-based permissions and audit logging.",
  };
}

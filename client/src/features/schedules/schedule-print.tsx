/**
 * Printable timetable — A4 Landscape, one page per class.
 *
 * Layout  : Days as ROWS (Mon–Sat), Periods as COLUMNS.
 * Each cell: Subject shortCode | Teacher 3-char alphaCode | Room number.
 * Assembly & Lunch are optional (toggled from print options UI).
 * Row heights and font size scale dynamically so the table fills one page
 * regardless of how many periods are configured (5–10).
 */

import type { ScheduleEntry, TimeSlotOption } from "./schedule-types";

export type PrintOptions = {
  includeAssembly: boolean;
  includeLunch: boolean;
  includeBreaks: boolean;
  schoolName: string;
  academicYear: string;
  effectiveDate?: string;
};

const DAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"] as const;

/** Crisp text/accent colours per subject short-code (white cell background) */
const SUBJECT_TEXT_COLORS: Record<string, string> = {
  MATH:"#1d4ed8", ENG:"#15803d", SCI:"#b91c1c", HIN:"#7e22ce", SST:"#0e7490",
  CS:"#a16207",   PHY:"#be185d", CHEM:"#4338ca",BIO:"#047857", PE:"#c2410c",
  ART:"#6d28d9",  MUS:"#1e40af", PHYL:"#be185d",CHML:"#4338ca",BIOL:"#047857",
  CSL:"#a16207",  LIB:"#334155", ACC:"#047857", BST:"#15803d", ECO:"#a16207",
  HIST:"#c2410c", POL:"#7e22ce", GEO:"#15803d", SKT:"#be123c", PSY:"#7e22ce",
};
function subjectTextColor(shortCode: string, fallback?: string | null): string {
  return SUBJECT_TEXT_COLORS[shortCode?.toUpperCase()] ?? fallback ?? "#1e3a5f";
}
function esc(s: string): string {
  return (s ?? "").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}
function fmtTime(raw: string | Date): string {
  if (!raw) return "";
  const s = typeof raw === "string" ? raw : (raw as Date).toISOString();
  return s.includes("T") ? s.split("T")[1]!.slice(0,5) : s.slice(0,5);
}

/** Build the full printable HTML for all selected classes */
export function buildPrintHtml(
  classes: Array<{ id: string; name: string; section: string; stream?: string | null; subStream?: string | null }>,
  allSchedules: ScheduleEntry[],
  allTimeSlots: TimeSlotOption[],
  options: PrintOptions,
): string {
  const { includeAssembly, includeLunch, includeBreaks, schoolName, academicYear, effectiveDate } = options;

  // Filter & sort slots that appear in this print
  const timeKey = (raw: string | Date) => {
    const s = typeof raw === "string" ? raw : raw.toISOString();
    return (s.includes("T") ? s.split("T")[1] ?? s : s).slice(0, 8);
  };
  const slots = allTimeSlots
    .filter(ts => {
      if (!ts.isBreak) return true;
      if (ts.slotType === "Assembly" || ts.slotType === "ZeroPeriod") return includeAssembly;
      if (ts.slotType === "Lunch") return includeLunch;
      return includeBreaks;
    })
    .sort((a, b) => {
      const tDiff = timeKey(a.startTime).localeCompare(timeKey(b.startTime));
      return tDiff !== 0 ? tDiff : a.periodNumber - b.periodNumber;
    });

  const totalRows = DAYS.length;       // 6 day rows

  // Dynamic sizing: target A4 landscape printable area ≈ 277mm × 190mm
  // We use % heights and vw-based fonts so the browser scales correctly.
  // The CSS calc targets a cell height that fills the page.
  const headerHeightMm = 24;           // school header block
  const tableHeightMm  = 190 - headerHeightMm - 10; // 10mm margin
  const rowHeightMm    = Math.floor(tableHeightMm / totalRows);
  const fontSize       = rowHeightMm >= 20 ? 10 : rowHeightMm >= 15 ? 9 : 8;

  const pages = classes.map(cls => {
    const schedMap = new Map<string, ScheduleEntry[]>();
    for (const s of allSchedules) {
      if (s.classId === cls.id) {
        const k = `${s.dayOfWeek}:${s.timeSlotId}`;
        const list = schedMap.get(k) ?? [];
        list.push(s);
        schedMap.set(k, list);
      }
    }

    const streamLabel = cls.stream
      ? ` — ${cls.stream}${cls.subStream ? ` (${cls.subStream})` : ""}`
      : "";

    // Column headers (period labels — all equispaced)
    const colHeaders = slots.map(ts => {
      const isBreak = ts.isBreak;
      return `<th style="
        border:1px solid #cbd5e1;
        background:${isBreak ? "#475569" : "#1e3a5f"};
        color:#fff;
        padding:3px 4px;
        font-size:${fontSize - 1}px;
        font-weight:600;
        text-align:center;
        vertical-align:middle;
        overflow:hidden;
      ">
        <div>${esc(ts.label)}</div>
        <div style="font-size:${fontSize - 2}px;opacity:.8;">${fmtTime(ts.startTime)}</div>
      </th>`;
    }).join("");

    // Rows — one per day
    const rows = DAYS.map(day => {
      const cells = slots.map(ts => {
        if (ts.isBreak) {
          const lbl = ts.slotType === "Lunch" ? "LUNCH" : ts.slotType === "Assembly" ? "ASSEMBLY" : "BREAK";
          return `<td style="
            border:1px solid #cbd5e1;background:#f8fafc;
            text-align:center;vertical-align:middle;height:${rowHeightMm}mm;
            font-size:${Math.max(7, fontSize - 1)}px;color:#64748b;font-weight:600;letter-spacing:.5px;
          ">${lbl}</td>`;
        }
        const entries = schedMap.get(`${day}:${ts.id}`) ?? [];
        if (entries.length === 0) {
          return `<td style="border:1px solid #cbd5e1;background:#ffffff;height:${rowHeightMm}mm;"></td>`;
        }
        if (entries.length > 1) {
          const names = esc(entries.map((e) => e.subject.name).join(" / "));
          const lines = entries
            .map((e) => {
              const tName = esc(e.teacher.fullName);
              const rm = e.room ? esc(e.room.roomNumber) : "—";
              return `<div style="font-size:${Math.max(6, fontSize - 2)}px;color:#374151;line-height:1.2;"><b>${esc(e.subject.shortCode)}:</b> ${tName} (${rm})</div>`;
            })
            .join("");
          return `<td style="border:1px solid #cbd5e1;border-left:3px solid #7e22ce;background:#ffffff;padding:3px 4px;vertical-align:top;height:${rowHeightMm}mm;">
            <div style="font-size:${Math.max(7, fontSize - 1)}px;font-weight:700;color:#7e22ce;line-height:1.2;">${names}</div>
            ${lines}
          </td>`;
        }
        const entry = entries[0]!;
        const txtColor = subjectTextColor(entry.subject.shortCode, entry.subject.color);
        const subName = esc(entry.subject.name);
        const tName = esc(entry.teacher.fullName);
        const room  = entry.room ? esc(entry.room.roomNumber) : "";
        return `<td style="
          border:1px solid #cbd5e1;
          border-left:3px solid ${txtColor};
          background:#ffffff;
          padding:3px 5px;
          vertical-align:top;
          height:${rowHeightMm}mm;
        ">
          <div style="font-size:${fontSize}px;font-weight:700;color:${txtColor};line-height:1.25;">${subName}</div>
          <div style="font-size:${Math.max(7, fontSize - 1)}px;color:#111827;line-height:1.2;margin-top:2px;">${tName}</div>
          ${room ? `<div style="font-size:${Math.max(6, fontSize - 2)}px;color:#64748b;margin-top:1px;">${room}</div>` : ""}
        </td>`;
      }).join("");

      return `<tr>
        <td style="
          border:1px solid #d1d5db;background:#1e3a5f;color:#fff;
          padding:3px 6px;font-size:${fontSize}px;font-weight:700;
          text-align:center;white-space:nowrap;width:48px;
        ">${esc(day.slice(0,3).toUpperCase())}<br/><span style="font-size:${fontSize-2}px;opacity:.7;">${esc(day)}</span></td>
        ${cells}
      </tr>`;
    }).join("");

    return `<div class="page">
      <!-- School header -->
      <div style="
        text-align:center;padding:4mm 0 3mm;
        border-bottom:2px solid #1e3a5f;margin-bottom:3mm;
      ">
        <div style="font-size:14px;font-weight:800;color:#1e3a5f;letter-spacing:.5px;">
          ${esc(schoolName)}
        </div>
        <div style="font-size:11px;font-weight:600;color:#374151;margin-top:2px;">
          ${esc(cls.name)} — Section ${esc(cls.section)}${esc(streamLabel)}
          &nbsp;|&nbsp; AY ${esc(academicYear)}
          ${effectiveDate ? `&nbsp;|&nbsp; ${esc(effectiveDate)}` : ""}
        </div>
        <div style="font-size:8px;color:#6b7280;margin-top:1px;">
          Printed: ${new Date().toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"})}
          &nbsp;·&nbsp; Periods: ${slots.filter(s=>!s.isBreak).length}
          &nbsp;·&nbsp; Days: Mon–Sat
        </div>
      </div>

      <!-- Timetable -->
      <table style="
        width:100%;border-collapse:collapse;
        font-family:'Segoe UI',system-ui,sans-serif;
        table-layout:fixed;
      ">
        <colgroup>
          <col style="width:52px;"/>
          ${slots.map(() => `<col/>`).join("")}
        </colgroup>
        <thead>
          <tr>
            <th style="border:1px solid #d1d5db;background:#1e3a5f;color:#fff;padding:3px 4px;font-size:${fontSize-1}px;text-align:center;">Day</th>
            ${colHeaders}
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>

      <!-- Legend -->
      <div style="
        margin-top:3mm;border-top:1px solid #e5e7eb;padding-top:2mm;
        display:flex;flex-wrap:wrap;gap:3px;align-items:center;
      ">
        <span style="font-size:7px;color:#6b7280;font-weight:600;">LEGEND (ShortCode | AlphaCode | Room):</span>
        ${buildLegend(allSchedules.filter(s => s.classId === cls.id))}
      </div>
    </div>`;
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<title>Timetable — ${esc(schoolName)}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0;}
  body{font-family:'Segoe UI',system-ui,sans-serif;background:#fff;}
  .page{
    width:277mm;
    min-height:190mm;
    max-height:190mm;
    overflow:hidden;
    padding:0;
    page-break-after:always;
    break-after:page;
  }
  .page:last-child{page-break-after:auto;break-after:auto;}
  @page{size:A4 landscape;margin:10mm;}
  @media print{
    body{-webkit-print-color-adjust:exact;print-color-adjust:exact;}
    .page{page-break-after:always;break-after:page;}
  }
  table{border-collapse:collapse;}
</style>
</head>
<body>
${pages.join("\n")}
</body>
</html>`;
}

function buildLegend(schedules: ScheduleEntry[]): string {
  const seen = new Map<string, { code: string; name: string; color: string }>();
  for (const s of schedules) {
    if (!seen.has(s.subject.id)) {
      seen.set(s.subject.id, {
        code: s.subject.shortCode,
        name: s.subject.name,
        color: subjectTextColor(s.subject.shortCode, s.subject.color),
      });
    }
  }
  return Array.from(seen.values())
    .map(s => `<span style="
      font-size:7px;background:#ffffff;color:#111827;
      border:1px solid #cbd5e1;border-left:3px solid ${s.color};
      padding:1px 4px;white-space:nowrap;
    "><b style="color:${s.color}">${esc(s.code)}</b>: ${esc(s.name)}</span>`)
    .join(" ");
}

/** Build printable A4 Portrait HTML for the Class – Class Teacher directory */
export function buildClassTeacherPrintHtml(
  classes: Array<{
    id: string;
    name: string;
    section: string;
    academicYear: string;
    stream?: string | null;
    classTeacherId?: string | null;
  }>,
  teachers: Array<{
    id: string;
    fullName: string;
    employeeCode?: string;
    alphaCode?: string | null;
    phone?: string | null;
    email?: string | null;
  }>,
  schoolName: string,
): string {
  const teacherById = new Map(teachers.map((t) => [t.id, t]));
  const rows = classes
    .map((cls, idx) => {
      const ct = cls.classTeacherId ? teacherById.get(cls.classTeacherId) : undefined;
      return `<tr>
        <td style="border:1px solid #cbd5e1;padding:5px 8px;text-align:center;">${idx + 1}</td>
        <td style="border:1px solid #cbd5e1;padding:5px 8px;font-weight:600;">${esc(cls.name)}${cls.section ? ` — ${esc(cls.section)}` : ""}</td>
        <td style="border:1px solid #cbd5e1;padding:5px 8px;">${esc(cls.academicYear)}</td>
        <td style="border:1px solid #cbd5e1;padding:5px 8px;">${esc(cls.stream ?? "—")}</td>
        <td style="border:1px solid #cbd5e1;padding:5px 8px;font-weight:600;color:#1e3a5f;">${esc(ct?.fullName ?? "Not Assigned")}</td>
        <td style="border:1px solid #cbd5e1;padding:5px 8px;font-family:monospace;">${esc(ct?.alphaCode ?? ct?.employeeCode ?? "—")}</td>
        <td style="border:1px solid #cbd5e1;padding:5px 8px;">${esc(ct?.phone ?? ct?.email ?? "—")}</td>
      </tr>`;
    })
    .join("");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<title>Class &amp; Class Teacher List — ${esc(schoolName)}</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0;}
  body{font-family:'Segoe UI',system-ui,sans-serif;background:#fff;padding:10mm;color:#111827;}
  @page{size:A4 portrait;margin:10mm;}
  table{width:100%;border-collapse:collapse;font-size:11px;margin-top:12px;}
  th{border:1px solid #cbd5e1;background:#1e3a5f;color:#fff;padding:6px 8px;text-align:left;font-size:10px;text-transform:uppercase;}
</style>
</head>
<body>
  <div style="text-align:center;border-bottom:2px solid #1e3a5f;padding-bottom:8px;">
    <div style="font-size:16px;font-weight:800;color:#1e3a5f;">${esc(schoolName)}</div>
    <div style="font-size:12px;font-weight:600;color:#374151;margin-top:2px;">Class &amp; Class Teacher Directory</div>
    <div style="font-size:9px;color:#6b7280;margin-top:2px;">Printed: ${new Date().toLocaleDateString("en-IN",{day:"numeric",month:"long",year:"numeric"})} · Total Classes: ${classes.length}</div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:36px;text-align:center;">#</th>
        <th>Class &amp; Section</th>
        <th>Academic Year</th>
        <th>Stream</th>
        <th>Class Teacher</th>
        <th>Code</th>
        <th>Contact</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>
</body>
</html>`;
}

/** Opens the HTML in a new print-ready A4 tab */
export function printTimetable(html: string): void {
  const win = window.open("", "_blank", "width=1200,height=850");
  if (!win) {
    alert("Allow pop-ups for this site to open the printable A4 timetable.");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();

  let printed = false;
  const triggerPrint = () => {
    if (printed) return;
    printed = true;
    win.focus();
    win.print();
  };

  if (win.document.readyState === "complete") {
    setTimeout(triggerPrint, 250);
  } else {
    win.addEventListener("load", () => setTimeout(triggerPrint, 250));
    setTimeout(triggerPrint, 700);
  }
}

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

/** Soft pastel colours per subject short-code */
const SLOT_COLORS: Record<string, string> = {
  MATH:"#dbeafe", ENG:"#dcfce7", SCI:"#fee2e2", HIN:"#ede9fe", SST:"#cffafe",
  CS:"#fef9c3",   PHY:"#fce7f3", CHEM:"#e0e7ff",BIO:"#d1fae5", PE:"#ffedd5",
  ART:"#f3e8ff",  MUS:"#dbeafe", PHYL:"#fce7f3",CHML:"#e0e7ff",BIOL:"#d1fae5",
  CSL:"#fef9c3",  LIB:"#f1f5f9", ACC:"#ecfdf5", BST:"#f0fdf4", ECO:"#fef9c3",
  HIST:"#fff7ed", POL:"#fdf4ff", GEO:"#f0fdf4", SKT:"#fff1f2",PSY:"#fdf4ff",
};
function cellColor(shortCode: string): string {
  return SLOT_COLORS[shortCode?.toUpperCase()] ?? "#f8fafc";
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

    // Column headers (period labels)
    const colHeaders = slots.map(ts => {
      const isBreak = ts.isBreak;
      return `<th style="
        border:1px solid #d1d5db;
        background:${isBreak ? "#6b7280" : "#1e3a5f"};
        color:#fff;
        padding:3px 4px;
        font-size:${fontSize - 1}px;
        font-weight:600;
        text-align:center;
        vertical-align:middle;
        white-space:nowrap;
        width:${isBreak ? "32px" : "auto"};
      ">
        <div>${esc(ts.label)}</div>
        <div style="font-size:${fontSize - 2}px;opacity:.8;">${fmtTime(ts.startTime)}</div>
      </th>`;
    }).join("");

    // Rows — one per day
    const rows = DAYS.map(day => {
      const cells = slots.map(ts => {
        if (ts.isBreak) {
          const lbl = ts.slotType === "Lunch" ? "LUNCH" : ts.slotType === "Assembly" ? "ASSY" : "BRK";
          return `<td style="
            border:1px solid #d1d5db;background:#f3f4f6;
            text-align:center;vertical-align:middle;
            font-size:${fontSize - 2}px;color:#6b7280;font-style:italic;
          ">${lbl}</td>`;
        }
        const entries = schedMap.get(`${day}:${ts.id}`) ?? [];
        if (entries.length === 0) {
          return `<td style="border:1px solid #e5e7eb;background:#fafafa;min-height:${rowHeightMm}mm;"></td>`;
        }
        if (entries.length > 1) {
          const codes = esc(entries.map((e) => e.subject.shortCode).join("/"));
          const lines = entries
            .map((e) => {
              const tName = esc(e.teacher.fullName.split(" ")[0] ?? e.teacher.alphaCode ?? "");
              const rm = e.room ? esc(e.room.roomNumber) : "—";
              return `<div style="font-size:${Math.max(6, fontSize - 2)}px;color:#374151;line-height:1.15;"><b>${esc(e.subject.shortCode)}:</b> ${tName} (${rm})</div>`;
            })
            .join("");
          return `<td style="border:1px solid #c084fc;background:#faf5ff;padding:2px 3px;vertical-align:top;height:${rowHeightMm}mm;">
            <div style="font-size:${Math.max(7, fontSize - 1)}px;font-weight:700;color:#6b21a8;line-height:1.15;">${codes}</div>
            ${lines}
          </td>`;
        }
        const entry = entries[0]!;
        const bg   = cellColor(entry.subject.shortCode);
        const code = esc(entry.subject.shortCode);
        const alpha = esc(entry.teacher.alphaCode ?? entry.teacher.employeeCode.slice(-3).toUpperCase());
        const room  = entry.room ? esc(entry.room.roomNumber) : "";
        return `<td style="
          border:1px solid #d1d5db;
          background:${bg};
          padding:2px 3px;
          vertical-align:top;
          height:${rowHeightMm}mm;
        ">
          <div style="font-size:${fontSize}px;font-weight:700;color:#111827;line-height:1.2;">${code}</div>
          <div style="font-size:${fontSize - 1}px;color:#374151;font-family:monospace;">${alpha}</div>
          ${room ? `<div style="font-size:${fontSize - 2}px;color:#6b7280;">${room}</div>` : ""}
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
          <col style="width:48px;"/>
          ${slots.map(ts => `<col style="width:${ts.isBreak ? "30px" : "auto"};"/>`).join("")}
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
  const seen = new Map<string, { code: string; color: string }>();
  for (const s of schedules) {
    if (!seen.has(s.subject.id)) {
      seen.set(s.subject.id, { code: s.subject.shortCode, color: cellColor(s.subject.shortCode) });
    }
  }
  return Array.from(seen.values())
    .map(s => `<span style="
      font-size:7px;background:${s.color};
      border:1px solid #d1d5db;padding:1px 4px;white-space:nowrap;
    ">${esc(s.code)}</span>`)
    .join(" ");
}

/** Opens the HTML in a new print-ready tab */
export function printTimetable(html: string): void {
  const win = window.open("", "_blank", "width=1200,height=850");
  if (!win) {
    alert("Allow pop-ups for this site to open the printable timetable.");
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
  // Slight delay to ensure CSS/fonts load before print dialog
  win.addEventListener("load", () => {
    setTimeout(() => { win.focus(); win.print(); }, 400);
  });
}

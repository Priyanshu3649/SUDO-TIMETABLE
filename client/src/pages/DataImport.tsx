import { useMutation } from "@tanstack/react-query";
import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { useRef, useState } from "react";
import * as XLSX from "xlsx";

import { YatraSathiShell } from "@/components/layout/YatraSathiShell";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/api";

/**
 * Bulk data import — accepts one .xlsx/.xls workbook with sheets named
 * Teachers, Classes, Subjects, Allocations, Assignments, or individual CSV
 * files named after those entities.
 */

type SheetName = "teachers" | "classes" | "subjects" | "allocations" | "assignments";

const SHEET_TITLES: Record<SheetName, string> = {
  teachers: "Teachers",
  classes: "Classes",
  subjects: "Subjects",
  allocations: "Allocations",
  assignments: "Assignments",
};

const HEADERS: Record<SheetName, string[]> = {
  teachers: ["fullName", "employeeCode", "department", "email", "phone", "whatsappNumber"],
  classes: ["name", "section", "academicYear", "stream", "subStream"],
  subjects: ["name", "shortCode", "category", "maxConcurrentClasses"],
  allocations: ["class", "subject", "weeklyMinPeriods", "weeklyTargetPeriods", "weeklyMaxPeriods", "requiresDouble"],
  assignments: ["class", "subject", "teacher"],
};

const EXAMPLES: Record<SheetName, string[][]> = {
  teachers: [["Asha Rao", "T-101", "Mathematics", "asha.rao@school.edu", "", ""], ["", "", "", "", "", ""]],
  classes: [["Class 1", "A", "2025-2026", "", ""], ["Class 11", "C", "2025-2026", "Commerce", ""]],
  subjects: [["Mathematics", "MATH", "Academic", "1"], ["Library", "LIB", "NonAcademic", "3"]],
  allocations: [["Class 1-A", "Mathematics", "1", "5", "7", "false"]],
  assignments: [["Class 1-A", "Mathematics", "Asha Rao"]],
};

interface ImportResult {
  created: Record<SheetName, number>;
  skipped: Record<SheetName, number>;
  errors: { sheet: string; row: number; message: string }[];
}

const normHeader = (h: string) =>
  h.trim().toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Convert raw grid rows (header + data) into objects keyed by canonical field names. */
function rowsToObjects(grid: string[][], sheet: SheetName): Record<string, string>[] {
  if (grid.length < 2) return [];
  const headers = grid[0]!.map(normHeader);
  const canonical = HEADERS[sheet];
  const alias: Record<string, string> = {
    classname: "name", classnamewithsection: "name", class: "class", classsection: "class",
    subjectname: "subject", subjectcode: "subject", teachername: "teacher",
    staffid: "employeeCode", employeecode: "employeeCode", employeid: "employeeCode",
    staffcode: "employeeCode", fullname: "fullName", name: sheet === "teachers" ? "fullName" : "name",
    whatsapp: "whatsappNumber", whatsappnumber: "whatsappNumber", phone: "phone",
    minperiods: "weeklyMinPeriods", targetperiods: "weeklyTargetPeriods", maxperiods: "weeklyMaxPeriods",
    min: "weeklyMinPeriods", target: "weeklyTargetPeriods", max: "weeklyMaxPeriods",
    periods: "weeklyTargetPeriods", double: "requiresDouble", requiresdouble: "requiresDouble",
    year: "academicYear", stream: "stream", substream: "subStream",
  };
  return grid.slice(1).map((cells) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      const key = canonical.includes(h as never) ? h : alias[h];
      if (key && cells[idx] !== undefined && cells[idx] !== "") {
        obj[key] = String(cells[idx]).trim();
      }
    });
    return obj;
  }).filter((o) => Object.values(o).some((v) => v !== ""));
}

const toNumOrUndef = (v: string | undefined) =>
  v === undefined || v === "" ? undefined : Number(v);
const toBoolOrUndef = (v: string | undefined) =>
  v === undefined || v === "" ? undefined : /^(true|yes|1)$/i.test(v);

export const DataImportPage = () => {
  const { showToast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [parsing, setParsing] = useState(false);

  const payload = { teachers: [] as unknown[], classes: [] as unknown[], subjects: [] as unknown[], allocations: [] as unknown[], assignments: [] as unknown[] };

  const importMutation = useMutation({
    mutationFn: () => apiRequest<ImportResult>("/api/import/bulk", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
    onSuccess: (res) => {
      setResult(res);
      showToast({
        title: `Import complete — ${Object.values(res.created).reduce((a, b) => a + b, 0)} created`,
        description: res.errors.length > 0 ? `${res.errors.length} row(s) had errors (see below).` : undefined,
        variant: res.errors.length > 0 ? "warning" : "success",
      });
    },
    onError: (err) => showToast({ title: "Import failed", description: String(err), variant: "warning" }),
  });

  const downloadTemplate = () => {
    const wb = XLSX.utils.book_new();
    (Object.keys(SHEET_TITLES) as SheetName[]).forEach((key) => {
      const ws = XLSX.utils.aoa_to_sheet([HEADERS[key], ...EXAMPLES[key]]);
      XLSX.utils.book_append_sheet(wb, ws, SHEET_TITLES[key]);
    });
    XLSX.writeFile(wb, "sudo-timetable-import-template.xlsx");
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setParsing(true);
    setResult(null);
    payload.teachers = []; payload.classes = []; payload.subjects = [];
    payload.allocations = []; payload.assignments = [];
    try {
      for (const file of Array.from(files)) {
        const buf = await file.arrayBuffer();
        const isCsv = /\.csv$/i.test(file.name);
        const wb = isCsv
          ? XLSX.read(await file.text(), { type: "string" })
          : XLSX.read(buf, { type: "array" });

        const guessSheet = (name: string): SheetName => {
          const n = name.toLowerCase();
          if (n.includes("teacher")) return "teachers";
          if (n.includes("class")) return "classes";
          if (n.includes("subject")) return "subjects";
          if (n.includes("alloc")) return "allocations";
          if (n.includes("assign")) return "assignments";
          return "teachers";
        };

        for (const sheetName of wb.SheetNames) {
          const sheet = wb.Sheets[sheetName];
          if (!sheet) continue;
          const grid = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false }) as string[][];
          const key = isCsv ? guessSheet(file.name + " " + sheetName) : guessSheet(sheetName);
          const objects = rowsToObjects(grid, key);
          if (key === "teachers") {
            payload.teachers.push(...objects.map((o) => ({
              fullName: o.fullName ?? o.name ?? "",
              employeeCode: o.employeeCode || undefined,
              department: o.department || undefined,
              email: o.email || undefined,
              phone: o.phone || undefined,
              whatsappNumber: o.whatsappNumber || undefined,
            })));
          } else if (key === "classes") {
            payload.classes.push(...objects.map((o) => ({
              name: o.name ?? "",
              section: o.section || undefined,
              academicYear: o.academicYear || undefined,
              stream: o.stream || undefined,
              subStream: o.subStream || undefined,
            })));
          } else if (key === "subjects") {
            payload.subjects.push(...objects.map((o) => ({
              name: o.name ?? "",
              shortCode: o.shortCode || undefined,
              category: o.category || undefined,
              maxConcurrentClasses: toNumOrUndef(o.maxConcurrentClasses),
            })));
          } else if (key === "allocations") {
            payload.allocations.push(...objects.map((o) => ({
              classRef: o.class ?? o.name ?? "",
              subjectRef: o.subject ?? "",
              weeklyMinPeriods: toNumOrUndef(o.weeklyMinPeriods),
              weeklyTargetPeriods: toNumOrUndef(o.weeklyTargetPeriods ?? o.periods),
              weeklyMaxPeriods: toNumOrUndef(o.weeklyMaxPeriods),
              requiresDouble: toBoolOrUndef(o.requiresDouble),
            })));
          } else {
            payload.assignments.push(...objects.map((o) => ({
              classRef: o.class ?? o.name ?? "",
              subjectRef: o.subject ?? "",
              teacherRef: o.teacher ?? o.fullName ?? "",
            })));
          }
        }
        setFileName((prev) => (prev ? `${prev}, ${file.name}` : file.name));
      }
      const total =
        payload.teachers.length + payload.classes.length + payload.subjects.length +
        payload.allocations.length + payload.assignments.length;
      if (total === 0) {
        showToast({ title: "No data rows found — check the template format", variant: "warning" });
      } else {
        importMutation.mutate();
      }
    } catch (err) {
      showToast({ title: "Could not read file", description: String(err), variant: "warning" });
    } finally {
      setParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const totalCreated = result ? Object.values(result.created).reduce((a, b) => a + b, 0) : 0;
  const totalSkipped = result ? Object.values(result.skipped).reduce((a, b) => a + b, 0) : 0;

  return (
    <YatraSathiShell
      appName="Sudo Timetable"
      navItems={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Teachers", href: "/teachers" },
        { label: "Subject Allocation", href: "/subject-allocations" },
        { label: "Import Data", href: "/import-data", active: true },
      ]}
      footerText="Bulk Import — teachers, classes, subjects, allocations & teacher mappings"
    >
      <div className="space-y-4 text-xs">
        <div className="border border-[#B8C4CC] bg-[#F8F7C9] p-4 space-y-3">
          <div className="flex items-center gap-2 bg-[#2454D7] px-3 py-1.5 font-semibold text-white">
            <FileSpreadsheet size={14} /> Bulk Data Import
          </div>
          <ol className="list-decimal space-y-1 pl-5 text-[#555F68]">
            <li>Download the template and fill it in Excel (one sheet per entity).</li>
            <li>Upload the .xlsx file (or CSV files named teachers.csv, classes.csv, subjects.csv, allocations.csv, assignments.csv).</li>
            <li>Review the row-level errors, fix them, and re-upload — valid rows are never duplicated.</li>
          </ol>
          <div className="flex flex-wrap gap-2">
            <Button onClick={downloadTemplate} type="button" variant="outline" size="sm">
              <Download size={14} className="mr-1" /> Download Excel template
            </Button>
            <Button
              disabled={parsing || importMutation.isPending}
              onClick={() => fileInputRef.current?.click()}
              type="button"
              size="sm"
            >
              <Upload size={14} className="mr-1" />
              {parsing || importMutation.isPending ? "Processing..." : "Choose file(s) to import"}
            </Button>
            <input
              ref={fileInputRef}
              accept=".xlsx,.xls,.csv"
              className="hidden"
              multiple
              onChange={(e) => void handleFiles(e.target.files)}
              type="file"
            />
          </div>
          {fileName && <p className="text-[#555F68]">File(s): {fileName}</p>}
        </div>

        <div className="border border-[#B8C4CC] bg-white p-3">
          <p className="mb-2 font-semibold text-[#26394B]">Template columns</p>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {(Object.keys(SHEET_TITLES) as SheetName[]).map((key) => (
              <div key={key} className="rounded border border-[#D9D9D9] p-2">
                <p className="mb-1 font-semibold text-[#2454D7]">{SHEET_TITLES[key]}</p>
                <p className="font-mono text-[10px] text-[#555F68]">{HEADERS[key].join(", ")}</p>
              </div>
            ))}
          </div>
          <p className="mt-2 text-[#555F68]">
            Class references accept “Class 1-A”, “Class 1 A” or “Class 1”. Teacher references accept
            full name, employee code or email. Rows that already exist are skipped, not duplicated.
          </p>
        </div>

        {result && (
          <div className="border border-[#B8C4CC] bg-white p-3 space-y-2">
            <p className="font-semibold text-[#26394B]">
              Import result: {totalCreated} created, {totalSkipped} skipped (already exist)
            </p>
            <div className="grid gap-1 sm:grid-cols-5">
              {(Object.keys(SHEET_TITLES) as SheetName[]).map((key) => (
                <div key={key} className="rounded border border-[#D9D9D9] px-2 py-1">
                  <span className="font-medium">{SHEET_TITLES[key]}:</span>{" "}
                  {result.created[key]} new / {result.skipped[key]} skipped
                </div>
              ))}
            </div>
            {result.errors.length > 0 && (
              <div className="max-h-64 overflow-y-auto rounded border border-red-200 bg-red-50 p-2">
                <p className="mb-1 font-semibold text-red-700">Row errors ({result.errors.length})</p>
                <ul className="space-y-0.5">
                  {result.errors.slice(0, 100).map((e, i) => (
                    <li key={i} className="text-red-700">
                      {e.sheet} row {e.row}: {e.message}
                    </li>
                  ))}
                  {result.errors.length > 100 && (
                    <li className="text-red-700">…and {result.errors.length - 100} more</li>
                  )}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </YatraSathiShell>
  );
};

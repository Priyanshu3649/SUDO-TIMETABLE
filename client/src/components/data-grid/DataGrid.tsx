import { useMemo, useState } from "react";

import { TypeaheadSelect } from "@/components/ui/typeahead-select";

export type ColumnFilterType = "text" | "select";

export interface DataGridColumn<T> {
  key: keyof T & string;
  header: string;
  filterType?: ColumnFilterType;
  filterOptions?: string[];
  render?: (row: T) => React.ReactNode;
}

interface DataGridProps<T extends { id: string }> {
  title: string;
  columns: DataGridColumn<T>[];
  rows: T[];
  onRowClick?: (row: T) => void;
}

const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

export function DataGrid<T extends { id: string }>({
  title,
  columns,
  rows,
  onRowClick,
}: DataGridProps<T>) {
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const filteredRows = useMemo(() => {
    const activeEntries = Object.entries(filters).filter(([, v]) => v.trim() !== "");
    const matched = rows.filter((row) =>
      activeEntries.every(([key, val]) => {
        const cell = String(row[key as keyof T] ?? "").toLowerCase();
        return cell.includes(val.trim().toLowerCase());
      }),
    );

    if (!sortKey) return matched;
    return [...matched].sort((a, b) => {
      const av = String(a[sortKey as keyof T] ?? "");
      const bv = String(b[sortKey as keyof T] ?? "");
      return sortDir === "asc" ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }, [rows, filters, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const rangeStart = filteredRows.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const rangeEnd = Math.min(safePage * pageSize, filteredRows.length);

  const toggleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  return (
    <div className="border border-[#B8C4CC] bg-white text-xs">
      <div className="flex items-center justify-between bg-[#2454D7] px-3 py-1.5 font-semibold text-white">
        <span>{title}</span>
        {Object.values(filters).some((v) => v.trim() !== "") && (
          <button
            type="button"
            onClick={() => setFilters({})}
            className="rounded bg-white/20 px-2 py-0.5 text-[11px] hover:bg-white/30"
          >
            Clear Filters
          </button>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-[#D9D9D9] text-[#111827]">
              {columns.map((col) => (
                <th
                  key={col.key}
                  onClick={() => toggleSort(col.key)}
                  className="cursor-pointer border border-[#B8C4CC] px-2 py-1.5 font-semibold select-none"
                >
                  {col.header}
                  {sortKey === col.key ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
                </th>
              ))}
            </tr>
            <tr className="bg-[#F3F4F6]">
              {columns.map((col) => (
                <th key={`${col.key}-filter`} className="border border-[#B8C4CC] p-1">
                  {col.filterType === "select" && col.filterOptions ? (
                    <TypeaheadSelect
                      ariaLabel={`Filter ${col.header}`}
                      className="w-full"
                      placeholder="All"
                      value={filters[col.key] ?? ""}
                      onChange={(e) => setFilters((f) => ({ ...f, [col.key]: e.target.value }))}
                    >
                      <option value="">All</option>
                      {col.filterOptions.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </TypeaheadSelect>
                  ) : (
                    <input
                      type="text"
                      aria-label={`Filter ${col.header}`}
                      placeholder="Filter..."
                      value={filters[col.key] ?? ""}
                      onChange={(e) => setFilters((f) => ({ ...f, [col.key]: e.target.value }))}
                      className="w-full border border-[#B8C4CC] bg-white px-1.5 py-0.5 text-xs"
                    />
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr
                key={row.id}
                onClick={() => onRowClick?.(row)}
                className="cursor-pointer border-b border-[#E5E7EB] hover:bg-[#EAF4F6]"
              >
                {columns.map((col) => (
                  <td key={col.key} className="border border-[#E5E7EB] px-2 py-1">
                    {col.render ? col.render(row) : String(row[col.key] ?? "")}
                  </td>
                ))}
              </tr>
            ))}
            {filteredRows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-4 text-center text-gray-500">
                  No matching records found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="fixed bottom-0 left-0 right-0 z-30 flex flex-wrap items-center justify-between gap-2 border-t border-[#3E464D] bg-[#555F68] px-3 py-1 text-[11px] text-white shadow-[0_-1px_4px_rgba(0,0,0,0.18)]">
        <span>
          TOTAL: {rows.length} | DISPLAYED: {filteredRows.length}
          {filteredRows.length > 0 && ` | SHOWING ${rangeStart}–${rangeEnd}`}
        </span>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1">
            Rows:
            <select
              aria-label="Rows per page"
              className="border border-white/40 bg-white/10 px-1 py-0.5 text-[11px] text-white"
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              value={pageSize}
            >
              {PAGE_SIZE_OPTIONS.map((n) => (
                <option key={n} value={n} className="text-black">
                  {n}
                </option>
              ))}
            </select>
          </label>
          <span>
            Page {safePage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="border border-white/40 px-2 py-0.5 disabled:opacity-40 hover:bg-white/10"
          >
            ‹ Prev
          </button>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="border border-white/40 px-2 py-0.5 disabled:opacity-40 hover:bg-white/10"
          >
            Next ›
          </button>
        </div>
      </div>
    </div>
  );
}

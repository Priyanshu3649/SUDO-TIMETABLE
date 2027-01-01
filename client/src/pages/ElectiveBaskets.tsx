import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { DataGrid } from "@/components/data-grid/DataGrid";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { apiRequest } from "@/lib/api";

interface ElectiveBasket {
  id: string;
  name: string;
  classId: string | null;
  classIds?: string[] | null;
  subjectIds: string[];
  minChoices: number;
  maxChoices: number;
}

interface NamedOption {
  id: string;
  name: string;
  section?: string;
}

const classLabel = (c: NamedOption) => `${c.name}${c.section ? `-${c.section}` : ""}`;

/** Typable multi-select with checkbox dropdown for class sections. */
function ClassMultiSelect({
  classes,
  selected,
  onChange,
}: {
  classes: NamedOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return classes;
    return classes.filter((c) => classLabel(c).toLowerCase().includes(q));
  }, [classes, query]);

  const selectedClasses = classes.filter((c) => selected.includes(c.id));
  const allSelected = classes.length > 0 && selected.length === classes.length;

  const toggle = (id: string) =>
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);

  return (
    <div className="relative">
      <Input
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        placeholder={
          selected.length === 0
            ? "Type to search classes (empty = all classes)"
            : `${selected.length} class(es) selected`
        }
        value={query}
      />
      {selectedClasses.length > 0 && (
        <div className="mt-1 flex flex-wrap gap-1">
          {selectedClasses.slice(0, 8).map((c) => (
            <span
              key={c.id}
              className="inline-flex items-center gap-1 rounded bg-[#EAF4F6] px-1.5 py-0.5 text-[11px] text-[#26394B]"
            >
              {classLabel(c)}
              <button
                aria-label={`Remove ${classLabel(c)}`}
                className="text-[#555F68] hover:text-red-600"
                onClick={() => toggle(c.id)}
                type="button"
              >
                ×
              </button>
            </span>
          ))}
          {selectedClasses.length > 8 && (
            <span className="text-[11px] text-[#555F68]">+{selectedClasses.length - 8} more</span>
          )}
        </div>
      )}
      {open && (
        <div className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border border-border bg-white shadow-lg">
          <label className="flex cursor-pointer items-center gap-2 border-b border-border px-2 py-1.5 text-xs font-medium hover:bg-[#EAF4F6]">
            <input
              checked={allSelected}
              onChange={() => onChange(allSelected ? [] : classes.map((c) => c.id))}
              type="checkbox"
            />
            All classes
          </label>
          {filtered.map((c) => (
            <label
              key={c.id}
              className="flex cursor-pointer items-center gap-2 px-2 py-1.5 text-xs hover:bg-[#EAF4F6]"
            >
              <input
                checked={selected.includes(c.id)}
                onChange={() => toggle(c.id)}
                type="checkbox"
              />
              {classLabel(c)}
            </label>
          ))}
          {filtered.length === 0 && (
            <p className="px-2 py-2 text-xs text-[#555F68]">No classes match “{query}”.</p>
          )}
        </div>
      )}
      {/* Click-away backdrop */}
      {open && <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />}
    </div>
  );
}

export const ElectiveBasketsPage = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: baskets = [] } = useQuery({
    queryKey: ["elective-baskets"],
    queryFn: () => apiRequest<ElectiveBasket[]>("/api/elective-baskets"),
  });
  const { data: classes = [] } = useQuery({
    queryKey: ["classes-list"],
    queryFn: () => apiRequest<NamedOption[]>("/api/classes?limit=500"),
  });
  const { data: subjects = [] } = useQuery({
    queryKey: ["subjects-list"],
    queryFn: () => apiRequest<NamedOption[]>("/api/subjects?limit=500"),
  });

  const [name, setName] = useState("");
  const [classIds, setClassIds] = useState<string[]>([]);
  const [subjectIds, setSubjectIds] = useState<string[]>([]);
  const [minChoices, setMinChoices] = useState(1);
  const [maxChoices, setMaxChoices] = useState(1);

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["elective-baskets"] });

  const createMutation = useMutation({
    mutationFn: () =>
      apiRequest<ElectiveBasket>("/api/elective-baskets", {
        method: "POST",
        body: JSON.stringify({
          name,
          classId: null,
          classIds: classIds.length > 0 ? classIds : undefined,
          subjectIds,
          minChoices,
          maxChoices,
        }),
      }),
    onSuccess: () => {
      void invalidate();
      setName("");
      setClassIds([]);
      setSubjectIds([]);
      setMinChoices(1);
      setMaxChoices(1);
      showToast({ title: "Elective basket created", variant: "success" });
    },
    onError: (err) =>
      showToast({ title: "Basket not created", description: String(err), variant: "warning" }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      apiRequest(`/api/elective-baskets/${encodeURIComponent(id)}`, { method: "DELETE" }),
    onSuccess: () => {
      void invalidate();
      showToast({ title: "Elective basket deleted", variant: "success" });
    },
    onError: (err) =>
      showToast({ title: "Basket not deleted", description: String(err), variant: "warning" }),
  });

  const toggleSubject = (id: string) =>
    setSubjectIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id],
    );

  const nameOf = (id: string) => subjects.find((s) => s.id === id)?.name ?? id;
  const appliesToOf = (b: ElectiveBasket) => {
    const ids = b.classIds?.length ? b.classIds : b.classId ? [b.classId] : [];
    if (ids.length === 0) return "All classes";
    const names = ids.map((id) => {
      const c = classes.find((x) => x.id === id);
      return c ? classLabel(c) : id.slice(0, 8);
    });
    return names.length <= 3 ? names.join(", ") : `${names.slice(0, 3).join(", ")} +${names.length - 3} more`;
  };

  return (
    <div className="space-y-4">
      <form
        className="grid gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={(event) => {
          event.preventDefault();
          createMutation.mutate();
        }}
      >
        <label className="space-y-2 text-sm font-medium">
          Basket name
          <Input
            onChange={(event) => setName(event.target.value)}
            placeholder="e.g. Senior Elective Basket"
            value={name}
          />
        </label>
        <label className="space-y-2 text-sm font-medium">
          Applies to (type to search, tick classes — empty = all classes)
          <ClassMultiSelect classes={classes} selected={classIds} onChange={setClassIds} />
        </label>
        <label className="space-y-2 text-sm font-medium">
          Min choices
          <Input
            min={1}
            onChange={(event) => setMinChoices(Number(event.target.value) || 1)}
            type="number"
            value={minChoices}
          />
        </label>
        <label className="space-y-2 text-sm font-medium">
          Max choices
          <Input
            min={1}
            onChange={(event) => setMaxChoices(Number(event.target.value) || 1)}
            type="number"
            value={maxChoices}
          />
        </label>
        <fieldset className="space-y-2 text-sm font-medium sm:col-span-2 lg:col-span-4">
          <legend className="mb-1">Subjects in this basket</legend>
          <div className="grid max-h-40 grid-cols-2 gap-1 overflow-y-auto rounded-md border border-border p-2 sm:grid-cols-3 lg:grid-cols-4">
            {subjects.map((s) => (
              <label key={s.id} className="flex items-center gap-2 text-xs font-normal">
                <input
                  checked={subjectIds.includes(s.id)}
                  onChange={() => toggleSubject(s.id)}
                  type="checkbox"
                />
                {s.name}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="sm:col-span-2 lg:col-span-4">
          <Button
            disabled={!name || subjectIds.length === 0 || createMutation.isPending}
            type="submit"
          >
            {createMutation.isPending ? "Creating..." : "Create basket"}
          </Button>
        </div>
      </form>

      <DataGrid
        title="Elective Baskets"
        columns={[
          { key: "name", header: "Name" },
          { key: "appliesTo", header: "Applies To" },
          { key: "subjects", header: "Subjects" },
          { key: "choices", header: "Choices" },
          {
            key: "actions",
            header: "Actions",
            render: (row) => (
              <div onClick={(event) => event.stopPropagation()}>
                <Button
                  onClick={() => deleteMutation.mutate(row.id as string)}
                  size="sm"
                  type="button"
                  variant="ghost"
                >
                  Delete
                </Button>
              </div>
            ),
          },
        ]}
        rows={baskets.map((b) => ({
          id: b.id,
          name: b.name,
          appliesTo: appliesToOf(b),
          subjects: b.subjectIds.map(nameOf).join(", "),
          choices: `${b.minChoices}–${b.maxChoices}`,
          actions: "",
        }))}
      />
    </div>
  );
};

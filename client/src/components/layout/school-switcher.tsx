import { Building2 } from "lucide-react";

import { TypeaheadSelect } from "@/components/ui/typeahead-select";
import { useSchool } from "@/features/schools/school-context";
import { cn } from "@/lib/utils";

export const SchoolSwitcher = ({ fullWidth = false }: { fullWidth?: boolean }) => {
  const { activeSchoolId, memberships, setActiveSchoolId } = useSchool();

  if (memberships.length === 0) return null;

  return (
    <div className={cn("flex items-center gap-1.5", fullWidth && "w-full")}>
      <Building2 size={13} className="text-blue-200 shrink-0" aria-hidden="true" />
      <TypeaheadSelect
        ariaLabel="Active school"
        className={fullWidth ? "w-full" : "max-w-[160px]"}
        placeholder="Personal"
        value={activeSchoolId ?? ""}
        onChange={(e) => setActiveSchoolId(e.target.value || null)}
      >
        <option value="">Personal</option>
        {memberships.map((m) => (
          <option key={m.id} value={m.schoolId}>
            {m.school.name}
          </option>
        ))}
      </TypeaheadSelect>
    </div>
  );
};

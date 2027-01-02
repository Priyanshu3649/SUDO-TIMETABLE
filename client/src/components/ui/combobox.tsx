import { ChevronDown } from "lucide-react";
import { forwardRef, useEffect, useMemo, useRef, useState } from "react";

export interface ComboboxOption {
  value: string;
  label: string;
  hint?: string;
  disabled?: boolean;
}

interface ComboboxProps {
  value: string;
  onChange: (value: string) => void;
  options: ComboboxOption[];
  placeholder?: string;
  /** When set, an explicit clear option is rendered with this label (e.g. "No room"). */
  emptyOptionLabel?: string;
  className?: string;
  /** Overrides the styling applied to the underlying text input. */
  inputClassName?: string;
  disabled?: boolean;
  ariaLabel?: string;
  id?: string;
  name?: string;
  required?: boolean;
  onBlur?: () => void;
}

const DEFAULT_INPUT_CLASS =
  "min-h-[44px] md:min-h-0 md:h-8 w-full border border-[#B8C4CC] bg-white pl-2 pr-6 text-base md:text-xs disabled:bg-[#E5E7EB] focus:outline-none focus:border-[#2454D7]";

/**
 * Typable single-select with a filtered dropdown of related results.
 * Behaviour: typing narrows the list; selecting commits the option's value.
 */
export const Combobox = forwardRef<HTMLInputElement, ComboboxProps>(function Combobox(
  {
    value,
    onChange,
    options,
    placeholder,
    emptyOptionLabel,
    className,
    inputClassName,
    disabled,
    ariaLabel,
    id,
    name,
    required,
    onBlur,
  },
  ref,
) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = options.find((o) => o.value === value) ?? null;

  useEffect(() => {
    const onDocClick = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        o.value.toLowerCase().includes(q) ||
        (o.hint ?? "").toLowerCase().includes(q),
    );
  }, [options, query]);

  const displayValue = open ? query : selected?.label ?? "";

  return (
    <div ref={rootRef} className={`relative ${className ?? ""}`}>
      <input
        aria-label={ariaLabel}
        autoComplete="off"
        className={inputClassName ?? DEFAULT_INPUT_CLASS}
        disabled={disabled}
        id={id}
        name={name}
        placeholder={placeholder}
        ref={ref}
        required={required}
        type="text"
        value={displayValue}
        onBlur={(event) => {
          // Ignore blurs caused by interacting with a suggestion inside the dropdown.
          if (rootRef.current?.contains(event.relatedTarget as Node | null)) return;
          onBlur?.();
        }}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          setQuery("");
          setOpen(true);
        }}
      />
      <ChevronDown
        size={12}
        aria-hidden="true"
        className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[#555F68]"
      />
      {open && (
        <div className="absolute z-50 mt-0.5 max-h-56 w-full overflow-y-auto border border-[#B8C4CC] bg-white shadow-lg">
          {emptyOptionLabel ? (
            <button
              className="block w-full px-2 py-1 text-left text-xs text-[#555F68] hover:bg-[#EAF4F6]"
              type="button"
              onClick={() => {
                onChange("");
                setQuery("");
                setOpen(false);
              }}
            >
              {emptyOptionLabel}
            </button>
          ) : null}
          {filtered.map((option) => (
            <button
              key={option.value}
              className={`block w-full px-2 py-1 text-left text-xs hover:bg-[#EAF4F6] ${
                option.value === value ? "bg-[#D9EDF7] font-semibold" : ""
              } ${option.disabled ? "cursor-not-allowed text-gray-400 hover:bg-transparent" : ""}`}
              disabled={option.disabled}
              type="button"
              onClick={() => {
                if (option.disabled) return;
                onChange(option.value);
                setQuery("");
                setOpen(false);
              }}
            >
              {option.label}
              {option.hint ? (
                <span className="ml-1 text-[10px] text-[#6B7280]">{option.hint}</span>
              ) : null}
            </button>
          ))}
          {filtered.length === 0 && (
            <div className="px-2 py-1 text-xs text-gray-400">No matches</div>
          )}
        </div>
      )}
    </div>
  );
});

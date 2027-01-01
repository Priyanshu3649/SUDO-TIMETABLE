import { Children, isValidElement, type ReactNode } from "react";

import { Combobox, type ComboboxOption } from "./combobox";

/** Minimal event shape the native `<select onChange>` consumers rely on. */
type SelectLikeEvent = { target: { value: string; name?: string } };

interface TypeaheadSelectProps {
  value: string;
  onChange?: (event: SelectLikeEvent) => void;
  children?: ReactNode;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  name?: string;
  id?: string;
  required?: boolean;
  ariaLabel?: string;
}

function nodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (isValidElement(node)) return nodeText((node.props as { children?: ReactNode }).children);
  return "";
}

function collectOptions(children: ReactNode, out: ComboboxOption[] = []): ComboboxOption[] {
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    const props = child.props as { value?: unknown; children?: ReactNode; disabled?: unknown };
    if (child.type === "option") {
      out.push({
        value: String(props.value ?? ""),
        label: nodeText(props.children),
        disabled: Boolean(props.disabled),
      });
    } else if (child.type === "optgroup") {
      collectOptions(props.children, out);
    }
  });
  return out;
}

/**
 * Drop-in replacement for a native `<select>` that adds typeahead behaviour:
 * users can type to filter, then pick a suggestion. Accepts the same `<option>`
 * children and a native-`onChange`-compatible handler so call sites stay simple.
 */
export const TypeaheadSelect = ({
  value,
  onChange,
  children,
  placeholder,
  className,
  disabled,
  name,
  id,
  required,
  ariaLabel,
}: TypeaheadSelectProps) => {
  const options = collectOptions(children);
  return (
    <Combobox
      ariaLabel={ariaLabel}
      className={className}
      disabled={disabled}
      id={id}
      name={name}
      options={options}
      placeholder={placeholder}
      required={required}
      value={value}
      onChange={(next) => onChange?.({ target: { value: next, name } })}
    />
  );
};

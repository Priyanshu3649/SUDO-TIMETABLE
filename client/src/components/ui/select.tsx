import {
  Children,
  forwardRef,
  isValidElement,
  type ChangeEvent,
  type FocusEvent,
  type ReactNode,
  type SelectHTMLAttributes,
} from "react";

import { cn } from "@/lib/utils";

import { Combobox, type ComboboxOption } from "./combobox";

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement>;

const FIELD_CLASS =
  "flex h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none transition-colors duration-200 focus:border-primary focus:ring-2 focus:ring-primary/15 disabled:cursor-not-allowed disabled:opacity-50";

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
 * Form `<select>` replacement with typeahead/auto-suggest: users can type to
 * filter suggestions and either pick one or keep the current value. The public
 * API matches a native `<select>` (native-`onChange` event, `ref` and `onBlur`
 * are forwarded) so `react-hook-form`'s `register()` continues to work.
 */
export const Select = forwardRef<HTMLInputElement, SelectProps>(function Select(
  {
    "aria-label": ariaLabel,
    children,
    className,
    defaultValue,
    disabled,
    id,
    name,
    onBlur,
    onChange,
    required,
    value,
  },
  ref,
) {
  const options = collectOptions(children);
  const emptyOption = options.find((option) => option.value === "");
  const current =
    value !== undefined && value !== null
      ? String(value)
      : defaultValue !== undefined && defaultValue !== null
        ? String(defaultValue)
        : "";

  return (
    <Combobox
      ariaLabel={ariaLabel}
      className={undefined}
      disabled={disabled}
      emptyOptionLabel={undefined}
      id={id}
      inputClassName={cn(FIELD_CLASS, className)}
      name={name}
      options={options}
      placeholder={emptyOption?.label ?? "Select…"}
      ref={ref}
      required={required}
      value={current}
      onBlur={() => {
        onBlur?.({
          target: { name, value: current },
        } as unknown as FocusEvent<HTMLSelectElement>);
      }}
      onChange={(next) => {
        onChange?.({
          target: { name, value: next },
        } as unknown as ChangeEvent<HTMLSelectElement>);
      }}
    />
  );
});

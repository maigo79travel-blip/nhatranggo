"use client";
import type { InputHTMLAttributes } from "react";

export function DialogField({
  label,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block min-w-0 text-sm font-medium text-on-surface">
      {label}
      {props.required && (
        <span aria-hidden="true" className="ml-1 text-error">
          *
        </span>
      )}
      <input
        {...props}
        aria-label={props["aria-label"] ?? label}
        inputMode={
          props.inputMode ??
          (props.type === "number"
            ? "numeric"
            : props.type === "tel"
              ? "tel"
              : undefined)
        }
        className="mt-2 block min-h-12 w-full min-w-0 rounded-xl border border-border-default bg-surface px-3 py-2.5 text-base font-normal text-on-surface transition-colors focus:border-primary disabled:bg-surface-muted disabled:opacity-70"
      />
    </label>
  );
}

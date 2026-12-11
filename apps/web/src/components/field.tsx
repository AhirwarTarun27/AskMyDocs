import type { InputHTMLAttributes } from 'react';

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  name: string;
}

/** A labelled text input, styled to docs/design.md. */
export function Field({ label, ...input }: FieldProps) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      {label}
      <input
        required
        {...input}
        className="rounded border border-graphite bg-surface px-3 py-2 text-base"
      />
    </label>
  );
}

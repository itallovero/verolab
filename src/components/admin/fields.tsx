import type { ReactNode } from "react";

export function Field({ label, hint, children, className = "" }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-[13px] font-medium text-ice">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
}

export function Input({ label, hint, name, defaultValue, type = "text", required, placeholder, className, ...rest }: {
  label: string; hint?: ReactNode; name: string; defaultValue?: string | number | null; type?: string; required?: boolean;
  placeholder?: string; className?: string; maxLength?: number; step?: string; min?: string;
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      <input name={name} type={type} defaultValue={defaultValue ?? ""} required={required} placeholder={placeholder} className="field" {...rest} />
    </Field>
  );
}

export function TextArea({ label, hint, name, defaultValue, rows = 4, required, mono, className, placeholder }: {
  label: string; hint?: ReactNode; name: string; defaultValue?: string | null; rows?: number; required?: boolean; mono?: boolean; className?: string; placeholder?: string;
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      <textarea name={name} defaultValue={defaultValue ?? ""} rows={rows} required={required} placeholder={placeholder}
        className={`field ${mono ? "font-mono text-[13px]" : ""}`} spellCheck={!mono} />
    </Field>
  );
}

export function Select({ label, hint, name, defaultValue, options, required, className }: {
  label: string; hint?: ReactNode; name: string; defaultValue?: string | null; options: { value: string; label: string }[]; required?: boolean; className?: string;
}) {
  return (
    <Field label={label} hint={hint} className={className}>
      <select name={name} defaultValue={defaultValue ?? ""} required={required} className="field">
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </Field>
  );
}

export function Checkbox({ label, name, value, defaultChecked }: { label: string; name: string; value?: string; defaultChecked?: boolean }) {
  return (
    <label className="flex items-center gap-2 text-sm text-ice">
      <input type="checkbox" name={name} value={value} defaultChecked={defaultChecked} className="h-4 w-4 accent-[#3B82F6]" /> {label}
    </label>
  );
}

export function Panel({ title, description, children, id, actions }: { title: string; description?: ReactNode; children: ReactNode; id?: string; actions?: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 rounded-lg border border-navy-700 bg-navy-900/60">
      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-navy-700/70 px-5 py-4">
        <div>
          <h2 className="text-[15px] font-semibold text-ice">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
        </div>
        {actions}
      </header>
      <div className="p-5">{children}</div>
    </section>
  );
}

export function PageTitle({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-ice">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

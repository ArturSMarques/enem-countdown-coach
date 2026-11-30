import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { AREAS, type Area } from "@/lib/data";

/**
 * Interface kit (phase 19): the same few pieces on every screen, in the language of option B
 * (big display titles, pills, cards that sink when pressed). Colors, radius and shadows come from
 * the tokens in src/styles.css; nothing here defines a second system.
 */

/** Page title with an optional small line above it, a subtitle and actions on the right. */
export function PageHeader({
  title,
  subtitle,
  eyebrow,
  right,
}: {
  title: string;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  right?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3 px-5 pb-4 pt-6">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-1 text-xs font-bold uppercase tracking-wider text-primary">{eyebrow}</p>
        )}
        <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight">
          {title}
        </h1>
        {subtitle && <p className="mt-1 text-sm text-muted-foreground">{subtitle}</p>}
      </div>
      {right && <div className="flex shrink-0 flex-wrap gap-2">{right}</div>}
    </header>
  );
}

/**
 * A row of pill buttons to pick one option (area, subject, level...). Scrolls sideways on phones
 * and wraps on wider screens. Selected state is said with aria-pressed, never color alone.
 */
export function PillTabs<T extends string | number>({
  items,
  value,
  onChange,
  label,
  className = "",
}: {
  items: { id: T; label: ReactNode; icon?: LucideIcon; extra?: ReactNode }[];
  value: T;
  onChange: (id: T) => void;
  label: string;
  className?: string;
}) {
  return (
    <ul
      aria-label={label}
      className={`-mx-5 flex gap-2 overflow-x-auto px-5 pb-1.5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0 ${className}`}
    >
      {items.map((it) => {
        const on = it.id === value;
        return (
          <li key={String(it.id)} className="shrink-0">
            <button
              type="button"
              aria-pressed={on}
              onClick={() => onChange(it.id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 px-3.5 py-1.5 text-sm font-bold shadow-[0_3px_0_var(--border-strong)] transition-colors ${on ? "border-foreground bg-foreground text-background" : "border-[var(--border-strong)] bg-card hover:bg-muted"}`}
            >
              {it.icon && <it.icon className="h-4 w-4" aria-hidden />}
              {it.label}
              {it.extra && <span className="text-xs font-semibold opacity-90">{it.extra}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/** One number with its label, for summaries (results, counts by level). */
export function StatCard({
  label,
  value,
  hint,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <div className="card-soft min-w-0 p-3">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="font-display text-2xl font-extrabold leading-tight tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

/** What to show when a list is empty: what will appear here and how to get there. */
export function EmptyState({
  icon: Icon,
  title,
  children,
  action,
}: {
  icon?: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="rounded-3xl border-2 border-dashed border-[var(--border-strong)] p-5 text-center">
      {Icon && <Icon className="mx-auto h-7 w-7 text-muted-foreground" aria-hidden />}
      <p className="mt-2 font-display text-lg font-extrabold">{title}</p>
      {children && <div className="mt-1 text-sm text-muted-foreground">{children}</div>}
      {action && <div className="mt-3 flex justify-center">{action}</div>}
    </section>
  );
}

export function AreaTag({ area, label }: { area: Area; label?: string }) {
  const a = AREAS[area];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-bold ${a.soft} ${a.color}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${a.dot}`} />
      {label ?? a.short}
    </span>
  );
}

export function Chip({
  active,
  onClick,
  children,
}: {
  active?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active ?? false}
      className={`shrink-0 rounded-full border-2 px-3.5 py-1.5 text-sm font-bold shadow-[0_3px_0_var(--border-strong)] transition-colors ${active ? "border-foreground bg-foreground text-background" : "border-[var(--border-strong)] bg-card text-foreground hover:bg-muted"}`}
    >
      {children}
    </button>
  );
}

export function Progress({ value }: { value: number }) {
  return (
    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
      <div
        className="h-full rounded-full bg-primary transition-[width] duration-500"
        style={{ width: `${Math.round(value * 100)}%` }}
      />
    </div>
  );
}

/**
 * Loading: a skeleton of the page (title, a highlight card and a few cards) instead of a lone
 * "Carregando…". The pulse stops with "reduce motion" and "Economia de dados" (global rule).
 */
export function Loading() {
  const bar = "rounded-2xl bg-muted animate-pulse";
  return (
    <div role="status" aria-live="polite" className="space-y-4 px-5 pt-6">
      <span className="sr-only">Carregando…</span>
      <div className={`h-4 w-40 ${bar}`} />
      <div className={`h-9 w-56 ${bar}`} />
      <div className={`h-28 w-full rounded-3xl ${bar}`} />
      <div className="grid grid-cols-2 gap-3">
        <div className={`h-24 ${bar}`} />
        <div className={`h-24 ${bar}`} />
      </div>
      <div className={`h-20 w-full ${bar}`} />
    </div>
  );
}

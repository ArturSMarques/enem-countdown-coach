import { Link, useRouterState } from "@tanstack/react-router";
import { LayoutGrid } from "lucide-react";
import { useState } from "react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { useAccount } from "@/lib/account-store";
import { APP_NAME } from "@/lib/brand";
import {
  DESKTOP_TABS,
  hideNav,
  isActive,
  LEGAL_LINKS,
  MOBILE_TABS,
  moreGroups,
  moreIsActive,
  navItem,
} from "@/lib/nav";
import { todayISO } from "@/lib/planner";
import { reviewsDue } from "@/lib/review";
import { useAppState } from "@/lib/store";

/**
 * App navigation (phase 16, option B): a floating pill at the bottom on phones and tablets, a pill
 * at the top on wide screens (≥ 1024 px), and the "Mais" sheet with everything else. Built from
 * src/lib/nav.ts. Badges: blocks left today (Hoje) and a dot when a review is due (Conteúdos).
 */
export function AppNav() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const { state, ready } = useAppState();
  const { roles } = useAccount();
  const [open, setOpen] = useState(false);
  if (hideNav(path)) return null;

  const today = todayISO();
  const left = ready ? (state.plan[today] ?? []).filter((b) => !b.done).length : 0;
  const due = ready ? reviewsDue(state.attempts, today).length : 0;
  const badge = (to: string) =>
    to === "/hoje" && left > 0
      ? {
          text: String(left),
          label: `${left} ${left === 1 ? "bloco restante" : "blocos restantes"} hoje`,
        }
      : to === "/conteudos" && due > 0
        ? { text: "", label: `${due} ${due === 1 ? "revisão pendente" : "revisões pendentes"}` }
        : null;

  return (
    <>
      {/* Wide screens: pill at the top */}
      <nav
        aria-label="Navegação principal"
        className="sticky top-3 z-40 mx-auto mt-3 hidden w-max items-center gap-1 rounded-full border bg-card/95 p-1.5 shadow-[0_8px_28px_-12px_color-mix(in_oklab,var(--foreground)_35%,transparent)] backdrop-blur-md lg:flex"
      >
        <Link to="/" className="mr-1 flex items-center px-1" aria-label={`${APP_NAME}: Início`}>
          <img src="/favicon.svg" alt="" className="h-8 w-8 rounded-lg" />
        </Link>
        {DESKTOP_TABS.map((to) => {
          const item = navItem(to);
          const active = isActive(path, to);
          const b = badge(to);
          return (
            <Link
              key={to}
              to={to}
              aria-current={active ? "page" : undefined}
              className={`relative flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold transition-colors ${active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`}
            >
              <item.icon className="h-4 w-4" aria-hidden />
              {item.label}
              {b && <Badge {...b} />}
            </Link>
          );
        })}
        <span className="mx-1 h-6 w-px bg-border" aria-hidden />
        <MoreButton
          active={moreIsActive(path, DESKTOP_TABS, roles)}
          onClick={() => setOpen(true)}
          wide
        />
      </nav>

      {/* Phones and tablets: floating pill at the bottom */}
      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-xl rounded-full border bg-card/95 p-1.5 shadow-[0_8px_28px_-10px_color-mix(in_oklab,var(--foreground)_40%,transparent)] backdrop-blur-md lg:hidden"
      >
        <ul className="grid grid-cols-5">
          {MOBILE_TABS.map((to) => {
            const item = navItem(to);
            const active = isActive(path, to);
            const b = badge(to);
            return (
              <li key={to}>
                <Link
                  to={to}
                  aria-current={active ? "page" : undefined}
                  className={`relative flex flex-col items-center gap-0.5 rounded-full py-1.5 text-[11px] font-bold transition-colors ${active ? "bg-foreground text-background" : "text-muted-foreground"}`}
                >
                  <item.icon className="h-5 w-5" aria-hidden />
                  {item.label}
                  {b && <Badge {...b} />}
                </Link>
              </li>
            );
          })}
          <li>
            <MoreButton
              active={moreIsActive(path, MOBILE_TABS, roles)}
              onClick={() => setOpen(true)}
            />
          </li>
        </ul>
      </nav>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="bottom"
          className="mx-auto max-h-[85vh] max-w-xl overflow-y-auto rounded-t-3xl pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        >
          <SheetTitle className="font-display text-xl font-extrabold">Mais</SheetTitle>
          <SheetDescription className="sr-only">Todas as outras partes do app</SheetDescription>
          <div className="mt-3 space-y-4">
            {moreGroups(
              typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches
                ? DESKTOP_TABS
                : MOBILE_TABS,
              roles,
            ).map((g) => (
              <section key={g.group} aria-label={g.label}>
                <p className="mb-1.5 text-[11px] font-extrabold uppercase tracking-widest text-muted-foreground">
                  {g.label}
                </p>
                <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {g.items.map((i) => {
                    const active = isActive(path, i.to);
                    return (
                      <li key={i.to}>
                        <Link
                          to={i.to}
                          onClick={() => setOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className={`flex items-center gap-2 rounded-2xl border px-3 py-3 text-sm font-bold ${active ? "border-primary bg-accent text-accent-foreground" : "bg-card hover:bg-muted"}`}
                        >
                          <i.icon className="h-5 w-5 text-primary" aria-hidden />
                          {i.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            <p className="flex flex-wrap gap-x-4 gap-y-1 border-t pt-3 text-xs font-semibold">
              {LEGAL_LINKS.map((l) => (
                <Link key={l.to} to={l.to} onClick={() => setOpen(false)} className="text-primary">
                  {l.label}
                </Link>
              ))}
            </p>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}

function MoreButton({
  active,
  onClick,
  wide,
}: {
  active: boolean;
  onClick: () => void;
  wide?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      aria-current={active ? "page" : undefined}
      className={
        wide
          ? `flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-bold ${active ? "bg-foreground text-background" : "text-muted-foreground hover:bg-muted hover:text-foreground"}`
          : `flex w-full flex-col items-center gap-0.5 rounded-full py-1.5 text-[11px] font-bold ${active ? "bg-foreground text-background" : "text-muted-foreground"}`
      }
    >
      <LayoutGrid className={wide ? "h-4 w-4" : "h-5 w-5"} aria-hidden />
      Mais
    </button>
  );
}

function Badge({ text, label }: { text: string; label: string }) {
  return (
    <span
      className={`absolute flex items-center justify-center rounded-full bg-area-red font-extrabold text-white ${text ? "-top-0.5 right-[calc(50%-1.6rem)] h-4 min-w-4 px-1 text-[10px] lg:-right-0.5 lg:top-0" : "right-[calc(50%-1.1rem)] top-1 h-2.5 w-2.5 lg:right-1.5 lg:top-1.5"}`}
    >
      {text}
      <span className="sr-only">{label}</span>
    </span>
  );
}

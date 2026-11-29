import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Clapperboard,
  ClipboardList,
  House,
  ListChecks,
  PlayCircle,
  Settings2,
  ShieldCheck,
  Sun,
  Timer,
  Trophy,
  User,
  type LucideIcon,
} from "lucide-react";

/**
 * Every place of the app, in one list (phase 16, option B of docs/propostas/inicio.html). The
 * phone and tablet bar, the desktop bar at the top and the "Mais" sheet are all built from here,
 * so a new screen only needs to be added once. Every screen is at most 2 taps from the home:
 * a tab, or "Mais" and then the item (a test checks it).
 */
export type NavGroup = "estudar" | "treinar" | "acompanhar" | "conta";
export type NavRole = "professor" | "curador" | "admin";

export type NavItem = {
  to: string;
  label: string;
  icon: LucideIcon;
  group: NavGroup;
  /** Only for accounts with this role. */
  role?: NavRole;
};

export const NAV_GROUP_LABEL: Record<NavGroup, string> = {
  estudar: "Estudar",
  treinar: "Treinar",
  acompanhar: "Acompanhar",
  conta: "Conta",
};

export const NAV_ITEMS: NavItem[] = [
  { to: "/", label: "Início", icon: House, group: "estudar" },
  { to: "/hoje", label: "Hoje", icon: Sun, group: "estudar" },
  { to: "/cronograma", label: "Cronograma", icon: CalendarDays, group: "estudar" },
  { to: "/conteudos", label: "Conteúdos", icon: BookOpen, group: "estudar" },
  { to: "/aulas", label: "Aulas", icon: PlayCircle, group: "estudar" },
  { to: "/questoes", label: "Questões", icon: ListChecks, group: "treinar" },
  { to: "/simulado", label: "Simulado", icon: Timer, group: "treinar" },
  { to: "/desempenho", label: "Desempenho", icon: BarChart3, group: "acompanhar" },
  { to: "/ranking", label: "Ranking", icon: Trophy, group: "acompanhar" },
  { to: "/perfil", label: "Perfil", icon: User, group: "conta" },
  { to: "/onboarding", label: "Ajustes", icon: Settings2, group: "conta" },
  { to: "/professor", label: "Professor", icon: ClipboardList, group: "conta", role: "professor" },
  { to: "/curadoria", label: "Curadoria", icon: Clapperboard, group: "conta", role: "curador" },
  { to: "/admin", label: "Administração", icon: ShieldCheck, group: "conta", role: "admin" },
];

/** Footer links of the "Mais" sheet. */
export const LEGAL_LINKS = [
  { to: "/termos", label: "Termos de Uso" },
  { to: "/privacidade", label: "Privacidade" },
  { to: "/creditos", label: "Créditos e fontes" },
] as const;

/** Phone and tablet: 4 places + "Mais". Desktop: a few more on the top bar + "Mais". */
export const MOBILE_TABS = ["/", "/hoje", "/conteudos", "/questoes"] as const;
export const DESKTOP_TABS = [
  "/",
  "/hoje",
  "/conteudos",
  "/questoes",
  "/simulado",
  "/desempenho",
] as const;

export const navItem = (to: string) => NAV_ITEMS.find((i) => i.to === to)!;

/** The places this account can see (role pages only for those who have the role). */
export const visibleItems = (roles: readonly string[]) =>
  NAV_ITEMS.filter((i) => !i.role || roles.includes(i.role));

/** Whether a place is the current one. A topic page counts as Conteúdos. */
export function isActive(path: string, to: string): boolean {
  if (to === "/") return path === "/";
  return path === to || path.startsWith(`${to}/`);
}

/** "Mais" is highlighted when the current page is one of its items (not a tab). */
export function moreIsActive(path: string, tabs: readonly string[], roles: readonly string[]) {
  if (tabs.some((t) => isActive(path, t))) return false;
  return (
    visibleItems(roles).some((i) => isActive(path, i.to)) ||
    LEGAL_LINKS.some((l) => isActive(path, l.to))
  );
}

/** Items of the "Mais" sheet, by group, without the ones already on the bar. */
export function moreGroups(tabs: readonly string[], roles: readonly string[]) {
  const items = visibleItems(roles).filter((i) => !tabs.includes(i.to));
  return (Object.keys(NAV_GROUP_LABEL) as NavGroup[])
    .map((g) => ({
      group: g,
      label: NAV_GROUP_LABEL[g],
      items: items.filter((i) => i.group === g),
    }))
    .filter((g) => g.items.length > 0);
}

/** Pages where the navigation bars stay hidden (the first plan, where there is nowhere to go yet). */
export const hideNav = (path: string) => path.startsWith("/onboarding");

import { readFileSync } from "node:fs";
import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";
import {
  DESKTOP_TABS,
  hideNav,
  isActive,
  LEGAL_LINKS,
  MOBILE_TABS,
  moreGroups,
  moreIsActive,
  NAV_ITEMS,
  visibleItems,
} from "@/lib/nav";
import { routeTree } from "@/routeTree.gen";

const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
const pages = Object.keys(router.routesByPath as unknown as Record<string, unknown>)
  .map((p) => p.replace(/\/$/, "") || "/")
  .filter((p) => !p.includes("$"));

// Pages reached on purpose from somewhere else: e-mail links and the account button in the header.
const REACHED_OTHERWISE: Record<string, string> = {
  "/entrar": "botão Entrar no topo do Início e de Hoje",
  "/nova-senha": "link do e-mail de nova senha",
  "/responsavel": "link do e-mail do responsável",
  "/descadastrar": "link do e-mail de lembrete",
};

describe("navegação (fase 16)", () => {
  it("a lista de páginas do app foi lida", () => {
    expect(pages.length).toBeGreaterThan(20);
    expect(pages).toContain("/hoje");
  });

  it("todo destino do menu existe como página", () => {
    for (const i of [...NAV_ITEMS, ...LEGAL_LINKS]) expect(pages, i.to).toContain(i.to);
  });

  it("toda página fica a no máximo 2 toques do Início, em qualquer tamanho de tela", () => {
    const allRoles = ["professor", "curador", "admin"];
    for (const tabs of [MOBILE_TABS, DESKTOP_TABS]) {
      const inMore = moreGroups(tabs, allRoles).flatMap((g) => g.items.map((i) => i.to));
      const reachable = new Set<string>([
        ...tabs,
        ...inMore,
        ...LEGAL_LINKS.map((l) => l.to),
        ...Object.keys(REACHED_OTHERWISE),
      ]);
      for (const p of pages) expect(reachable.has(p), `${p} fora do menu`).toBe(true);
    }
  });

  it("a barra do celular tem 4 lugares + Mais, e o Início é o primeiro", () => {
    expect(MOBILE_TABS).toEqual(["/", "/hoje", "/conteudos", "/questoes"]);
    expect(DESKTOP_TABS.slice(0, 4)).toEqual([...MOBILE_TABS]);
  });

  it("estado ativo: Início só na raiz; página de tópico conta como Conteúdos", () => {
    expect(isActive("/", "/")).toBe(true);
    expect(isActive("/hoje", "/")).toBe(false);
    expect(isActive("/conteudos/mat-porc", "/conteudos")).toBe(true);
    expect(isActive("/questoes", "/questoes")).toBe(true);
    expect(isActive("/questoesx", "/questoes")).toBe(false);
  });

  it("'Mais' fica ativo nas páginas que não estão na barra", () => {
    expect(moreIsActive("/ranking", MOBILE_TABS, [])).toBe(true);
    expect(moreIsActive("/termos", MOBILE_TABS, [])).toBe(true);
    expect(moreIsActive("/hoje", MOBILE_TABS, [])).toBe(false);
    expect(moreIsActive("/simulado", DESKTOP_TABS, [])).toBe(false);
    expect(moreIsActive("/simulado", MOBILE_TABS, [])).toBe(true);
  });

  it("painéis de professor, curadoria e admin só para quem tem o papel", () => {
    const tos = (roles: string[]) => visibleItems(roles).map((i) => i.to);
    expect(tos([])).not.toContain("/professor");
    expect(tos([])).not.toContain("/admin");
    expect(tos(["professor"])).toContain("/professor");
    expect(tos(["professor"])).not.toContain("/curadoria");
    expect(tos(["admin"])).toContain("/admin");
  });

  it("o 'Mais' não repete o que já está na barra", () => {
    for (const tabs of [MOBILE_TABS, DESKTOP_TABS]) {
      const inMore = moreGroups(tabs, []).flatMap((g) => g.items.map((i) => i.to));
      for (const t of tabs) expect(inMore).not.toContain(t);
    }
  });

  it("a barra some só no primeiro plano (onboarding)", () => {
    expect(hideNav("/onboarding")).toBe(true);
    expect(hideNav("/")).toBe(false);
  });

  it("o app instalado guarda o Início e o Hoje para abrir sem internet", () => {
    const root = readFileSync("src/routes/__root.tsx", "utf8");
    const sw = readFileSync("public/sw.js", "utf8");
    expect(root).toMatch(/OFFLINE_TABS = \[\s*"\/",\s*"\/hoje",/);
    expect(sw).toMatch(/PRECACHE = \[\s*"\/",\s*"\/hoje",/);
    expect(sw).not.toContain('"reta-enem-v2"');
  });
});

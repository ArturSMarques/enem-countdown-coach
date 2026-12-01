import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { startAccount } from "@/lib/account-store";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { AppNav } from "@/components/AppNav";
import { FeedbackDialog } from "@/components/FeedbackDialog";
import { useAppState } from "@/lib/store";
import { APP_NAME } from "@/lib/brand";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-7xl font-extrabold text-foreground">404</h1>
        <h2 className="mt-4 font-display text-xl font-extrabold text-foreground">
          Página não encontrada
        </h2>
        <div className="mt-6">
          <Link to="/" className="btn-3d btn-3d-primary px-5 py-2.5 text-sm">
            Voltar para o Início
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-xl font-extrabold text-foreground">Algo deu errado</h1>
        <button
          onClick={() => {
            router.invalidate();
            reset();
          }}
          className="btn-3d btn-3d-primary mt-6 px-5 py-2.5 text-sm"
        >
          Tentar novamente
        </button>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: `${APP_NAME} — cronograma de estudos` },
      { name: "description", content: "Cronograma dinâmico para os últimos dias antes do ENEM." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#007565" },
      { name: "apple-mobile-web-app-title", content: "Reta Enem" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      // Icon delivered by the team (phase 20; source and steps in docs/icone/README.md): .ico with
      // 16–64 px for tabs, a 192 px PNG for browsers that prefer it, and the 180 px icon iOS uses
      // when the site is added to the home screen.
      { rel: "icon", href: "/favicon.ico", sizes: "any" },
      { rel: "icon", href: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      // Installable app (PWA): manifest with icons; the service worker is registered below.
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap",
      },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

/** Starts the account session (Supabase) in the browser, when accounts are configured. */
function AccountBoot() {
  useEffect(() => startAccount(), []);
  return null;
}

const OFFLINE_TABS = [
  "/",
  "/hoje",
  "/cronograma",
  "/conteudos",
  "/questoes",
  "/desempenho",
  "/aulas",
  "/simulado",
];

/**
 * Registers the service worker (public/sw.js) in production builds, so pages already opened work
 * without internet. Not in development, where caching would hide code changes.
 */
function ServiceWorker() {
  useEffect(() => {
    if (import.meta.env.DEV || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register("/sw.js")
      .then(() => navigator.serviceWorker.ready)
      .then((reg) => {
        // Save the main tabs in the background, so they open offline even before being visited.
        if (navigator.onLine) reg.active?.postMessage({ type: "warm", paths: OFFLINE_TABS });
      })
      .catch(() => {
        /* offline support is optional: the app works without it */
      });
  }, []);
  return null;
}

function ThemeSync() {
  const { state, ready } = useAppState();
  useEffect(() => {
    if (!ready) return;
    // Light is the default (team decision, phase 16); dark only when the student chooses it.
    const dark = state.theme === "dark";
    document.documentElement.classList.toggle("dark", dark);
  }, [state.theme, ready]);
  useEffect(() => {
    if (ready) document.documentElement.classList.toggle("data-saver", state.dataSaver);
  }, [state.dataSaver, ready]);
  return null;
}

/**
 * The page column. Most screens stay a single readable column; the screens in WIDE (Início,
 * Conteúdos and topic pages, Cronograma, Desempenho, Perfil) use two or three columns on wide
 * screens, so they get more room.
 */
const WIDE = [
  "/",
  "/conteudos",
  "/cronograma",
  "/desempenho",
  "/perfil",
  "/professor",
  "/curadoria",
  "/termos",
  "/privacidade",
];

function MainColumn({ children }: { children: ReactNode }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <main
      id="conteudo"
      className={`mx-auto min-h-screen pb-28 lg:pb-12 ${WIDE.some((w) => (w === "/" ? path === "/" : path.startsWith(w))) ? "max-w-2xl lg:max-w-6xl" : "max-w-2xl"}`}
    >
      {children}
    </main>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSync />
      <ServiceWorker />
      <AccountBoot />
      <AppNav />
      <MainColumn>
        <Outlet />
        <div className="mt-8 flex justify-center px-5">
          <FeedbackDialog />
        </div>
      </MainColumn>
    </QueryClientProvider>
  );
}

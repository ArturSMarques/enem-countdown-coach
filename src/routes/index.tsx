import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  CalendarDays,
  ListChecks,
  PlayCircle,
  RotateCcw,
  Settings2,
  Sun,
  Timer,
  Trophy,
  User,
  type LucideIcon,
} from "lucide-react";
import { useEffect } from "react";
import {
  CountdownCard,
  ProgressStrip,
  SiteFooter,
  TermsNotice,
  TopBar,
} from "@/components/home-bits";
import { Loading } from "@/components/ui-bits";
import { useAccount } from "@/lib/account-store";
import { APP_NAME, pageTitle } from "@/lib/brand";
import { todayISO } from "@/lib/planner";
import { reviewsDue } from "@/lib/review";
import { useAppState } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: pageTitle("Início") },
      {
        name: "description",
        content: "Seu caminho até o ENEM: contagem regressiva, o que fazer agora e todas as áreas.",
      },
      { property: "og:title", content: `${APP_NAME} — o que estudar hoje` },
      {
        property: "og:description",
        content: "Contagem regressiva, blocos de 25 a 50 minutos e foco no que mais cai.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
};

/**
 * Início (phase 16, option B): the countdown as the header, what to do now, big shortcut tiles
 * and the rest of the app. The study map and the live numbers on every shortcut come in phase 17.
 * Everything that was here before (blocks, review, checklist) now lives in /hoje.
 */
function Home() {
  const { state, ready } = useAppState();
  const account = useAccount();
  const nav = useNavigate();
  const today = todayISO();

  useEffect(() => {
    if (ready && !state.config) nav({ to: "/onboarding" });
  }, [ready, state.config, nav]);

  if (!ready || !state.config) return <Loading />;
  const blocks = state.plan[today] ?? [];
  const done = blocks.filter((b) => b.done).length;
  const left = blocks.filter((b) => !b.done).reduce((m, b) => m + b.minutes, 0);
  const due = reviewsDue(state.attempts, today).length;
  const answeredToday = state.attempts.filter((a) => a.day === today).length;
  const name = account.status === "student" ? account.profile?.apelido : undefined;

  const tiles: { to: string; title: string; text: string; icon: LucideIcon; color: string }[] = [
    {
      to: "/hoje",
      title: "Plano de hoje",
      text: blocks.length
        ? left
          ? `${blocks.length - done} ${blocks.length - done === 1 ? "bloco" : "blocos"} · ${left} min`
          : "Dia concluído"
        : "Nenhum bloco hoje",
      icon: Sun,
      color: "var(--tile-pri)",
    },
    {
      to: "/questoes",
      title: "Questões",
      text: answeredToday ? `${answeredToday} respondidas hoje` : "As questões do dia",
      icon: ListChecks,
      color: "var(--tile-mat)",
    },
    {
      to: "/simulado",
      title: "Simulado",
      text: "10 ou 20 questões, com tempo",
      icon: Timer,
      color: "var(--tile-ling)",
    },
    {
      to: "/aulas",
      title: "Aulas",
      text: "Por tópico e por nível",
      icon: PlayCircle,
      color: "var(--tile-hum)",
    },
    {
      to: "/cronograma",
      title: "Cronograma",
      text: "Os próximos dias do plano",
      icon: CalendarDays,
      color: "var(--tile-nat)",
    },
  ];
  const more: { to: string; label: string; text: string; icon: LucideIcon }[] = [
    { to: "/conteudos", label: "Conteúdos", text: "72 tópicos por área", icon: BookOpen },
    { to: "/desempenho", label: "Desempenho", text: "Pentágono e pendências", icon: BarChart3 },
    { to: "/ranking", label: "Ranking", text: "Com conta", icon: Trophy },
    { to: "/perfil", label: "Perfil", text: "Conquistas e conta", icon: User },
    { to: "/onboarding", label: "Ajustes", text: "Plano, tema e dados", icon: Settings2 },
  ];

  return (
    <div className="space-y-5 px-5 pt-6">
      <TopBar today={today} />
      <div className="space-y-2">
        <h1 className="font-display text-3xl font-extrabold leading-tight tracking-tight">
          {greeting()}
          {name ? `, ${name}` : ""}
        </h1>
        <ProgressStrip state={state} today={today} />
      </div>
      <TermsNotice state={state} />
      <CountdownCard cfg={state.config} today={today} variant="compact" />

      <section className="card-soft space-y-3 p-4" aria-labelledby="agora">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h2 id="agora" className="font-display text-lg font-extrabold">
            O que fazer agora
          </h2>
          <span className="text-xs font-semibold text-muted-foreground">
            Hoje: {done} de {blocks.length} {blocks.length === 1 ? "bloco" : "blocos"}
          </span>
        </div>
        <p className="text-sm text-muted-foreground">
          {blocks.length === 0
            ? "Nenhum bloco para hoje. Que tal algumas questões?"
            : left
              ? `Faltam ${left} min de estudo no plano de hoje.`
              : "Plano de hoje concluído. Bom trabalho."}
          {due > 0 && (
            <span className="mt-1 flex items-center gap-1.5 font-semibold text-foreground">
              <RotateCcw className="h-4 w-4 text-primary" aria-hidden />
              {due === 1 ? "1 revisão pendente" : `${due} revisões pendentes`}
            </span>
          )}
        </p>
        <Link to="/hoje" className="btn-3d btn-3d-primary w-full">
          Ver o plano de hoje <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </section>

      <section aria-label="Atalhos">
        <ul className="-mx-5 flex snap-x gap-3 overflow-x-auto px-5 pb-3 md:mx-0 md:px-0">
          {tiles.map((t) => (
            <li key={t.to} className="snap-start">
              <Link
                to={t.to}
                className="relative flex h-36 w-48 flex-col justify-between overflow-hidden rounded-3xl p-4 text-white sm:w-52"
                style={{
                  background: t.color,
                  boxShadow: `0 5px 0 color-mix(in oklab, black 25%, ${t.color})`,
                }}
              >
                <span className="font-display text-xl font-extrabold leading-tight">{t.title}</span>
                <span className="relative z-10 text-xs font-semibold opacity-95">{t.text}</span>
                <t.icon
                  className="absolute -bottom-3 -right-2 h-20 w-20 opacity-25"
                  strokeWidth={1.6}
                  aria-hidden
                />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="mais-inicio" className="space-y-2">
        <h2 id="mais-inicio" className="font-display text-lg font-extrabold">
          Mais
        </h2>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
          {more.map((m) => (
            <li key={m.to}>
              <Link to={m.to} className="card-soft flex h-full flex-col gap-1 p-3 hover:bg-muted">
                <m.icon className="h-5 w-5 text-primary" aria-hidden />
                <span className="text-sm font-bold">{m.label}</span>
                <span className="text-xs text-muted-foreground">{m.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <SiteFooter />
    </div>
  );
}

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  ListChecks,
  PlayCircle,
  Settings2,
  Sun,
  Timer,
  Trophy,
  User,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  CountdownCard,
  ProgressStrip,
  SiteFooter,
  TermsNotice,
  TopBar,
} from "@/components/home-bits";
import {
  ContinueCard,
  Recommended,
  StartPicker,
  StudyMap,
  TopicSheet,
} from "@/components/map-bits";
import { Loading } from "@/components/ui-bits";
import { useAccount } from "@/lib/account-store";
import { APP_NAME, pageTitle } from "@/lib/brand";
import type { Area } from "@/lib/data";
import { watchedStats } from "@/lib/lessons";
import { useLessons } from "@/lib/lessons-store";
import { pendingTopics } from "@/lib/performance";
import { diffDays, fmtDay, todayISO } from "@/lib/planner";
import {
  markedTopic,
  nextStep,
  progressMap,
  recommendations,
  recommendedTopic,
} from "@/lib/progress-map";
import { useAppState } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: pageTitle("Início") },
      {
        name: "description",
        content:
          "Seu caminho até o ENEM: contagem regressiva, o que fazer agora e o mapa de estudo.",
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
 * Início (phases 16 and 17, option B): the countdown as the header, "Continue de onde parou",
 * shortcut tiles with live numbers, the study map (area → subject → topic) and the
 * recommendations. Everything that was here before (blocks, review, checklist) lives in /hoje.
 */
function Home() {
  const { state, ready } = useAppState();
  const account = useAccount();
  const lessons = useLessons();
  const nav = useNavigate();
  const today = todayISO();
  const [area, setArea] = useState<Area | null>(null);
  const [detail, setDetail] = useState<string | null>(null);

  useEffect(() => {
    if (ready && !state.config) nav({ to: "/onboarding" });
  }, [ready, state.config, nav]);

  const data = useMemo(() => {
    if (!ready) return null;
    const map = progressMap(state.attempts, state.plan, today);
    const step = nextStep(state.attempts, state.plan, today, map.byTopic);
    return {
      map,
      step,
      marked: markedTopic(step, map.byTopic),
      recs: recommendations(state.attempts, today),
      pending: pendingTopics(state.attempts, today).length,
    };
  }, [ready, state.attempts, state.plan, today]);

  if (!ready || !state.config || !data) return <Loading />;
  const { map, step, marked, recs } = data;
  const isNew = state.attempts.length === 0;
  const currentArea = area ?? (marked ? map.byTopic[marked]!.topic.area : "mat");

  const blocks = state.plan[today] ?? [];
  const left = blocks.filter((b) => !b.done);
  const leftMin = left.reduce((m, b) => m + b.minutes, 0);
  const answeredToday = state.attempts.filter((a) => a.day === today).length;
  const nextDay = Object.keys(state.plan)
    .filter((d) => d > today && (state.plan[d] ?? []).length > 0)
    .sort()[0];
  const nextDayText = nextDay
    ? `${diffDays(today, nextDay) === 1 ? "Amanhã" : fmtDay(nextDay, { weekday: "long" })}: ${state.plan[nextDay]!.length} blocos`
    : "Os próximos dias do plano";
  const good = map.areas.reduce((n, a) => n + a.good, 0);
  const watched = watchedStats(lessons, state.lessonsWatched);
  const lessonsSeen = (topicIds: string[]) =>
    watchedStats(
      lessons.filter((l) => topicIds.includes(l.topicId)),
      state.lessonsWatched,
    );
  const name = account.status === "student" ? account.profile?.apelido : undefined;

  const tiles: { to: string; title: string; text: string; icon: LucideIcon; color: string }[] = [
    {
      to: "/hoje",
      title: "Plano de hoje",
      text: blocks.length
        ? left.length
          ? `${left.length} ${left.length === 1 ? "bloco" : "blocos"} · ${leftMin} min`
          : "Dia concluído"
        : "Nenhum bloco hoje",
      icon: Sun,
      color: "var(--tile-pri)",
    },
    {
      to: "/questoes",
      title: "Questões",
      text: answeredToday
        ? `${answeredToday} ${answeredToday === 1 ? "respondida" : "respondidas"} hoje`
        : "As questões do dia",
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
      text: lessons.length
        ? `${watched.seen} de ${watched.total} aulas vistas`
        : "Canais e buscas por tópico",
      icon: PlayCircle,
      color: "var(--tile-hum)",
    },
    {
      to: "/cronograma",
      title: "Cronograma",
      text: nextDayText,
      icon: CalendarDays,
      color: "var(--tile-nat)",
    },
  ];
  const more: { to: string; label: string; text: string; icon: LucideIcon }[] = [
    {
      to: "/conteudos",
      label: "Conteúdos",
      text: isNew ? "72 tópicos por área" : `${good} em Avançado ou Dominado`,
      icon: BookOpen,
    },
    {
      to: "/desempenho",
      label: "Desempenho",
      text: isNew
        ? "Ainda sem dados"
        : data.pending
          ? `${data.pending} ${data.pending === 1 ? "pendência" : "pendências"} a melhorar`
          : "Pentágono por área",
      icon: BarChart3,
    },
    {
      to: "/ranking",
      label: "Ranking",
      text: account.status === "student" ? "Semana, mês e geral" : "Com conta",
      icon: Trophy,
    },
    { to: "/perfil", label: "Perfil", text: "Conquistas e conta", icon: User },
    { to: "/onboarding", label: "Ajustes", text: "Plano, tema e dados", icon: Settings2 },
  ];

  const start = (a: Area) => {
    setArea(a);
    const first =
      recommendedTopic(map.byTopic, a) ?? map.areas.find((x) => x.area === a)!.topics[0];
    if (first) nav({ to: "/conteudos/$topicId", params: { topicId: first.topic.id } });
  };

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

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="min-w-0 space-y-5">
          {isNew ? <StartPicker areas={map.areas} onStart={start} /> : <ContinueCard step={step} />}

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
                    <span className="font-display text-xl font-extrabold leading-tight">
                      {t.title}
                    </span>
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

          <StudyMap
            areas={map.areas}
            area={currentArea}
            onArea={setArea}
            marked={marked}
            onTopic={setDetail}
            lessonsSeen={lessonsSeen}
          />
        </div>

        <div className="min-w-0 space-y-5">
          {!isNew && <Recommended active={recs.active} previous={recs.previous} today={today} />}
          <section aria-labelledby="mais-inicio" className="space-y-2">
            <h2 id="mais-inicio" className="font-display text-lg font-extrabold">
              Mais
            </h2>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-2">
              {more.map((m) => (
                <li key={m.to}>
                  <Link
                    to={m.to}
                    className="card-soft flex h-full flex-col gap-1 p-3 hover:bg-muted"
                  >
                    <m.icon className="h-5 w-5 text-primary" aria-hidden />
                    <span className="text-sm font-bold">{m.label}</span>
                    <span className="text-xs text-muted-foreground">{m.text}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>

      <SiteFooter />
      <TopicSheet
        t={detail ? map.byTopic[detail]! : null}
        onClose={() => setDetail(null)}
        lessonsSeen={lessonsSeen}
      />
    </div>
  );
}

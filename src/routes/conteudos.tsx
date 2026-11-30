import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, ChevronDown, PlayCircle, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { AreaCard, LevelLegend, LevelRing } from "@/components/map-bits";
import { MasteryDetail } from "@/components/MasteryBadge";
import { Loading, PageHeader, PillTabs } from "@/components/ui-bits";
import { AREA_ICON } from "@/lib/area-style";
import { pageTitle } from "@/lib/brand";
import { CONTENT } from "@/lib/content";
import { AREA_ORDER, AREAS, TOPICS, type Area } from "@/lib/data";
import { watchedStats } from "@/lib/lessons";
import { useLessons } from "@/lib/lessons-store";
import { todayISO } from "@/lib/planner";
import { progressMap } from "@/lib/progress-map";
import { useAppState } from "@/lib/store";
import { MASTERY_LABEL } from "@/lib/topic-mastery";

export const Route = createFileRoute("/conteudos")({
  head: () => ({
    meta: [
      { title: pageTitle("Conteúdos prioritários") },
      {
        name: "description",
        content:
          "Os tópicos que mais caem no ENEM por matéria, com prioridade e seu nível de domínio.",
      },
      { property: "og:title", content: "Conteúdos que mais caem no ENEM" },
      {
        property: "og:description",
        content: "Seu nível em cada tópico vem das questões que você responde no app.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Contents,
});

const PRI_STYLE = {
  alta: "bg-destructive/12 text-destructive",
  media: "bg-area-hum/20 text-foreground",
  baixa: "bg-muted text-muted-foreground",
};
const PRI_LABEL = { alta: "Alta incidência", media: "Média incidência", baixa: "Baixa incidência" };

/**
 * Conteúdos (phase 19, batch A): area pills, the area card (same as the map), and the topics of
 * each subject from the most to the least asked, with the computed level. Nothing is locked.
 */
function Contents() {
  const { state, ready } = useAppState();
  const lessons = useLessons();
  const [area, setArea] = useState<Area>("mat");
  const [open, setOpen] = useState<string | null>(null);
  const today = todayISO();
  const map = useMemo(
    () => (ready ? progressMap(state.attempts, state.plan, today) : null),
    [ready, state.attempts, state.plan, today],
  );
  if (!ready || !map) return <Loading />;
  const a = map.areas.find((x) => x.area === area)!;
  const strong = map.areas.reduce((n, x) => n + x.good, 0);
  const lessonsSeen = (ids: string[]) =>
    watchedStats(
      lessons.filter((l) => ids.includes(l.topicId)),
      state.lessonsWatched,
    );

  return (
    <div>
      <PageHeader
        title="Conteúdos"
        subtitle={`${strong} de ${TOPICS.length} tópicos em Avançado ou Dominado`}
        right={
          <Link to="/aulas" search={{}} className="btn-3d btn-3d-secondary px-4 py-2 text-sm">
            <PlayCircle className="h-4 w-4" aria-hidden /> Aulas
          </Link>
        }
      />
      <div className="space-y-4 px-5 pb-6">
        <PillTabs
          label="Áreas"
          value={area}
          onChange={(x) => {
            setArea(x);
            setOpen(null);
          }}
          items={AREA_ORDER.map((x) => ({ id: x, label: AREAS[x].name, icon: AREA_ICON[x] }))}
        />
        <AreaCard a={a} lessonsSeen={lessonsSeen} />
        {area !== "red" && <LevelLegend />}

        {a.subjects.map((s) => (
          <section key={s.name} aria-labelledby={`materia-${s.name}`} className="space-y-2">
            {a.subjects.length > 1 && (
              <h2
                id={`materia-${s.name}`}
                className="flex items-baseline justify-between gap-3 font-display text-lg font-extrabold"
              >
                {s.name}
                <span className="font-sans text-xs font-semibold text-muted-foreground">
                  {s.noData ? "Ainda sem dados" : `${s.good} de ${s.total} em Avançado ou Dominado`}
                </span>
              </h2>
            )}
            <ol className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {s.topics.map((t) => {
                const isOpen = open === t.topic.id;
                const essay = area === "red";
                return (
                  <li key={t.topic.id} className={isOpen ? "sm:col-span-2 lg:col-span-3" : ""}>
                    <div className="card-soft h-full p-3.5">
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => setOpen(isOpen ? null : t.topic.id)}
                        className="flex w-full items-start gap-3 text-left"
                      >
                        <LevelRing level={t.mastery.level} size={40} />
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold leading-snug">{t.topic.name}</span>
                          <span className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                            <span className="text-muted-foreground">
                              {essay ? "Sem dados" : MASTERY_LABEL[t.mastery.level]}
                            </span>
                            <span
                              className={`rounded-full px-2 py-0.5 ${PRI_STYLE[t.topic.priority]}`}
                            >
                              {PRI_LABEL[t.topic.priority]}
                            </span>
                            {CONTENT[t.topic.id] && (
                              <span className="rounded-full bg-accent px-2 py-0.5 text-accent-foreground">
                                Aprofundado
                              </span>
                            )}
                            {t.due && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-primary/15 px-2 py-0.5 text-primary">
                                <RotateCcw className="h-3 w-3" aria-hidden /> Revisão
                              </span>
                            )}
                          </span>
                        </span>
                        <ChevronDown
                          className={`mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`}
                          aria-hidden
                        />
                      </button>
                      {isOpen && (
                        <div className="animate-in fade-in mt-3 space-y-3 border-t pt-3 text-sm">
                          <p className="text-muted-foreground">{t.topic.tip}</p>
                          {!essay && <MasteryDetail mastery={t.mastery} />}
                          <div className="flex flex-wrap gap-2">
                            <Link
                              to="/conteudos/$topicId"
                              params={{ topicId: t.topic.id }}
                              className="btn-3d btn-3d-primary px-4 py-2 text-sm"
                            >
                              <BookOpen className="h-4 w-4" aria-hidden />
                              {CONTENT[t.topic.id] ? "Estudar o tópico" : "Teste rápido"}
                            </Link>
                            <Link
                              to="/aulas"
                              search={{ topic: t.topic.id }}
                              className="btn-3d btn-3d-secondary px-4 py-2 text-sm"
                            >
                              <PlayCircle className="h-4 w-4" aria-hidden /> Ver aulas
                            </Link>
                          </div>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
        <p className="text-center text-xs text-muted-foreground">
          O nível de cada tópico é calculado pelas questões que você responde no app (as dos últimos
          30 dias), com mais peso para as médias e difíceis. Questões registradas à mão em
          Desempenho não contam para o nível. A ordem segue o que mais caiu no ENEM de 2024 a 2026.
        </p>
      </div>
    </div>
  );
}

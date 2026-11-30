import { createFileRoute, Link } from "@tanstack/react-router";
import { ListChecks, Plus, Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { LEVEL_STYLE, QuestionCard } from "@/components/QuestionCard";
import {
  EmptyState,
  Loading,
  PageHeader,
  PillTabs,
  Progress,
  StatCard,
} from "@/components/ui-bits";
import { todayISO } from "@/lib/planner";
import { LEVELS, LEVEL_LABEL, LEVEL_PLURAL } from "@/lib/question-types";
import { leagueAtLeast, leagueOf } from "@/lib/league";
import { LEAGUES, SHOW_TIME_FROM } from "@/lib/league-config";
import type { LevelChoice } from "@/lib/quiz";
import { QUESTION_BY_ID, QUESTIONS, type Question } from "@/lib/questions";
import { answerQuestion, ensureDailyQuiz, moreQuestions, useAppState } from "@/lib/store";
import { pageTitle } from "@/lib/brand";

export const Route = createFileRoute("/questoes")({
  head: () => ({
    meta: [
      { title: pageTitle("Questões do dia") },
      {
        name: "description",
        content:
          "Questões no estilo ENEM, com textos, gráficos, tabelas e imagens, em três níveis de dificuldade.",
      },
      { property: "og:title", content: pageTitle("Questões do dia") },
      {
        property: "og:description",
        content:
          "Treine com questões novas todos os dias, escolhidas pelo que você está estudando.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Questions,
});

const FILTERS: [LevelChoice, string][] = [
  ["mix", "Todas"],
  ...LEVELS.map((l): [LevelChoice, string] => [l, LEVEL_LABEL[l]]),
];

function Questions() {
  const { state, ready } = useAppState();
  const [filter, setFilter] = useState<LevelChoice>("mix");
  const today = todayISO();
  useEffect(() => {
    if (ready) ensureDailyQuiz(today);
  }, [ready, today]);
  if (!ready) return <Loading />;

  const set = (state.quizDaily[today] ?? [])
    .map((id) => QUESTION_BY_ID[id])
    .filter((x): x is Question => Boolean(x));
  const done = set.filter((x) => state.quiz[x.id]);
  const hits = done.filter((x) => state.quiz[x.id]?.choice === x.answer).length;
  const finished = set.length > 0 && done.length === set.length;
  const league = leagueOf(state, today);
  const allowed = LEAGUES.find((l) => l.id === league.id)!.levels;
  const nextUnlock = LEAGUES.find((l) => l.levels.length > allowed.length);
  const showTime = leagueAtLeast(league.id, SHOW_TIME_FROM);
  const timeOf = (id: string) =>
    showTime ? state.attempts.find((a) => a.questionId === id)?.ms : undefined;
  const shown = set.filter((x) => filter === "mix" || x.level === filter);
  const left = (l: LevelChoice) =>
    QUESTIONS.filter(
      (x) => (l === "mix" ? allowed.includes(x.level) : x.level === l) && !state.quiz[x.id],
    ).length;
  const label = filter === "mix" ? "" : ` ${LEVEL_PLURAL[filter]}`;

  return (
    <div>
      <PageHeader
        title="Questões do dia"
        subtitle={`${done.length} de ${set.length} respondidas hoje`}
        right={
          <Link to="/simulado" className="btn-3d btn-3d-secondary px-4 py-2 text-sm">
            <Timer className="h-4 w-4" aria-hidden /> Mini-simulado
          </Link>
        }
      />
      <div className="px-5">
        <section className="card-soft space-y-2 p-4" aria-label="Progresso de hoje">
          <div className="flex items-baseline justify-between gap-3">
            <p className="font-display text-lg font-extrabold">
              {done.length} de {set.length} hoje
            </p>
            {done.length > 0 && (
              <p className="text-xs font-semibold text-muted-foreground">
                {hits} {hits === 1 ? "acerto" : "acertos"}
              </p>
            )}
          </div>
          <Progress value={set.length ? done.length / set.length : 0} />
          <p className="text-xs text-muted-foreground">
            Todo dia vêm questões novas, no estilo ENEM, misturando níveis e escolhidas pelo que
            está no seu plano e pelas suas pendências. Seus acertos entram no Desempenho.
          </p>
        </section>
      </div>

      <div className="mt-4 px-5">
        <PillTabs
          label="Nível das questões"
          value={filter}
          onChange={setFilter}
          items={FILTERS.filter(([value]) => value === "mix" || allowed.includes(value)).map(
            ([value, name]) => ({ id: value, label: name }),
          )}
        />
      </div>

      {nextUnlock && (
        <p className="mx-5 mt-2 text-xs text-muted-foreground">
          Na liga {league.name} vêm questões {allowed.map((l) => LEVEL_PLURAL[l]).join(" e ")}. As{" "}
          {LEVEL_PLURAL[nextUnlock.levels.at(-1)!]} entram na liga {nextUnlock.name}.
        </p>
      )}

      <div className="mt-4 space-y-3 px-5">
        {shown.map((x) => (
          <QuestionCard
            key={x.id}
            question={x}
            index={set.indexOf(x)}
            choice={state.quiz[x.id]?.choice}
            timeMs={timeOf(x.id)}
            onAnswer={(c, ms) => answerQuestion(x.id, c, ms)}
          />
        ))}
        {shown.length === 0 && (
          <EmptyState
            icon={ListChecks}
            title={`Nenhuma questão${filter === "mix" ? "" : ` ${LEVEL_LABEL[filter].toLowerCase()}`} hoje`}
          >
            Toque em “Mais questões” para buscar.
          </EmptyState>
        )}
      </div>

      {finished && filter === "mix" && (
        <p className="mx-5 mt-4 rounded-2xl bg-success/15 p-4 text-center text-sm font-bold text-success">
          Você acertou {hits} de {done.length} hoje. Bom trabalho!
        </p>
      )}

      <div className="mt-4 px-5">
        {left(filter) > 0 ? (
          <button
            type="button"
            onClick={() => moreQuestions(today, filter)}
            className="btn-3d btn-3d-secondary w-full"
          >
            <Plus className="h-4 w-4" aria-hidden /> Mais questões{label}
          </button>
        ) : (
          <p className="rounded-2xl bg-accent p-4 text-center text-sm text-accent-foreground">
            Você já respondeu todas as questões{label || " do banco"}.{" "}
            {filter === "mix"
              ? "Amanhã o app volta a sugerir as que você quer rever."
              : "Escolha outro nível."}
          </p>
        )}
        <h2 className="mt-6 font-display text-lg font-extrabold">Questões já respondidas</h2>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {LEVELS.map((l) => (
            <StatCard
              key={l}
              label={
                <span className={`rounded-full px-2 py-0.5 ${LEVEL_STYLE[l]}`}>
                  {LEVEL_LABEL[l]}
                </span>
              }
              value={QUESTIONS.filter((x) => x.level === l && state.quiz[x.id]).length}
              hint={`de ${QUESTIONS.filter((x) => x.level === l).length}`}
            />
          ))}
        </div>
        <p className="mt-3 text-center text-xs text-muted-foreground">
          Questões autorais e revisadas antes de entrar.{" "}
          <Link to="/creditos" className="font-semibold text-primary hover:underline">
            Créditos e fontes
          </Link>
        </p>
      </div>
    </div>
  );
}

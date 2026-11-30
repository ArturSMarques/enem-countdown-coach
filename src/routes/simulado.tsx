import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, RefreshCw, Timer } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { QuestionCard } from "@/components/QuestionCard";
import { Loading, PageHeader, PillTabs, StatCard } from "@/components/ui-bits";
import { AREA_ICON } from "@/lib/area-style";
import { AREAS, TOPIC_BY_ID, type Area } from "@/lib/data";
import { leagueOf } from "@/lib/league";
import { LEAGUES } from "@/lib/league-config";
import { todayISO } from "@/lib/planner";
import { LEVEL_PLURAL } from "@/lib/question-types";
import { QUESTION_BY_ID } from "@/lib/questions";
import {
  clock,
  pickSimulado,
  SIMULADO_AREAS,
  SIMULADO_CONFIG,
  simuladoResult,
  timeLimitSeconds,
  type SimuladoAnswer,
  type SimuladoResult,
} from "@/lib/simulado";
import { recalc, recordAnswers, useAppState } from "@/lib/store";
import { pageTitle } from "@/lib/brand";

export const Route = createFileRoute("/simulado")({
  head: () => ({
    meta: [
      { title: pageTitle("Mini-simulado") },
      {
        name: "description",
        content: "Mini-simulados por área do ENEM, com cronômetro e correção comentada.",
      },
      { property: "og:title", content: pageTitle("Mini-simulado") },
      { property: "og:type", content: "website" },
    ],
  }),
  component: Simulado,
});

type Run = { ids: string[]; startedAt: number; limit: number };

function Simulado() {
  const { state, ready } = useAppState();
  const [area, setArea] = useState<Area>("mat");
  const [size, setSize] = useState<number>(SIMULADO_CONFIG.sizes[0]);
  const [run, setRun] = useState<Run | null>(null);
  const [answers, setAnswers] = useState<Record<string, SimuladoAnswer>>({});
  const [result, setResult] = useState<SimuladoResult | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const finished = useRef(false);

  const remaining = run ? run.limit - Math.floor((now - run.startedAt) / 1000) : 0;

  const finish = () => {
    if (!run || finished.current) return;
    finished.current = true;
    const used = Math.min(run.limit, Math.round((Date.now() - run.startedAt) / 1000));
    recordAnswers(run.ids.flatMap((id) => (answers[id] ? [{ id, ...answers[id] }] : [])));
    setResult(simuladoResult(run.ids, answers, used));
  };

  useEffect(() => {
    if (!run || result) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [run, result]);
  useEffect(() => {
    if (run && !result && remaining <= 0) finish();
  });

  if (!ready) return <Loading />;
  const today = todayISO();
  const league = leagueOf(state, today);
  const levels = LEAGUES.find((l) => l.id === league.id)!.levels;

  const start = () => {
    const ids = pickSimulado({
      area,
      count: size,
      day: today,
      seed: String(Date.now()),
      answered: new Set(Object.keys(state.quiz)),
      league: league.id,
    });
    finished.current = false;
    setAnswers({});
    setResult(null);
    setNow(Date.now());
    setRun({ ids, startedAt: Date.now(), limit: timeLimitSeconds(ids.length) });
  };

  // ---------- setup ----------
  if (!run)
    return (
      <div>
        <PageHeader
          title="Mini-simulado"
          subtitle="Questões de uma área, com cronômetro e correção no fim."
        />
        <div className="space-y-4 px-5 pb-10">
          <section className="card-soft space-y-4 p-4">
            <div className="space-y-2">
              <h2 className="font-display text-lg font-extrabold">Área</h2>
              <PillTabs
                label="Área do simulado"
                value={area}
                onChange={setArea}
                items={SIMULADO_AREAS.map((a) => ({
                  id: a,
                  label: AREAS[a].name,
                  icon: AREA_ICON[a],
                }))}
              />
            </div>
            <div className="space-y-2">
              <h2 className="font-display text-lg font-extrabold">Quantidade</h2>
              <ul className="grid grid-cols-2 gap-2.5">
                {SIMULADO_CONFIG.sizes.map((n) => (
                  <li key={n}>
                    <button
                      type="button"
                      aria-pressed={size === n}
                      onClick={() => setSize(n)}
                      className={`relative flex w-full flex-col items-start rounded-2xl border-2 p-3 text-left shadow-[0_4px_0_var(--border-strong)] ${size === n ? "border-primary bg-accent" : "border-[var(--border-strong)] bg-card"}`}
                    >
                      <span className="font-display text-2xl font-extrabold">{n}</span>
                      <span className="text-sm font-semibold">questões</span>
                      <span className="text-xs text-muted-foreground">
                        {Math.round(timeLimitSeconds(n) / 60)} minutos
                      </span>
                      {size === n && (
                        <Check
                          className="absolute right-3 top-3 h-5 w-5 text-primary"
                          aria-hidden
                        />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <p className="text-xs text-muted-foreground">
              Você terá {clock(timeLimitSeconds(size)).replace(/:00$/, "")} minutos (3 min por
              questão, perto do ritmo do ENEM). Dá para mudar a resposta até entregar; a correção,
              com a explicação de cada questão, aparece no fim. Na liga {league.name}, as questões
              são {levels.map((l) => LEVEL_PLURAL[l]).join(", ")}.
            </p>
            <button onClick={start} className="btn-3d btn-3d-primary w-full py-3.5 text-base">
              <Timer className="h-5 w-5" aria-hidden /> Começar
            </button>
          </section>
          <p className="text-center text-xs text-muted-foreground">
            O simulado completo do ENEM (dois dias, 90 questões cada) chega quando o banco de
            questões crescer.
          </p>
        </div>
      </div>
    );

  const questions = run.ids.map((id) => QUESTION_BY_ID[id]!).filter(Boolean);
  const answeredCount = Object.keys(answers).length;

  // ---------- result ----------
  if (result)
    return (
      <div>
        <PageHeader title="Resultado" subtitle={`Mini-simulado de ${AREAS[area].name}`} />
        <div className="space-y-4 px-5 pb-10">
          <div className="grid grid-cols-3 gap-2" aria-live="polite">
            <StatCard label="Acertos" value={`${result.hits}/${result.total}`} />
            <StatCard label="Acerto" value={`${Math.round(result.rate * 100)}%`} />
            <StatCard
              label="Tempo"
              value={clock(result.usedSeconds)}
              hint={
                result.total - result.answered > 0
                  ? `${result.total - result.answered} em branco`
                  : `de ${clock(run.limit)}`
              }
            />
          </div>
          <section className="card-soft p-4">
            <h2 className="font-display text-lg font-extrabold">Por tópico</h2>
            <ul className="mt-2 space-y-2.5 text-sm">
              {result.byTopic.map((t) => (
                <li key={t.topicId} className="space-y-1">
                  <div className="flex justify-between gap-2">
                    <Link
                      to="/conteudos/$topicId"
                      params={{ topicId: t.topicId }}
                      className="font-semibold text-primary"
                    >
                      {TOPIC_BY_ID[t.topicId]?.name}
                    </Link>
                    <span className="shrink-0 font-bold tabular-nums">
                      {t.hits}/{t.total}
                    </span>
                  </div>
                  <div
                    className="h-1.5 overflow-hidden rounded-full bg-muted"
                    role="img"
                    aria-label={`${t.hits} de ${t.total} certas`}
                  >
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{ width: `${Math.round((t.hits / t.total) * 100)}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">
              As respostas já entraram no seu Desempenho (pentágono e pendências), no nível de cada
              tópico e no XP.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                onClick={() => setRun(null)}
                className="btn-3d btn-3d-primary px-4 py-2 text-sm"
              >
                Novo simulado
              </button>
              <button onClick={recalc} className="btn-3d btn-3d-secondary px-4 py-2 text-sm">
                <RefreshCw className="h-4 w-4" aria-hidden /> Atualizar cronograma com o resultado
              </button>
            </div>
          </section>
          <h2 className="font-display text-xl font-extrabold">Correção</h2>
          {questions.map((q, i) => (
            <QuestionCard
              key={q.id}
              question={q}
              index={i}
              choice={answers[q.id]?.choice}
              mode="result"
              onAnswer={() => {}}
            />
          ))}
        </div>
      </div>
    );

  // ---------- running ----------
  return (
    <div>
      <div className="sticky top-0 z-30 flex items-center justify-between gap-2 border-b bg-background/95 px-5 py-3 backdrop-blur lg:top-[4.75rem] lg:rounded-2xl lg:border">
        <p className="flex items-center gap-1.5 text-sm font-bold" role="timer">
          <Timer className="h-4 w-4 text-primary" aria-hidden />
          <span aria-label={`Tempo restante ${clock(remaining)}`}>{clock(remaining)}</span>
        </p>
        <p className="text-xs text-muted-foreground">
          {answeredCount} de {questions.length} respondidas
        </p>
        <button
          onClick={() => {
            const blank = questions.length - answeredCount;
            if (blank === 0 || confirm(`Entregar com ${blank} em branco?`)) finish();
          }}
          className="btn-3d btn-3d-primary px-4 py-1.5 text-sm"
        >
          Entregar
        </button>
      </div>
      <div className="space-y-3 px-5 pb-10 pt-4">
        {questions.map((q, i) => (
          <QuestionCard
            key={q.id}
            question={q}
            index={i}
            choice={answers[q.id]?.choice}
            mode="exam"
            onAnswer={(choice, ms) => setAnswers((prev) => ({ ...prev, [q.id]: { choice, ms } }))}
          />
        ))}
        <button onClick={finish} className="btn-3d btn-3d-primary w-full py-3.5 text-base">
          Entregar simulado
        </button>
      </div>
    </div>
  );
}

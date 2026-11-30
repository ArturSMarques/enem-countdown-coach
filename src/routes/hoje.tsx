import { createFileRoute, useNavigate } from "@tanstack/react-router";
import confetti from "canvas-confetti";
import { CalendarCheck, Flame, Sun, Sunrise, Sunset } from "lucide-react";
import { useEffect, useRef } from "react";
import { BlockCard } from "@/components/BlockCard";
import { CountdownCard, SiteFooter, TermsNotice, TopBar } from "@/components/home-bits";
import { LeagueCard } from "@/components/LeagueCard";
import { ReviewToday } from "@/components/ReviewToday";
import { EmptyState, Loading, Progress } from "@/components/ui-bits";
import { pageTitle } from "@/lib/brand";
import { checklistFor } from "@/lib/checklist";
import { type Edition, resolveExam } from "@/lib/editions";
import { leagueOf } from "@/lib/league";
import {
  diffDays,
  isFinalWeek,
  SHIFT_LABEL,
  SHIFT_ORDER,
  todayISO,
  type Shift,
} from "@/lib/planner";
import { skipToday, streakOf, toggleBlock, toggleCheck, useAppState } from "@/lib/store";

export const Route = createFileRoute("/hoje")({
  head: () => ({
    meta: [
      { title: pageTitle("Hoje") },
      {
        name: "description",
        content: "Seu plano de estudos de hoje para o ENEM, em blocos curtos.",
      },
    ],
  }),
  component: Today,
});

function Today() {
  const { state, ready } = useAppState();
  const nav = useNavigate();
  const today = todayISO();
  const blocks = state.plan[today] ?? [];
  const done = blocks.filter((b) => b.done).length;
  const allDone = blocks.length > 0 && done === blocks.length;
  const prevAll = useRef<boolean | null>(null);

  useEffect(() => {
    if (ready && !state.config) nav({ to: "/onboarding" });
  }, [ready, state.config, nav]);

  useEffect(() => {
    if (!ready) return;
    const calm = state.dataSaver || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prevAll.current === false && allDone && !calm)
      confetti({ particleCount: 120, spread: 75, origin: { y: 0.7 } });
    prevAll.current = allDone;
  }, [allDone, ready, state.dataSaver]);

  if (!ready || !state.config) return <Loading />;
  const cfg = state.config;
  const exam = resolveExam(cfg, today);
  const edition = exam.edition;
  const daysLeft = diffDays(today, cfg.examDate);
  const final = daysLeft > 0 && isFinalWeek(today, cfg.examDate);
  const streak = streakOf(state.studied);
  const skipped = state.skipped.includes(today);
  const shifts = SHIFT_ORDER.filter((s) => blocks.some((b) => b.shift === s));
  const total = blocks.reduce((m, b) => m + b.minutes, 0);
  const left = blocks.filter((b) => !b.done).reduce((m, b) => m + b.minutes, 0);

  return (
    <div className="px-5 pt-6">
      <TopBar today={today} />
      <h1 className="mt-3 font-display text-3xl font-extrabold tracking-tight">Hoje</h1>
      <div className="mt-3 grid gap-3">
        <TermsNotice state={state} />
        <CountdownCard cfg={cfg} today={today} variant="full" />
      </div>

      <section className="mt-4 grid grid-cols-[1fr_auto] gap-3">
        <div className="card-soft p-4">
          <div className="flex justify-between text-sm font-semibold">
            <span className="font-display text-base font-extrabold">Progresso de hoje</span>
            <span>
              {done}/{blocks.length}
            </span>
          </div>
          {blocks.length > 0 && (
            <p className="mt-0.5 text-xs text-muted-foreground">
              {left === total
                ? `${total} min de estudo hoje.`
                : left > 0
                  ? `Faltam ${left} de ${total} min de estudo hoje.`
                  : `${total} min de estudo concluídos.`}
            </p>
          )}
          <div className="mt-2.5">
            <Progress value={blocks.length ? done / blocks.length : 0} />
          </div>
        </div>
        <div className="card-soft flex flex-col items-center justify-center px-4">
          <Flame className={`h-5 w-5 ${streak ? "text-area-ling-ink" : "text-muted-foreground"}`} />
          <span className="font-display text-2xl font-extrabold leading-tight">{streak}</span>
          <span className="text-[10px] font-semibold text-muted-foreground">
            {streak === 1 ? "dia seguido" : "dias seguidos"}
          </span>
        </div>
      </section>

      <div className="mt-3 grid gap-3 md:grid-cols-2">
        <LeagueCard league={leagueOf(state, today)} />
        <ReviewToday attempts={state.attempts} today={today} />
      </div>

      {final && (
        <p className="mt-4 rounded-2xl bg-accent p-4 text-sm text-accent-foreground">
          <strong>Última semana:</strong> nada de conteúdo novo. Só revisão, resumos, simulados e
          redação.
        </p>
      )}

      {allDone && (
        <p className="mt-4 rounded-2xl bg-success/15 p-4 text-center text-sm font-bold text-success">
          Dia fechado. Bom trabalho — agora descanse.
        </p>
      )}

      {blocks.length === 0 && (
        <div className="mt-5">
          <EmptyState icon={CalendarCheck} title={skipped ? "Tudo bem" : "Nenhum bloco para hoje"}>
            {skipped
              ? "O conteúdo de hoje foi para os próximos dias."
              : "Aproveite para fazer as questões do dia ou revisar um tópico."}
          </EmptyState>
        </div>
      )}

      {shifts.map((s) => (
        <section key={s} className="mt-6">
          <h2 className="mb-2.5 flex items-center gap-2 font-display text-lg font-extrabold">
            <ShiftIcon shift={s} />
            {SHIFT_LABEL[s]}
            <span className="font-sans text-xs font-semibold text-muted-foreground">
              · {blocks.filter((b) => b.shift === s).reduce((m, b) => m + b.minutes, 0)} min
            </span>
          </h2>
          <div className="space-y-2.5">
            {blocks
              .filter((b) => b.shift === s)
              .map((b) => (
                <BlockCard key={b.id} block={b} onToggle={() => toggleBlock(today, b.id)} />
              ))}
          </div>
        </section>
      ))}

      {blocks.some((b) => !b.done) && daysLeft > 1 && (
        <button
          onClick={() => {
            if (confirm("Mover os blocos pendentes de hoje para os próximos dias?")) skipToday();
          }}
          className="mt-6 w-full rounded-full border-2 border-dashed border-[var(--border-strong)] py-3 text-sm font-bold text-muted-foreground hover:bg-muted"
        >
          Não consegui estudar hoje
        </button>
      )}

      {(final || daysLeft <= 0) && <ExamChecklist checked={state.checklist} edition={edition} />}

      <SiteFooter />
    </div>
  );
}

function ExamChecklist({
  checked,
  edition,
}: {
  checked: Record<string, boolean>;
  edition: Edition | null;
}) {
  const items = checklistFor(edition);
  const n = items.filter((c) => checked[c.id]).length;
  return (
    <section className="card-soft mt-6 p-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-extrabold">Checklist do dia da prova</h2>
        <span className="text-sm font-semibold text-muted-foreground">
          {n}/{items.length}
        </span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {edition
          ? edition.rulesFrom
            ? `Regras da edição ${edition.rulesFrom}, usadas como referência até sair o edital de ${edition.year}.`
            : `Regras do ENEM ${edition.year} (${edition.source}).`
          : "Confira horários e regras no edital da sua edição."}{" "}
        Itens marcados com “confirme no edital” podem mudar de um ano para outro.
      </p>
      <ul className="mt-3 space-y-1">
        {items.map((c) => (
          <li key={c.id}>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl p-2 hover:bg-muted">
              <input
                type="checkbox"
                checked={!!checked[c.id]}
                onChange={() => toggleCheck(c.id)}
                className="mt-0.5 h-5 w-5 accent-primary"
              />
              <span
                className={`text-sm ${checked[c.id] ? "text-muted-foreground line-through" : ""}`}
              >
                <span className="font-semibold">{c.group}:</span> {c.label}
                {c.edital && (
                  <span className="ml-1.5 whitespace-nowrap rounded-full bg-accent px-1.5 py-0.5 text-[10px] font-bold text-accent-foreground">
                    confirme no edital
                  </span>
                )}
              </span>
            </label>
          </li>
        ))}
      </ul>
      {edition?.extra?.map((x) => (
        <p key={x} className="mt-2 text-xs text-muted-foreground">
          {x}
        </p>
      ))}
    </section>
  );
}

function ShiftIcon({ shift }: { shift: Shift }) {
  if (shift === "manha") return <Sunrise className="h-4 w-4 text-area-hum-ink" />;
  if (shift === "tarde") return <Sun className="h-4 w-4 text-area-nat-ink" />;
  return <Sunset className="h-4 w-4 text-area-mat-ink" />;
}

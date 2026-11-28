import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import confetti from "canvas-confetti";
import { Flame, LogIn, Moon, Settings2, Sun, Sunrise, Sunset } from "lucide-react";
import { useEffect, useRef } from "react";
import { Avatar } from "@/components/Avatar";
import { BlockCard } from "@/components/BlockCard";
import { useAccount } from "@/lib/account-store";
import { LeagueCard } from "@/components/LeagueCard";
import { ReviewToday } from "@/components/ReviewToday";
import { leagueOf } from "@/lib/league";
import { Loading, Progress } from "@/components/ui-bits";
import { checklistFor } from "@/lib/checklist";
import { acceptedCurrentTerms, DISCLAIMER } from "@/lib/legal";
import { COURSE_BY_ID, courseLabel } from "@/lib/course-weights";
import { AREA_ORDER, AREAS, MOTIVATION } from "@/lib/data";
import { formatDays, resolveExam, type Edition } from "@/lib/editions";
import {
  diffDays,
  fmtDay,
  isFinalWeek,
  PHASE_LABEL,
  phaseOf,
  planReason,
  SHIFT_LABEL,
  SHIFT_ORDER,
  todayISO,
  type Shift,
} from "@/lib/planner";
import {
  acceptTerms,
  courseWeights,
  setTheme,
  skipToday,
  streakOf,
  toggleBlock,
  toggleCheck,
  useAppState,
} from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Hoje — Reta Final ENEM" },
      {
        name: "description",
        content: "Seu plano de estudos de hoje para a reta final do ENEM, em blocos curtos.",
      },
      { property: "og:title", content: "Reta Final ENEM — o que estudar hoje" },
      {
        property: "og:description",
        content: "Contagem regressiva, blocos de 25 a 50 minutos e foco no que mais cai.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Today,
});

/**
 * Account entry in the header, easy to find: "Entrar" when signed out, the avatar with the nickname
 * when signed in, "Completar cadastro" after a first Google login. Without accounts on the site,
 * the avatar keeps leading to the device profile.
 */
function AccountButton() {
  const account = useAccount();
  const pill = "flex h-9 items-center gap-1.5 rounded-full text-sm font-bold transition-colors";
  if (account.status === "signed-out")
    return (
      <Link
        to="/entrar"
        className={`${pill} bg-primary px-3.5 text-primary-foreground hover:bg-primary/90`}
      >
        <LogIn className="h-4 w-4" aria-hidden />
        Entrar
      </Link>
    );
  if (account.status === "no-profile")
    return (
      <Link
        to="/perfil"
        className={`${pill} border border-primary/40 bg-primary/10 px-3 text-primary hover:bg-primary/15`}
      >
        Completar cadastro
      </Link>
    );
  if (account.status === "student" && account.profile)
    return (
      <Link
        to="/perfil"
        aria-label={`Perfil de ${account.profile.apelido}`}
        className={`${pill} border bg-card py-0.5 pl-0.5 pr-3 hover:bg-muted`}
      >
        <Avatar id={account.profile.avatar} size={32} />
        <span className="max-w-[4.5rem] truncate min-[380px]:max-w-[7.5rem]">
          {account.profile.apelido}
        </span>
      </Link>
    );
  // Accounts off (everything on this device) or still loading: the device profile.
  return (
    <Link to="/perfil" aria-label="Perfil" className="rounded-full p-1 hover:bg-muted">
      <Avatar id={undefined} size={32} label="Perfil" />
    </Link>
  );
}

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
  const dark =
    typeof document !== "undefined" && document.documentElement.classList.contains("dark");
  const msg = MOTIVATION[new Date().getDate() % MOTIVATION.length];
  const skipped = state.skipped.includes(today);
  const shifts = SHIFT_ORDER.filter((s) => blocks.some((b) => b.shift === s));
  const total = blocks.reduce((m, b) => m + b.minutes, 0);
  const left = blocks.filter((b) => !b.done).reduce((m, b) => m + b.minutes, 0);

  return (
    <div className="px-5 pt-6">
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-sm font-semibold text-muted-foreground first-letter:uppercase">
          {fmtDay(today, { weekday: "long", day: "numeric", month: "long" })}
        </p>
        <div className="flex shrink-0 items-center gap-1">
          <button
            aria-label="Alternar tema"
            onClick={() => setTheme(dark ? "light" : "dark")}
            className="rounded-full p-2 text-muted-foreground hover:bg-muted"
          >
            {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
          <AccountButton />
          <Link
            to="/onboarding"
            aria-label="Ajustes"
            className="rounded-full p-2 text-muted-foreground hover:bg-muted"
          >
            <Settings2 className="h-5 w-5" />
          </Link>
        </div>
      </div>

      {!acceptedCurrentTerms(state.termsAccepted) && (
        <section
          aria-label="Termos e privacidade"
          className="mt-3 rounded-2xl border border-primary/30 bg-primary/5 p-4 text-sm"
        >
          <p className="font-semibold">Termos de Uso e Política de Privacidade</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Explicamos em linguagem simples o que o app guarda (tudo fica só neste aparelho) e que
            ele é um apoio aos estudos, sem garantia de nota. Leia os{" "}
            <Link to="/termos" className="font-semibold text-primary">
              Termos
            </Link>{" "}
            e a{" "}
            <Link to="/privacidade" className="font-semibold text-primary">
              Privacidade
            </Link>
            .
          </p>
          <button
            onClick={acceptTerms}
            className="mt-2 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground"
          >
            Li e aceito
          </button>
        </section>
      )}

      <section className="mt-3 overflow-hidden rounded-3xl bg-primary p-6 text-primary-foreground">
        <p className="text-sm font-semibold opacity-80">{final ? "Modo Semana Final" : "Faltam"}</p>
        <div className="flex items-end gap-2">
          <span className="font-display text-7xl font-extrabold leading-none tracking-tighter">
            {Math.max(daysLeft, 0)}
          </span>
          <span className="pb-2 text-lg font-semibold">
            {daysLeft === 1 ? "dia" : "dias"} para o ENEM{edition ? ` ${edition.year}` : ""}
          </span>
        </div>
        <p className="mt-2 text-xs font-semibold opacity-80">
          {edition
            ? `${formatDays(edition.days)}${edition.status === "estimada" ? " · data estimada, a confirmar no edital do Inep" : ""}`
            : `Data definida por você: ${fmtDay(cfg.examDate, { day: "numeric", month: "long", year: "numeric" })}`}
        </p>
        <p className="mt-3 text-sm opacity-90">
          {daysLeft <= 0 ? "É hoje (ou já foi). Confie no que você estudou." : msg}
        </p>
        {daysLeft > 0 && (
          <p className="mt-1 text-xs font-semibold opacity-75">
            Fase do plano: {PHASE_LABEL[phaseOf(today, cfg.examDate)]}
          </p>
        )}
        {cfg.goals && (
          <div className="mt-2">
            <p className="text-xs font-semibold opacity-75">Suas metas</p>
            <ul className="mt-1 flex flex-wrap gap-1.5" aria-label="Metas por área">
              {AREA_ORDER.map((a) => (
                <li
                  key={a}
                  className="rounded-full bg-primary-foreground/15 px-2 py-0.5 text-[11px] font-semibold"
                >
                  {AREAS[a].short} {cfg.goals![a]}
                </li>
              ))}
            </ul>
          </div>
        )}
        {daysLeft > 0 && (
          <p className="mt-1 text-xs opacity-75">
            {planReason(
              cfg,
              courseWeights(cfg),
              cfg.course && COURSE_BY_ID[cfg.course] && courseLabel(COURSE_BY_ID[cfg.course]!),
            )}
          </p>
        )}
      </section>

      <section className="mt-4 grid grid-cols-[1fr_auto] gap-3">
        <div className="card-soft p-4">
          <div className="flex justify-between text-sm font-semibold">
            <span>Progresso de hoje</span>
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
          <Flame className={`h-5 w-5 ${streak ? "text-area-ling" : "text-muted-foreground"}`} />
          <span className="text-lg font-extrabold leading-tight">{streak}</span>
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
        <p className="card-soft mt-5 p-5 text-center text-sm text-muted-foreground">
          {skipped
            ? "Tudo bem. O conteúdo de hoje foi para os próximos dias."
            : "Nenhum bloco para hoje."}
        </p>
      )}

      {shifts.map((s) => (
        <section key={s} className="mt-6">
          <h2 className="mb-2.5 flex items-center gap-2 text-base font-bold">
            <ShiftIcon shift={s} />
            {SHIFT_LABEL[s]}
            <span className="text-xs font-semibold text-muted-foreground">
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
          className="mt-6 w-full rounded-2xl border border-dashed py-3.5 text-sm font-semibold text-muted-foreground hover:bg-muted"
        >
          Não consegui estudar hoje
        </button>
      )}

      {(final || daysLeft <= 0) && <ExamChecklist checked={state.checklist} edition={edition} />}

      <footer className="mt-10 border-t pt-4 text-center text-xs text-muted-foreground">
        <p>{DISCLAIMER}</p>
        <p className="mt-2 flex flex-wrap justify-center gap-x-4 gap-y-1 font-semibold">
          <Link to="/termos" className="text-primary">
            Termos de Uso
          </Link>
          <Link to="/privacidade" className="text-primary">
            Privacidade
          </Link>
          <Link to="/creditos" className="text-primary">
            Créditos e fontes
          </Link>
        </p>
      </footer>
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
        <h2 className="text-base font-bold">Checklist do dia da prova</h2>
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
  if (shift === "manha") return <Sunrise className="h-4 w-4 text-area-hum" />;
  if (shift === "tarde") return <Sun className="h-4 w-4 text-area-nat" />;
  return <Sunset className="h-4 w-4 text-area-mat" />;
}

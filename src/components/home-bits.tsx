import { Link } from "@tanstack/react-router";
import { Flame, LogIn, Moon, Settings2, Sun, Zap } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { useAccount } from "@/lib/account-store";
import { COURSE_BY_ID, courseLabel } from "@/lib/course-weights";
import { AREA_ORDER, AREAS, MOTIVATION } from "@/lib/data";
import { formatDays, resolveExam } from "@/lib/editions";
import { acceptedCurrentTerms, CONTACT_EMAIL, DISCLAIMER } from "@/lib/legal";
import { leagueOf } from "@/lib/league";
import {
  diffDays,
  fmtDay,
  isFinalWeek,
  PHASE_LABEL,
  phaseOf,
  planReason,
  type Config,
} from "@/lib/planner";
import { acceptTerms, courseWeights, setTheme, streakOf, type State } from "@/lib/store";

/**
 * Pieces shared by the home (/) and the day plan (/hoje): the top bar, the countdown, the terms
 * notice, the progress strip and the footer. Moved out of the old home page without changes in
 * behaviour, so both screens show the same thing.
 */

/** Date on the left; theme, account and settings on the right. */
export function TopBar({ today }: { today: string }) {
  const dark =
    typeof document !== "undefined" && document.documentElement.classList.contains("dark");
  return (
    <div className="flex items-center justify-between gap-2">
      <p className="min-w-0 text-sm font-semibold text-muted-foreground first-letter:uppercase">
        {fmtDay(today, { weekday: "long", day: "numeric", month: "long" })}
      </p>
      <div className="flex shrink-0 items-center gap-1">
        <button
          aria-label={dark ? "Usar tema claro" : "Usar tema escuro"}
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
  );
}

/**
 * Account entry in the header, easy to find: "Entrar" when signed out, the avatar with the nickname
 * when signed in, "Completar cadastro" after a first Google login. Without accounts on the site,
 * the avatar keeps leading to the device profile.
 */
export function AccountButton() {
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

/** Non-blocking notice while the current terms were not accepted on this device. */
export function TermsNotice({ state }: { state: State }) {
  if (acceptedCurrentTerms(state.termsAccepted)) return null;
  return (
    <section
      aria-label="Termos e privacidade"
      className="rounded-3xl border-2 border-primary/30 bg-primary/5 p-4 text-sm"
    >
      <p className="font-display text-base font-extrabold">
        Termos de Uso e Política de Privacidade
      </p>
      <p className="mt-1 text-xs text-muted-foreground">
        Explicamos em linguagem simples o que o app guarda (tudo fica só neste aparelho) e que ele é
        um apoio aos estudos, sem garantia de nota. Leia os{" "}
        <Link to="/termos" className="font-semibold text-primary">
          Termos
        </Link>{" "}
        e a{" "}
        <Link to="/privacidade" className="font-semibold text-primary">
          Privacidade
        </Link>
        .
      </p>
      <button onClick={acceptTerms} className="btn-3d btn-3d-primary mt-3 px-4 py-1.5 text-xs">
        Li e aceito
      </button>
    </section>
  );
}

/**
 * The countdown: the heart of the site. "full" on /hoje (with goals and the reason of the plan),
 * "compact" on the home, where it is the header of the map.
 */
export function CountdownCard({
  cfg,
  today,
  variant,
}: {
  cfg: Config;
  today: string;
  variant: "full" | "compact";
}) {
  const edition = resolveExam(cfg, today).edition;
  const daysLeft = diffDays(today, cfg.examDate);
  const final = daysLeft > 0 && isFinalWeek(today, cfg.examDate);
  const msg = MOTIVATION[new Date().getDate() % MOTIVATION.length];
  const dateLine = edition
    ? `${formatDays(edition.days)}${edition.status === "estimada" ? " · data estimada, a confirmar no edital do Inep" : ""}`
    : `Data definida por você: ${fmtDay(cfg.examDate, { day: "numeric", month: "long", year: "numeric" })}`;
  const until = `${daysLeft === 1 ? "dia" : "dias"} para o ENEM${edition ? ` ${edition.year}` : ""}`;

  if (variant === "compact")
    return (
      <section
        aria-label="Contagem regressiva"
        className="rounded-3xl bg-primary px-5 py-4 text-primary-foreground shadow-[0_5px_0_var(--primary-press)]"
      >
        <p className="font-display text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl">
          {daysLeft <= 0
            ? "É hoje (ou já foi)"
            : `${final ? "Semana final: " : "Faltam "}${Math.max(daysLeft, 0)} ${until}`}
        </p>
        <p className="mt-1 text-xs font-semibold opacity-90">
          {dateLine}
          {daysLeft > 0 && ` · fase ${PHASE_LABEL[phaseOf(today, cfg.examDate)]}`}
        </p>
        <p className="mt-1 text-sm opacity-90">
          {daysLeft <= 0 ? "Confie no que você estudou." : msg}
        </p>
      </section>
    );

  return (
    <section className="overflow-hidden rounded-3xl bg-primary p-6 text-primary-foreground">
      <p className="text-sm font-semibold opacity-90">{final ? "Modo Semana Final" : "Faltam"}</p>
      <div className="flex items-end gap-2">
        <span className="font-display text-7xl font-extrabold leading-none tracking-tighter">
          {Math.max(daysLeft, 0)}
        </span>
        <span className="pb-2 text-lg font-semibold">{until}</span>
      </div>
      <p className="mt-2 text-xs font-semibold opacity-90">{dateLine}</p>
      <p className="mt-3 text-sm opacity-90">
        {daysLeft <= 0 ? "É hoje (ou já foi). Confie no que você estudou." : msg}
      </p>
      {daysLeft > 0 && (
        <p className="mt-1 text-xs font-semibold opacity-90">
          Fase do plano: {PHASE_LABEL[phaseOf(today, cfg.examDate)]}
        </p>
      )}
      {cfg.goals && (
        <div className="mt-2">
          <p className="text-xs font-semibold opacity-90">Suas metas</p>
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
        <p className="mt-1 text-xs opacity-90">
          {planReason(
            cfg,
            courseWeights(cfg),
            cfg.course && COURSE_BY_ID[cfg.course] && courseLabel(COURSE_BY_ID[cfg.course]!),
          )}
        </p>
      )}
    </section>
  );
}

/** Days in a row, XP and league with the bar to the next one. */
export function ProgressStrip({ state, today }: { state: State; today: string }) {
  const streak = streakOf(state.studied);
  const league = leagueOf(state, today);
  return (
    <div
      className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-bold"
      aria-label="Seu progresso"
    >
      <span className="inline-flex items-center gap-1.5">
        <Flame
          className={`h-4 w-4 ${streak ? "text-area-ling-ink" : "text-muted-foreground"}`}
          aria-hidden
        />
        {streak} {streak === 1 ? "dia seguido" : "dias seguidos"}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Zap className="h-4 w-4 text-area-hum-ink" aria-hidden />
        {league.xp.toLocaleString("pt-BR")} XP
      </span>
      <span className="flex min-w-[10rem] flex-1 items-center gap-2 whitespace-nowrap">
        Liga {league.name}
        {league.next && (
          <>
            <span
              className="h-1.5 min-w-12 flex-1 overflow-hidden rounded-full bg-muted"
              role="img"
              aria-label={`Faltam ${league.next.missing.toLocaleString("pt-BR")} XP para a liga ${league.next.name}`}
            >
              <span
                className="block h-full rounded-full bg-area-hum"
                style={{ width: `${Math.round(league.progress * 100)}%` }}
              />
            </span>
            <span className="text-xs font-semibold text-muted-foreground">{league.next.name}</span>
          </>
        )}
      </span>
    </div>
  );
}

/** "Não garante nota", terms, privacy and credits. */
export function SiteFooter() {
  return (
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
        <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary">
          Contato
        </a>
      </p>
    </footer>
  );
}

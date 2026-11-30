import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Check,
  FlaskConical,
  Landmark,
  ListChecks,
  PenLine,
  PlayCircle,
  RotateCcw,
  Target,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { TOPIC_BY_ID, type Area } from "@/lib/data";
import { fmtDay, type MasteryLevel } from "@/lib/planner";
import {
  topicLabel,
  type AreaProgress,
  type GroupProgress,
  type NextStep,
  type Recommendation,
  type TopicProgress,
} from "@/lib/progress-map";
import { MASTERY_LABEL, MASTERY_LEVELS } from "@/lib/topic-mastery";

/** Pieces of the study map on the home page (phase 17, option B). */

const AREA_ICON: Record<Area, LucideIcon> = {
  mat: Calculator,
  nat: FlaskConical,
  ling: BookOpen,
  hum: Landmark,
  red: PenLine,
};
const TILE: Record<Area, string> = {
  mat: "var(--tile-mat)",
  nat: "var(--tile-nat)",
  ling: "var(--tile-ling)",
  hum: "var(--tile-hum)",
  red: "var(--tile-red)",
};
/** One color per mastery level, always shown with the level's name (never color alone). */
const LEVEL_COLOR: Record<MasteryLevel, string> = {
  nao_iniciado: "var(--border-strong)",
  basico: "var(--area-hum)",
  desenvolvendo: "var(--area-mat)",
  avancado: "var(--primary)",
  dominado: "var(--success)",
};

/** Five-step ring: four arcs, filled up to the current level. */
export function LevelRing({ level, size = 44 }: { level: MasteryLevel; size?: number }) {
  const step = MASTERY_LEVELS.indexOf(level);
  const r = size / 2 - 3;
  const c = 2 * Math.PI * r;
  const seg = c / 4;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden
      className="shrink-0"
    >
      {[0, 1, 2, 3].map((i) => (
        <circle
          key={i}
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={i < step ? LEVEL_COLOR[level] : "var(--muted)"}
          strokeWidth={4}
          strokeLinecap="round"
          strokeDasharray={`${seg - 5} ${c - seg + 5}`}
          strokeDashoffset={-i * seg + c / 4}
        />
      ))}
      {level === "dominado" && (
        <path
          d={`M${size * 0.36} ${size * 0.5} l${size * 0.1} ${size * 0.1} l${size * 0.18} -${size * 0.2}`}
          fill="none"
          stroke="var(--success)"
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}

/** Topics of a group by level: a stacked bar plus the counts in words for screen readers. */
export function LevelBar({ g, onColor = false }: { g: GroupProgress; onColor?: boolean }) {
  const track = onColor ? "bg-white/25" : "bg-muted";
  if (g.noData)
    return (
      <div className={`h-2.5 rounded-full ${track}`} role="img" aria-label="Ainda sem dados" />
    );
  const parts = MASTERY_LEVELS.filter((l) => g.counts[l] > 0);
  return (
    <div
      className={`flex h-2.5 gap-0.5 overflow-hidden rounded-full ${onColor ? "box-content border-2 border-white bg-white" : ""}`}
      role="img"
      aria-label={parts.map((l) => `${g.counts[l]} ${MASTERY_LABEL[l]}`).join(", ")}
    >
      {parts.map((l) => (
        <span
          key={l}
          style={{
            flex: g.counts[l],
            background: l === "nao_iniciado" && onColor ? "rgb(255 255 255 / 0.3)" : LEVEL_COLOR[l],
          }}
        />
      ))}
    </div>
  );
}

export function LevelLegend() {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground" aria-hidden>
      {MASTERY_LEVELS.map((l) => (
        <li key={l} className="inline-flex items-center gap-1">
          <span className="h-2 w-2 rounded-sm" style={{ background: LEVEL_COLOR[l] }} />
          {MASTERY_LABEL[l]}
        </li>
      ))}
    </ul>
  );
}

function PctRing({ pct, size = 68 }: { pct: number | null; size?: number }) {
  const r = size / 2 - 5;
  const c = 2 * Math.PI * r;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden
      className="shrink-0"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="rgb(255 255 255 / 0.3)"
        strokeWidth={6}
      />
      {pct !== null && (
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="white"
          strokeWidth={6}
          strokeLinecap="round"
          strokeDasharray={`${(c * pct) / 100} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      )}
      <text
        x="50%"
        y="50%"
        textAnchor="middle"
        dominantBaseline="central"
        fill="white"
        fontWeight={800}
        fontSize={pct === null ? 11 : 15}
        fontFamily="var(--font-display)"
      >
        {pct === null ? "—" : `${pct}%`}
      </text>
    </svg>
  );
}

const progressText = (g: GroupProgress) =>
  g.noData ? "Ainda sem dados" : `${g.good} de ${g.total} em Avançado ou Dominado`;

/** The map: area pills, the area card, subject pills and the topic grid. Nothing is locked. */
export function StudyMap({
  areas,
  area,
  onArea,
  marked,
  onTopic,
  lessonsSeen,
}: {
  areas: AreaProgress[];
  area: Area;
  onArea: (a: Area) => void;
  marked: string | null;
  onTopic: (id: string) => void;
  /** "X de Y aulas vistas" for a list of topics (kept apart from mastery). */
  lessonsSeen: (topicIds: string[]) => { seen: number; total: number };
}) {
  const a = areas.find((x) => x.area === area)!;
  const [subject, setSubject] = useState<string | null>(null);
  // Without a choice, open the subject of the "Próximo" topic, so the marker is in view.
  const sub =
    a.subjects.find((s) => s.name === subject) ??
    a.subjects.find((s) => s.topics.some((t) => t.topic.id === marked)) ??
    a.subjects[0]!;
  const Icon = AREA_ICON[area];
  const essay = area === "red";

  return (
    <section aria-labelledby="mapa" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 id="mapa" className="font-display text-xl font-extrabold">
          Seu mapa
        </h2>
        <span className="text-xs font-semibold text-muted-foreground">
          Do que mais cai para o que menos cai
        </span>
      </div>
      <ul
        className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1.5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
        aria-label="Áreas"
      >
        {areas.map((x) => {
          const I = AREA_ICON[x.area];
          return (
            <li key={x.area} className="shrink-0">
              <button
                type="button"
                aria-pressed={x.area === area}
                onClick={() => {
                  onArea(x.area);
                  setSubject(null);
                }}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 px-3.5 py-1.5 text-sm font-bold shadow-[0_3px_0_var(--border-strong)] ${x.area === area ? "border-foreground bg-foreground text-background" : "border-[var(--border-strong)] bg-card"}`}
              >
                <I className="h-4 w-4" aria-hidden />
                {x.name}
              </button>
            </li>
          );
        })}
      </ul>

      <div
        className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-3xl p-4 text-white"
        style={{
          background: TILE[area],
          boxShadow: `0 6px 0 color-mix(in oklab, black 25%, ${TILE[area]})`,
        }}
      >
        <PctRing pct={a.pct} />
        <div className="min-w-0 space-y-1.5">
          <p className="flex items-center gap-2 font-display text-2xl font-extrabold leading-tight">
            <Icon className="h-6 w-6 shrink-0" aria-hidden /> {a.name}
          </p>
          <p className="text-sm font-semibold opacity-95">
            {essay
              ? `Sem dados até existir correção de redação · ${a.essayBlocksDone ?? 0} ${a.essayBlocksDone === 1 ? "bloco de redação feito" : "blocos de redação feitos"}`
              : `${progressText(a)} · ${a.total} tópicos`}
          </p>
          {!essay && <LevelBar g={a} onColor />}
          {(() => {
            const w = lessonsSeen(a.topics.map((t) => t.topic.id));
            return w.total > 0 ? (
              <p className="text-xs font-semibold opacity-90">
                Aulas: {w.seen} de {w.total} vistas (não muda o nível)
              </p>
            ) : null;
          })()}
        </div>
      </div>
      {!essay && <LevelLegend />}

      {a.subjects.length > 1 && (
        <ul
          className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1.5 md:mx-0 md:flex-wrap md:overflow-visible md:px-0"
          aria-label="Matérias"
        >
          {a.subjects.map((s) => (
            <li key={s.name} className="shrink-0">
              <button
                type="button"
                aria-pressed={s.name === sub.name}
                onClick={() => setSubject(s.name)}
                className={`whitespace-nowrap rounded-full border px-3 py-1.5 text-xs font-bold ${s.name === sub.name ? "border-primary bg-accent text-accent-foreground" : "bg-card text-muted-foreground"}`}
              >
                {s.name}
                <span className="ml-1.5 font-semibold opacity-75">
                  {s.noData ? "sem dados" : `${s.good}/${s.total}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <ol
        className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-3"
        aria-label={`Tópicos de ${sub.name}, do que mais cai para o que menos cai`}
      >
        {sub.topics.map((t) => {
          const isMarked = marked === t.topic.id;
          const level = MASTERY_LABEL[t.mastery.level];
          return (
            <li key={t.topic.id}>
              <button
                type="button"
                onClick={() => onTopic(t.topic.id)}
                aria-label={topicLabel(t, essay ? "sem dados" : level, isMarked)}
                className={`flex h-full w-full flex-col gap-1.5 rounded-2xl border-2 bg-card p-3 text-left shadow-[0_3px_0_var(--border-strong)] transition-colors hover:bg-muted ${isMarked ? "border-primary" : "border-transparent"}`}
              >
                <span className="flex items-start justify-between gap-1">
                  <LevelRing level={t.mastery.level} size={38} />
                  <span className="flex flex-col items-end gap-1">
                    {isMarked && (
                      <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-extrabold text-primary-foreground">
                        Próximo
                      </span>
                    )}
                    {t.due && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-accent px-2 py-0.5 text-[10px] font-extrabold text-accent-foreground">
                        <RotateCcw className="h-3 w-3" aria-hidden /> Revisão
                      </span>
                    )}
                  </span>
                </span>
                <span className="text-sm font-bold leading-snug">{t.topic.name}</span>
                <span className="text-[11px] text-muted-foreground">
                  {essay ? "Sem dados" : level}
                  {t.topic.priority === "alta" ? " · Alta incidência" : ""}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Bottom sheet with the topic's level, what is missing, and where to go. */
export function TopicSheet({
  t,
  onClose,
  lessonsSeen,
}: {
  t: TopicProgress | null;
  onClose: () => void;
  lessonsSeen: (topicIds: string[]) => { seen: number; total: number };
}) {
  const essay = t?.topic.area === "red";
  return (
    <Sheet open={!!t} onOpenChange={(o) => !o && onClose()}>
      <SheetContent
        side="bottom"
        className="mx-auto max-h-[85vh] max-w-xl overflow-y-auto rounded-t-3xl pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        {t && (
          <div className="space-y-3">
            <p className="text-xs font-semibold text-muted-foreground">
              {t.topic.subject}
              {t.topic.priority === "alta" ? " · alta incidência" : ""}
            </p>
            <SheetTitle className="font-display text-2xl font-extrabold">{t.topic.name}</SheetTitle>
            <SheetDescription className="sr-only">
              Nível e próximos passos do tópico
            </SheetDescription>
            <div className="flex items-center gap-3 rounded-2xl bg-muted p-3">
              <LevelRing level={t.mastery.level} size={48} />
              <div className="min-w-0 text-sm">
                <p className="font-bold">
                  {essay ? "Sem dados (redação)" : `Nível ${MASTERY_LABEL[t.mastery.level]}`}
                </p>
                <p className="text-muted-foreground">
                  {essay
                    ? "O nível em Redação vai existir quando houver correção de redação. Enquanto isso, conte com os blocos de redação do plano."
                    : t.mastery.next || "Você está no nível mais alto deste tópico."}
                </p>
              </div>
            </div>
            {(() => {
              const w = lessonsSeen([t.topic.id]);
              return w.total > 0 ? (
                <p className="text-xs text-muted-foreground">
                  Aulas deste tópico: {w.seen} de {w.total} vistas. Assistir não muda o nível.
                </p>
              ) : null;
            })()}
            <div className="grid grid-cols-2 gap-2">
              {t.due && (
                <Link
                  to="/conteudos/$topicId"
                  params={{ topicId: t.topic.id }}
                  hash="questoes"
                  className="btn-3d btn-3d-primary col-span-2"
                  onClick={onClose}
                >
                  <RotateCcw className="h-4 w-4" aria-hidden /> Revisar (3 questões)
                </Link>
              )}
              <Link
                to="/conteudos/$topicId"
                params={{ topicId: t.topic.id }}
                className={`btn-3d col-span-2 ${t.due ? "btn-3d-secondary" : "btn-3d-primary"}`}
                onClick={onClose}
              >
                <BookOpen className="h-4 w-4" aria-hidden /> Estudar o tópico
              </Link>
              <Link
                to="/conteudos/$topicId"
                params={{ topicId: t.topic.id }}
                hash="questoes"
                className="btn-3d btn-3d-secondary text-sm"
                onClick={onClose}
              >
                <ListChecks className="h-4 w-4" aria-hidden /> Questões
              </Link>
              <Link
                to="/aulas"
                search={{ topic: t.topic.id }}
                className="btn-3d btn-3d-secondary text-sm"
                onClick={onClose}
              >
                <PlayCircle className="h-4 w-4" aria-hidden /> Aulas
              </Link>
            </div>
            <p className="text-xs text-muted-foreground">
              Nada fica trancado: a ordem do mapa é só uma sugestão, pelo que mais cai no ENEM.
            </p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

/** "Continue de onde parou": the one main action. */
export function ContinueCard({ step }: { step: NextStep }) {
  if (!step) return null;
  const topic = step.kind === "block" ? TOPIC_BY_ID[step.block.topicId] : TOPIC_BY_ID[step.topicId];
  const Icon = topic ? AREA_ICON[topic.area] : Target;
  const title =
    step.kind === "review"
      ? `Revisar ${topic?.name ?? "um tópico"}`
      : step.kind === "block"
        ? `${step.block.activity}${topic ? `: ${topic.name}` : ""}`
        : `Começar ${topic?.name ?? "um tópico"}`;
  const detail =
    step.kind === "review"
      ? "Revisão pendente · 3 questões, uns 5 minutos"
      : step.kind === "block"
        ? `Próximo bloco de hoje · ${step.block.minutes} min · ${step.done} de ${step.total} feitos`
        : "O tópico que mais cai entre os que você ainda não domina";
  return (
    <section className="card-soft space-y-3 p-4" aria-labelledby="continuar">
      <h2 id="continuar" className="font-display text-lg font-extrabold">
        Continue de onde parou
      </h2>
      <div className="flex items-center gap-3">
        <span
          className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white"
          style={{ background: topic ? TILE[topic.area] : "var(--tile-pri)" }}
        >
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <span className="min-w-0">
          <span className="block font-bold leading-snug">{title}</span>
          <span className="block text-xs text-muted-foreground">{detail}</span>
        </span>
      </div>
      {step.kind === "block" ? (
        <Link to="/hoje" className="btn-3d btn-3d-primary w-full">
          Ir para o plano de hoje <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      ) : (
        <Link
          to="/conteudos/$topicId"
          params={{ topicId: step.topicId }}
          {...(step.kind === "review" ? { hash: "questoes" } : {})}
          className="btn-3d btn-3d-primary w-full"
        >
          {step.kind === "review" ? "Revisar agora" : "Começar"}{" "}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
    </section>
  );
}

/** "Recomendado para você", with the Ativo and Anterior tabs. */
export function Recommended({
  active,
  previous,
  today,
}: {
  active: Recommendation[];
  previous: Recommendation[];
  today: string;
}) {
  const [tab, setTab] = useState<"ativo" | "anterior">("ativo");
  const list = tab === "ativo" ? active : previous;
  return (
    <section className="card-soft space-y-3 p-4" aria-labelledby="recomendado">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="recomendado" className="font-display text-lg font-extrabold">
          Recomendado para você
        </h2>
        <div
          className="flex gap-1 rounded-xl bg-muted p-1"
          role="tablist"
          aria-label="Recomendações"
        >
          {(["ativo", "anterior"] as const).map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              onClick={() => setTab(t)}
              className={`rounded-lg px-3 py-1 text-xs font-bold ${tab === t ? "bg-card text-foreground shadow-sm" : "text-muted-foreground"}`}
            >
              {t === "ativo" ? "Ativo" : "Anterior"}
            </button>
          ))}
        </div>
      </div>
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground" role="tabpanel">
          {tab === "ativo"
            ? "Nada pendente agora. Responda questões e as revisões aparecem aqui."
            : "Os tópicos que você praticou nas últimas duas semanas aparecem aqui."}
        </p>
      ) : (
        <ul className="space-y-2" role="tabpanel">
          {list.map((r) => {
            const t = TOPIC_BY_ID[r.topicId];
            if (!t) return null;
            const Icon = r.kind === "review" ? RotateCcw : r.kind === "pending" ? Target : Check;
            return (
              <li
                key={`${r.kind}-${r.topicId}`}
                className="flex items-center gap-3 rounded-2xl bg-background p-2.5"
              >
                <span
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-xl"
                  style={{
                    background: `color-mix(in oklab, ${TILE[t.area]} 16%, transparent)`,
                    color: TILE[t.area],
                  }}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold leading-snug">{t.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {r.kind === "review"
                      ? "Revisão pendente · 3 questões"
                      : r.kind === "pending"
                        ? `${r.misses} ${r.misses === 1 ? "erro recente" : "erros recentes"} · veja a dica e a aula`
                        : `Praticado em ${fmtDay(r.lastDay, { day: "numeric", month: "short" })}${r.lastDay === today ? " (hoje)" : ""}`}
                  </span>
                </span>
                {r.kind !== "done" && (
                  <Link
                    to="/conteudos/$topicId"
                    params={{ topicId: t.id }}
                    {...(r.kind === "review" ? { hash: "questoes" } : {})}
                    className="btn-3d btn-3d-secondary px-3 py-1.5 text-xs"
                  >
                    {r.kind === "review" ? "Revisar" : "Abrir"}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** For a student with no answers yet: pick an area to start (nothing else is hidden). */
export function StartPicker({
  areas,
  onStart,
}: {
  areas: AreaProgress[];
  onStart: (a: Area) => void;
}) {
  const [pick, setPick] = useState<Area | null>(null);
  return (
    <section className="card-soft space-y-3 p-4" aria-labelledby="comecar">
      <div>
        <h2 id="comecar" className="font-display text-xl font-extrabold">
          Por onde você quer começar?
        </h2>
        <p className="text-sm text-muted-foreground">
          Escolha uma área. Você pode estudar qualquer outra quando quiser.
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
        {areas.map((a) => {
          const Icon = AREA_ICON[a.area];
          const alta = a.topics.filter((t) => t.topic.priority === "alta").length;
          return (
            <li key={a.area}>
              <button
                type="button"
                aria-pressed={pick === a.area}
                onClick={() => setPick(a.area)}
                className={`flex h-full w-full flex-col items-start gap-2 rounded-2xl border-2 p-3 text-left shadow-[0_4px_0_var(--border-strong)] ${pick === a.area ? "border-primary bg-accent" : "border-[var(--border-strong)] bg-card"}`}
              >
                <span
                  className="grid h-9 w-9 place-items-center rounded-xl text-white"
                  style={{ background: TILE[a.area] }}
                >
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <span className="text-sm font-extrabold leading-tight">{a.name}</span>
                <span className="text-[11px] text-muted-foreground">
                  {a.total} tópicos · {alta} de alta incidência
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <button
        type="button"
        disabled={!pick}
        onClick={() => pick && onStart(pick)}
        className="btn-3d btn-3d-primary w-full disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pick ? "Continuar" : "Escolha uma área para continuar"}
      </button>
    </section>
  );
}

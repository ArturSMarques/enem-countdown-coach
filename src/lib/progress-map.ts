import { AREA_ORDER, AREAS, SUBJECTS, TOPICS, type Area, type Topic } from "./data";
import { incidenceTotal } from "./incidence";
import { pendingTopics } from "./performance";
import { addDays, type Block, type MasteryLevel } from "./planner";
import { QUESTIONS } from "./questions";
import { reviewsDue } from "./review";
import { MASTERY_LEVELS, topicMastery, type Attempt, type TopicMastery } from "./topic-mastery";

/**
 * The study map of the home page (phase 17): progress by area, subject and topic, the next step
 * and the recommendations. Pure: it only reads answers and the plan, and reuses the mastery,
 * review and incidence rules (it never decides a level by itself).
 *
 * Honest numbers: an area or subject without answers shows "ainda sem dados", never 0%. Essay
 * (Redação) has no multiple-choice measure of writing, so it shows the essay blocks done instead.
 */
export type LevelCounts = Record<MasteryLevel, number>;

export type TopicProgress = {
  topic: Topic;
  /** Questions about the topic in the 2024–2026 exams (the map's order). */
  incidence: number;
  mastery: TopicMastery;
  /** A spaced review of this topic is due today. */
  due: boolean;
};

export type GroupProgress = {
  total: number;
  counts: LevelCounts;
  /** Topics in Avançado or Dominado. */
  good: number;
  /** Topics with any level above Não iniciado. */
  started: number;
  /** No topic started: show "ainda sem dados" instead of a percentage. */
  noData: boolean;
  /** Share of topics in Avançado or Dominado (0–100), or null without data. */
  pct: number | null;
  topics: TopicProgress[];
};

export type SubjectProgress = GroupProgress & { name: string; area: Area };
export type AreaProgress = GroupProgress & {
  area: Area;
  name: string;
  subjects: SubjectProgress[];
  /** Redação only: essay blocks of the plan already done (its progress until essays are corrected). */
  essayBlocksDone?: number;
};

const LEVEL_INDEX = Object.fromEntries(MASTERY_LEVELS.map((l, i) => [l, i])) as Record<
  MasteryLevel,
  number
>;

/** Most asked first; ties by name, so the order never jumps around. */
const byIncidence = (a: TopicProgress, b: TopicProgress) =>
  b.incidence - a.incidence || a.topic.name.localeCompare(b.topic.name, "pt-BR");

function group(topics: TopicProgress[], essay = false): GroupProgress {
  const counts = Object.fromEntries(MASTERY_LEVELS.map((l) => [l, 0])) as LevelCounts;
  for (const t of topics) counts[t.mastery.level]++;
  const total = topics.length;
  const started = total - counts.nao_iniciado;
  const good = counts.avancado + counts.dominado;
  const noData = essay || started === 0;
  return {
    total,
    counts,
    good,
    started,
    noData,
    pct: noData || total === 0 ? null : Math.round((good / total) * 100),
    topics,
  };
}

export function topicProgress(attempts: Attempt[], today: string): Record<string, TopicProgress> {
  const due = new Set(reviewsDue(attempts, today).map((r) => r.topicId));
  return Object.fromEntries(
    TOPICS.map((t) => [
      t.id,
      {
        topic: t,
        incidence: incidenceTotal(t.id),
        mastery: topicMastery(t.id, attempts, today),
        due: due.has(t.id),
      },
    ]),
  );
}

/** The whole map: areas in AREA_ORDER, their subjects, and topics by incidence. */
export function progressMap(
  attempts: Attempt[],
  plan: Record<string, Block[]>,
  today: string,
): { areas: AreaProgress[]; byTopic: Record<string, TopicProgress> } {
  const byTopic = topicProgress(attempts, today);
  const essayBlocksDone = Object.entries(plan)
    .filter(([day]) => day <= today)
    .flatMap(([, blocks]) => blocks)
    .filter(
      (b) => b.done && (b.activity === "Redação" || byTopic[b.topicId]?.topic.area === "red"),
    ).length;

  const areas = AREA_ORDER.map((area): AreaProgress => {
    const topics = TOPICS.filter((t) => t.area === area)
      .map((t) => byTopic[t.id]!)
      .sort(byIncidence);
    // Subjects in the order of SUBJECTS; any subject not listed there (Redação) comes after.
    const names = [
      ...SUBJECTS.filter((s) => s.area === area).map((s) => s.name),
      ...topics.map((t) => t.topic.subject),
    ].filter((n, i, all) => all.indexOf(n) === i && topics.some((t) => t.topic.subject === n));
    const essay = area === "red";
    const subjects = names.map((name) => ({
      name,
      area,
      ...group(
        topics.filter((t) => t.topic.subject === name),
        essay,
      ),
    }));
    return {
      area,
      name: AREAS[area].name,
      subjects,
      ...group(topics, essay),
      ...(essay ? { essayBlocksDone } : {}),
    };
  });
  return { areas, byTopic };
}

/**
 * Topic to suggest when there is no review due: the most asked topic still below Avançado,
 * preferring one already started (to keep going) over a new one at the same incidence.
 * Essay topics are left out (no multiple-choice level). Optionally inside one area.
 */
export function recommendedTopic(
  byTopic: Record<string, TopicProgress>,
  area?: Area,
): TopicProgress | null {
  const candidates = Object.values(byTopic).filter(
    (t) =>
      t.topic.area !== "red" &&
      (!area || t.topic.area === area) &&
      LEVEL_INDEX[t.mastery.level] < LEVEL_INDEX.avancado,
  );
  candidates.sort(
    (a, b) =>
      b.incidence - a.incidence ||
      Number(b.mastery.level !== "nao_iniciado") - Number(a.mastery.level !== "nao_iniciado") ||
      a.topic.name.localeCompare(b.topic.name, "pt-BR"),
  );
  return candidates[0] ?? null;
}

export type NextStep =
  | { kind: "review"; topicId: string }
  | { kind: "block"; block: Block; done: number; total: number }
  | { kind: "topic"; topicId: string }
  | null;

/**
 * "Continue de onde parou": the review due today, then the next block of today's plan, then the
 * recommended topic.
 */
export function nextStep(
  attempts: Attempt[],
  plan: Record<string, Block[]>,
  today: string,
  byTopic: Record<string, TopicProgress> = topicProgress(attempts, today),
): NextStep {
  const review = reviewsDue(attempts, today)[0];
  if (review) return { kind: "review", topicId: review.topicId };
  const blocks = plan[today] ?? [];
  const block = blocks.find((b) => !b.done);
  if (block)
    return {
      kind: "block",
      block,
      done: blocks.filter((b) => b.done).length,
      total: blocks.length,
    };
  const topic = recommendedTopic(byTopic);
  return topic ? { kind: "topic", topicId: topic.topic.id } : null;
}

/** The topic the map marks as "Próximo". */
export function markedTopic(step: NextStep, byTopic: Record<string, TopicProgress>) {
  if (step?.kind === "review" || step?.kind === "topic") return step.topicId;
  if (step?.kind === "block" && byTopic[step.block.topicId]) return step.block.topicId;
  return recommendedTopic(byTopic)?.topic.id ?? null;
}

export type Recommendation =
  | { kind: "review"; topicId: string }
  | { kind: "pending"; topicId: string; misses: number }
  | { kind: "done"; topicId: string; lastDay: string };

export const RECOMMEND_MAX = 5;
/** Days back that count for "Anterior" (topics practised recently and up to date). */
export const RECENT_DAYS = 14;

/**
 * "Recomendado para você": Ativo = reviews due and recent misses (from Desempenho), without
 * repeating a topic; Anterior = topics practised in the last two weeks that are up to date.
 */
export function recommendations(
  attempts: Attempt[],
  today: string,
): { active: Recommendation[]; previous: Recommendation[] } {
  const due = reviewsDue(attempts, today);
  const dueIds = new Set(due.map((r) => r.topicId));
  const active: Recommendation[] = [
    ...due.map((r) => ({ kind: "review" as const, topicId: r.topicId })),
    ...pendingTopics(attempts, today)
      .filter((p) => !dueIds.has(p.topicId))
      .map((p) => ({ kind: "pending" as const, topicId: p.topicId, misses: p.misses })),
  ].slice(0, RECOMMEND_MAX);

  const since = addDays(today, -(RECENT_DAYS - 1));
  const last = new Map<string, string>();
  for (const a of attempts) {
    if (a.day < since || a.day > today) continue;
    const topicId = TOPIC_OF[a.questionId];
    if (!topicId || dueIds.has(topicId)) continue;
    if ((last.get(topicId) ?? "") < a.day) last.set(topicId, a.day);
  }
  const previous = [...last.entries()]
    .sort((a, b) => (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : a[0].localeCompare(b[0])))
    .slice(0, RECOMMEND_MAX)
    .map(([topicId, lastDay]) => ({ kind: "done" as const, topicId, lastDay }));
  return { active, previous };
}

const TOPIC_OF: Record<string, string> = Object.fromEntries(
  QUESTIONS.map((q) => [q.id, q.topicId]),
);

/** Spoken description of a topic step, e.g. "Porcentagem, alta incidência, nível Avançado, revisão pendente". */
export function topicLabel(t: TopicProgress, levelLabel: string, marked: boolean) {
  return [
    t.topic.name,
    t.topic.priority === "alta" ? "alta incidência" : null,
    `nível ${levelLabel}`,
    t.due ? "revisão pendente" : null,
    t.mastery.capped && t.mastery.level === "avancado"
      ? "faltam questões novas para Dominado"
      : null,
    marked ? "próximo" : null,
  ]
    .filter(Boolean)
    .join(", ");
}

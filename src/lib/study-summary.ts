import type { Area } from "./data";
import { lastActiveDay, leagueOf } from "./league";
import { areaScores, pendingTopics } from "./performance";
import { addDays, type Block, type MasteryLevel } from "./planner";
import type { Attempt } from "./topic-mastery";

/**
 * Study summary that the teacher of a class sees (phase 13). It is computed on the student's device
 * with the same functions as the Desempenho screen and saved in the account (table resumos). The
 * teacher never receives the answers one by one, the plan, the links, the goals or the e-mail.
 */
export const SUMMARY_VERSION = 1;

export type StudySummary = {
  v: typeof SUMMARY_VERSION;
  /** Day the summary was computed (the student's device). */
  dia: string;
  ultimaAtividade: string | null;
  /** Days in a row with study, ending today or yesterday. */
  sequencia: number;
  /** Days with study in the last 30 days. */
  dias30: number;
  /** Minutes of study blocks done in the last 7 days. */
  minutos7: number;
  /** All answers in the app, and how many right. */
  questoes: number;
  acertos: number;
  /** Answers in the last 30 days and hit rate (0–100), or null without answers. */
  questoes30: number;
  acerto30: number | null;
  liga: string;
  /** Pentagon: weighted hit rate per area (null = too few answers or no essay correction). */
  areas: { area: Area; valor: number | null; respostas: number }[];
  /** "Pendências a melhorar": topics with recent misses. */
  pendencias: { topico: string; nome: string; erros: number; nivel: MasteryLevel }[];
};

export type SummarySource = {
  attempts: Attempt[];
  plan: Record<string, Block[]>;
  studied: string[];
};

export function studySummary(s: SummarySource, today: string): StudySummary {
  const since30 = addDays(today, -29);
  const since7 = addDays(today, -6);
  const studied = new Set(s.studied);
  for (const [day, list] of Object.entries(s.plan)) if (list.some((b) => b.done)) studied.add(day);
  for (const a of s.attempts) studied.add(a.day);

  let day = studied.has(today) ? today : addDays(today, -1);
  let sequencia = 0;
  while (studied.has(day)) {
    sequencia++;
    day = addDays(day, -1);
  }

  let minutos7 = 0;
  for (const [d, list] of Object.entries(s.plan))
    if (d >= since7 && d <= today)
      minutos7 += list.filter((b) => b.done).reduce((m, b) => m + (b.minutes || 0), 0);

  const recent = s.attempts.filter((a) => a.day >= since30 && a.day <= today);
  const recentHits = recent.filter((a) => a.correct).length;

  return {
    v: SUMMARY_VERSION,
    dia: today,
    ultimaAtividade: lastActiveDay(s),
    sequencia,
    dias30: [...studied].filter((d) => d >= since30 && d <= today).length,
    minutos7,
    questoes: s.attempts.length,
    acertos: s.attempts.filter((a) => a.correct).length,
    questoes30: recent.length,
    acerto30: recent.length ? Math.round((recentHits / recent.length) * 100) : null,
    liga: leagueOf(s, today).name,
    areas: areaScores(s.attempts, today).map((a) => ({
      area: a.area,
      valor: a.value,
      respostas: a.answers,
    })),
    pendencias: pendingTopics(s.attempts, today).map((p) => ({
      topico: p.topicId,
      nome: p.topicName,
      erros: p.misses,
      nivel: p.level,
    })),
  };
}

/** Reads a summary sent by the server; anything unexpected becomes null ("sem dados"). */
export function parseSummary(x: unknown): StudySummary | null {
  if (!x || typeof x !== "object") return null;
  const s = x as Partial<StudySummary>;
  if (s.v !== SUMMARY_VERSION || typeof s.dia !== "string" || !Array.isArray(s.areas)) return null;
  return {
    v: SUMMARY_VERSION,
    dia: s.dia,
    ultimaAtividade: typeof s.ultimaAtividade === "string" ? s.ultimaAtividade : null,
    sequencia: Number(s.sequencia) || 0,
    dias30: Number(s.dias30) || 0,
    minutos7: Number(s.minutos7) || 0,
    questoes: Number(s.questoes) || 0,
    acertos: Number(s.acertos) || 0,
    questoes30: Number(s.questoes30) || 0,
    acerto30: typeof s.acerto30 === "number" ? s.acerto30 : null,
    liga: typeof s.liga === "string" ? s.liga : "",
    areas: s.areas.filter(
      (a): a is StudySummary["areas"][number] =>
        Boolean(a) &&
        typeof a.area === "string" &&
        (a.valor === null || typeof a.valor === "number"),
    ),
    pendencias: Array.isArray(s.pendencias)
      ? s.pendencias.filter(
          (p): p is StudySummary["pendencias"][number] =>
            Boolean(p) && typeof p.nome === "string" && typeof p.erros === "number",
        )
      : [],
  };
}

/** Strongest and weakest areas with a value (for the teacher's table). */
export function strongWeak(s: StudySummary): { forte: Area | null; fraca: Area | null } {
  const valued = s.areas.filter((a) => a.valor !== null) as { area: Area; valor: number }[];
  if (!valued.length) return { forte: null, fraca: null };
  const sorted = [...valued].sort((a, b) => b.valor - a.valor);
  return {
    forte: sorted[0]!.area,
    fraca: sorted.length > 1 ? sorted[sorted.length - 1]!.area : null,
  };
}

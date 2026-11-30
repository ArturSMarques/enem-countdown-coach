import type { Area } from "./data";
import type { MasteryLevel } from "./planner";

/**
 * Study summary that the teacher of a class sees (phase 13): its format, read and checked here
 * without the heavy modules (contents, question bank) that computing it needs (study-summary.ts).
 * It is computed on the student's device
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

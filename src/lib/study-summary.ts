import { SUMMARY_VERSION, type StudySummary } from "./summary-format";
import { lastActiveDay, leagueOf } from "./league";
import { areaScores, pendingTopics } from "./performance";
import { addDays, type Block } from "./planner";
import type { Attempt } from "./topic-mastery";

export { parseSummary, strongWeak, SUMMARY_VERSION } from "./summary-format";
export type { StudySummary } from "./summary-format";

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

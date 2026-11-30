import { describe, expect, it } from "vitest";
import { AREA_ORDER, TOPICS } from "@/lib/data";
import { addDays, type Block } from "@/lib/planner";
import {
  markedTopic,
  nextStep,
  progressMap,
  recommendations,
  recommendedTopic,
  RECOMMEND_MAX,
  topicLabel,
} from "@/lib/progress-map";
import { QUESTIONS } from "@/lib/questions";
import { MASTERY_LEVELS, topicMastery, type Attempt } from "@/lib/topic-mastery";

const TODAY = "2026-11-29";
const qs = (topicId: string) => QUESTIONS.filter((q) => q.topicId === topicId && !q.source);
const answer = (topicId: string, day: string, right: boolean): Attempt[] =>
  qs(topicId).map((q) => ({
    questionId: q.id,
    choice: right ? q.answer : (q.answer + 1) % q.options.length,
    correct: right,
    day,
    ms: 20000,
  }));
const block = (
  id: string,
  topicId: string,
  done: boolean,
  activity: Block["activity"] = "Questões",
): Block => ({
  id,
  topicId,
  activity,
  minutes: 25,
  shift: "noite",
  done,
});

describe("mapa de estudo: aluno novo", () => {
  const map = progressMap([], {}, TODAY);

  it("tem as 5 áreas na ordem do app e os 72 tópicos", () => {
    expect(map.areas.map((a) => a.area)).toEqual(AREA_ORDER);
    expect(map.areas.reduce((n, a) => n + a.total, 0)).toBe(TOPICS.length);
  });

  it("sem respostas, mostra 'ainda sem dados' e nunca 0%", () => {
    for (const a of map.areas) {
      expect(a.noData).toBe(true);
      expect(a.pct).toBeNull();
      expect(a.counts.nao_iniciado).toBe(a.total);
      for (const s of a.subjects) expect(s.pct).toBeNull();
    }
  });

  it("as matérias somam a área, e os tópicos vêm do que mais cai para o que menos cai", () => {
    for (const a of map.areas) {
      expect(a.subjects.reduce((n, s) => n + s.total, 0)).toBe(a.total);
      for (const s of [a, ...a.subjects])
        for (let i = 1; i < s.topics.length; i++)
          expect(s.topics[i - 1]!.incidence).toBeGreaterThanOrEqual(s.topics[i]!.incidence);
    }
    const nat = map.areas.find((a) => a.area === "nat")!;
    expect(nat.subjects.map((s) => s.name)).toEqual(["Física", "Química", "Biologia"]);
  });

  it("o próximo passo é o tópico de maior incidência, fora de Redação", () => {
    const step = nextStep([], {}, TODAY);
    expect(step?.kind).toBe("topic");
    const id = step!.kind === "topic" ? step!.topicId : "";
    const best = Math.max(
      ...TOPICS.filter((t) => t.area !== "red").map((t) => map.byTopic[t.id]!.incidence),
    );
    expect(map.byTopic[id]!.incidence).toBe(best);
    expect(map.byTopic[id]!.topic.area).not.toBe("red");
  });
});

describe("mapa de estudo: com respostas", () => {
  const yesterday = addDays(TODAY, -1);
  const attempts = [
    // Porcentagem: tudo certo em vários dias → nível alto
    ...answer("mat-porc", addDays(TODAY, -9), true),
    ...answer("mat-porc", addDays(TODAY, -5), true),
    ...answer("mat-porc", addDays(TODAY, -2), true),
    // Probabilidade: errou ontem → revisão hoje
    ...answer("mat-prob", yesterday, false),
  ];
  const plan = {
    [TODAY]: [block("b1", "bio-eco", true), block("b2", "his-br", false)],
    [addDays(TODAY, -3)]: [
      block("r1", "red-estr", true, "Redação"),
      block("r2", "red-comp", false, "Redação"),
    ],
    [addDays(TODAY, 3)]: [block("r3", "red-int", true, "Redação")],
  };
  const map = progressMap(attempts, plan, TODAY);

  it("usa exatamente o nível de topicMastery (não duplica regras)", () => {
    for (const t of TOPICS)
      expect(map.byTopic[t.id]!.mastery).toEqual(topicMastery(t.id, attempts, TODAY));
    const mat = map.areas.find((a) => a.area === "mat")!;
    const counted = MASTERY_LEVELS.reduce((n, l) => n + mat.counts[l], 0);
    expect(counted).toBe(mat.total);
    expect(mat.noData).toBe(false);
    expect(mat.pct).toBe(Math.round((mat.good / mat.total) * 100));
  });

  it("Redação fica sem dados e conta os blocos de redação feitos até hoje", () => {
    const red = map.areas.find((a) => a.area === "red")!;
    expect(red.noData).toBe(true);
    expect(red.pct).toBeNull();
    expect(red.essayBlocksDone).toBe(1);
  });

  it("marca a revisão pendente no tópico", () => {
    expect(map.byTopic["mat-prob"]!.due).toBe(true);
    expect(map.byTopic["mat-porc"]!.due).toBe(false);
  });

  it("próximo passo: revisão > bloco de hoje > tópico recomendado", () => {
    expect(nextStep(attempts, plan, TODAY)).toEqual({ kind: "review", topicId: "mat-prob" });
    const noReview = attempts.filter((a) => !a.questionId.startsWith("mat-prob"));
    const step = nextStep(noReview, plan, TODAY);
    expect(step).toMatchObject({ kind: "block", done: 1, total: 2 });
    expect(step?.kind === "block" && step.block.id).toBe("b2");
    expect(nextStep(noReview, {}, TODAY)?.kind).toBe("topic");
    expect(markedTopic(step, map.byTopic)).toBe("his-br");
  });

  it("o tópico recomendado fica abaixo de Avançado e pode ser filtrado por área", () => {
    const r = recommendedTopic(map.byTopic, "nat")!;
    expect(r.topic.area).toBe("nat");
    expect(["nao_iniciado", "basico", "desenvolvendo"]).toContain(r.mastery.level);
    expect(recommendedTopic(map.byTopic, "red")).toBeNull();
  });

  it("recomendações: Ativo sem repetir tópico; Anterior só o que está em dia", () => {
    const { active, previous } = recommendations(attempts, TODAY);
    expect(active[0]).toEqual({ kind: "review", topicId: "mat-prob" });
    const ids = active.map((r) => r.topicId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(active.length).toBeLessThanOrEqual(RECOMMEND_MAX);
    expect(previous.map((r) => r.topicId)).toContain("mat-porc");
    expect(previous.map((r) => r.topicId)).not.toContain("mat-prob");
  });

  it("descreve o tópico por extenso para leitores de tela", () => {
    const label = topicLabel(map.byTopic["mat-prob"]!, "Básico", true);
    expect(label).toMatch(/^Probabilidade/);
    expect(label).toContain("nível Básico");
    expect(label).toContain("revisão pendente");
    expect(label).toContain("próximo");
  });
});

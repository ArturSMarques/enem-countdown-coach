import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { LessonList } from "@/components/LessonList";
import { exportJSON } from "@/lib/legal";
import { lessonKey, watchedStats, watchedText, type Lesson } from "@/lib/lessons";
import { mergeStates } from "@/lib/merge-state";
import { clearAllData, currentState, migrate, toggleLessonWatched } from "@/lib/store";

// Made-up lessons, only for these tests (never part of LESSONS).
const L = (videoId: string, topicId = "mat-porc"): Lesson => ({
  topicId,
  nivel: "base",
  videoId,
  titulo: `Aula ${videoId[0]}`,
  canal: "Canal",
  selecionadaPor: "Prof. Teste",
  selecionadaEm: "2030-01-01",
});
const a = L("AAAAAAAAAAA");
const b = L("BBBBBBBBBBB");
const sameVideoOtherTopic = L("AAAAAAAAAAA", "mat-prob");

describe("aulas vistas: contagem", () => {
  it("a chave separa o mesmo vídeo em tópicos diferentes", () => {
    expect(lessonKey(a)).toBe("mat-porc:AAAAAAAAAAA");
    expect(lessonKey(sameVideoOtherTopic)).not.toBe(lessonKey(a));
  });

  it("conta só as aulas que existem hoje (aula removida não quebra a conta)", () => {
    const watched = { [lessonKey(a)]: "2026-11-29", "mat-porc:ZZZZZZZZZZZ": "2026-11-01" };
    expect(watchedStats([a, b], watched)).toEqual({ seen: 1, total: 2 });
    expect(watchedStats([], watched)).toEqual({ seen: 0, total: 0 });
    expect(watchedText({ seen: 1, total: 2 })).toBe("1 de 2 aulas vistas");
    expect(watchedText({ seen: 0, total: 1 })).toBe("0 de 1 aula vista");
  });
});

describe("aulas vistas: conta e aparelhos", () => {
  const base = migrate({}, "2026-11-30");

  it("a junção une as marcações e guarda o dia mais antigo", () => {
    const local = { ...base, lessonsWatched: { "mat-porc:AAAAAAAAAAA": "2026-11-29" } };
    const remote = {
      ...base,
      lessonsWatched: {
        "mat-porc:AAAAAAAAAAA": "2026-11-20",
        "mat-prob:BBBBBBBBBBB": "2026-11-25",
      },
    };
    const m = mergeStates(local, remote);
    expect(m.lessonsWatched).toEqual({
      "mat-porc:AAAAAAAAAAA": "2026-11-20",
      "mat-prob:BBBBBBBBBBB": "2026-11-25",
    });
    expect(mergeStates(m, remote)).toEqual(m);
  });

  it("entra no 'Baixar meus dados' e não mexe no domínio nem no XP", () => {
    clearAllData();
    const before = currentState();
    toggleLessonWatched(lessonKey(a));
    const s = currentState();
    expect(Object.keys(s.lessonsWatched)).toEqual([lessonKey(a)]);
    expect(s.attempts).toEqual(before.attempts);
    expect(s.studied).toEqual(before.studied);
    expect(JSON.parse(exportJSON(s)).lessonsWatched).toEqual(s.lessonsWatched);
    toggleLessonWatched(lessonKey(a));
    expect(currentState().lessonsWatched).toEqual({});
    clearAllData();
  });
});

describe("aulas vistas: na tela", () => {
  it("marca e desmarca a aula, atualiza a contagem e explica que não muda o nível", () => {
    clearAllData();
    render(<LessonList lessons={[a, b]} />);
    expect(screen.getByText("0 de 2 aulas vistas")).toBeInTheDocument();
    expect(screen.getByText(/não muda o seu nível/)).toBeInTheDocument();
    const btn = screen.getByRole("button", { name: /Marcar como vista.*Aula A/ });
    expect(btn).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(btn);
    expect(screen.getByText("1 de 2 aulas vistas")).toBeInTheDocument();
    const seen = screen.getByRole("button", { name: /^Vista.*Aula A/ });
    expect(seen).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(seen);
    expect(screen.getByText("0 de 2 aulas vistas")).toBeInTheDocument();
    clearAllData();
  });
});

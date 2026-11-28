import { useSyncExternalStore } from "react";
import { TOPIC_BY_ID } from "./data";
import { isVideoId, LESSON_LEVELS, LESSONS, type Lesson, type LessonLevel } from "./lessons";
import { accountsEnabled, supabase } from "./supabase";

/**
 * Lessons shown to students: the ones built into the app (LESSONS) plus the ones approved in the
 * curation panel (Supabase, function aulas_aprovadas, readable without an account). The approved
 * list is kept on the device so it also shows offline. It is a copy of public data, not the
 * student's saved state, so it lives in its own key.
 */
export const LESSONS_CACHE_KEY = "reta-aulas-aprovadas-v1";

/** Turns the server rows into lessons, dropping anything malformed. */
export function parseApprovedLessons(data: unknown): Lesson[] {
  if (!Array.isArray(data)) return [];
  return data.flatMap((r): Lesson[] => {
    if (!r || typeof r !== "object") return [];
    const x = r as Record<string, unknown>;
    const nivel = x["nivel"] as LessonLevel;
    const videoId = x["video_id"];
    const topicId = x["topico"];
    const titulo = x["titulo"];
    const canal = x["canal"];
    const por = x["selecionada_por"];
    if (
      typeof topicId !== "string" ||
      !TOPIC_BY_ID[topicId] ||
      !LESSON_LEVELS.includes(nivel) ||
      typeof videoId !== "string" ||
      !isVideoId(videoId) ||
      typeof titulo !== "string" ||
      typeof canal !== "string" ||
      typeof por !== "string" ||
      !por.trim()
    )
      return [];
    const lesson: Lesson = {
      topicId,
      nivel,
      videoId,
      titulo,
      canal,
      selecionadaPor: por,
      selecionadaEm: typeof x["selecionada_em"] === "string" ? x["selecionada_em"] : "",
    };
    if (typeof x["duracao"] === "string" && x["duracao"]) lesson.duracao = x["duracao"];
    if (x["recomendada"] === true) lesson.recomendada = true;
    if (typeof x["ordem"] === "number") lesson.ordem = x["ordem"];
    return [lesson];
  });
}

/** Built-in lessons plus approved ones; an approved copy of the same video wins. */
export function mergeLessons(builtIn: Lesson[], approved: Lesson[]): Lesson[] {
  const key = (l: Lesson) => `${l.topicId}|${l.videoId}`;
  const fromServer = new Set(approved.map(key));
  return [...builtIn.filter((l) => !fromServer.has(key(l))), ...approved];
}

let approved: Lesson[] = [];
let all: Lesson[] = LESSONS;
let started = false;
const listeners = new Set<() => void>();

function apply(list: Lesson[]) {
  approved = list;
  all = mergeLessons(LESSONS, approved);
  listeners.forEach((l) => l());
}

function readCache(): Lesson[] {
  try {
    const raw = localStorage.getItem(LESSONS_CACHE_KEY);
    return raw ? parseApprovedLessons(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

/** Fetches the approved lessons again (also after a curator changes something). */
export async function refreshLessons(): Promise<void> {
  const sb = supabase();
  if (!sb) return;
  const { data, error } = await sb.rpc("aulas_aprovadas");
  if (error) return;
  try {
    localStorage.setItem(LESSONS_CACHE_KEY, JSON.stringify(data));
  } catch {
    /* storage full or blocked: keep it in memory */
  }
  apply(parseApprovedLessons(data));
}

function start() {
  if (started || typeof window === "undefined") return;
  started = true;
  const cached = readCache();
  if (cached.length) apply(cached);
  if (accountsEnabled) void refreshLessons();
}

export function useLessons(): Lesson[] {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      start();
      return () => listeners.delete(l);
    },
    () => all,
    () => LESSONS,
  );
}

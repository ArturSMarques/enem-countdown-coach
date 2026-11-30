import { Check, Eye } from "lucide-react";
import { ExternalResourceLink } from "@/components/ExternalResourceLink";
import {
  curatedBy,
  LESSON_LEVEL_LABEL,
  LESSON_LEVELS,
  lessonKey,
  lessonURL,
  watchedStats,
  watchedText,
  WATCHED_NOTE,
  type Lesson,
} from "@/lib/lessons";
import { toggleLessonWatched, useAppState } from "@/lib/store";

/** One selected lesson: title and channel as credit, who selected it, and the plain link. */
export function LessonItem({ lesson }: { lesson: Lesson }) {
  return (
    <div className="min-w-0">
      <ExternalResourceLink href={lessonURL(lesson)}>{lesson.titulo}</ExternalResourceLink>
      <p className="text-xs text-muted-foreground">
        {lesson.canal}
        {lesson.duracao ? ` · ${lesson.duracao}` : ""} · {curatedBy(lesson)}
        {lesson.recomendada && (
          <span className="ml-1.5 rounded-full bg-primary/15 px-1.5 py-0.5 text-[10px] font-bold text-primary">
            Recomendada
          </span>
        )}
      </p>
      <WatchedButton lesson={lesson} />
    </div>
  );
}

/** "Marcar como vista" / "Vista": saved on this device (and in the account), separate from mastery. */
export function WatchedButton({ lesson }: { lesson: Lesson }) {
  const { state, ready } = useAppState();
  const key = lessonKey(lesson);
  const seen = ready && Boolean(state.lessonsWatched[key]);
  return (
    <button
      type="button"
      aria-pressed={seen}
      onClick={() => toggleLessonWatched(key)}
      className={`mt-1.5 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold transition-colors ${seen ? "border-success/50 bg-success/15 text-success" : "bg-card text-muted-foreground hover:text-foreground"}`}
    >
      {seen ? (
        <Check className="h-3.5 w-3.5" aria-hidden />
      ) : (
        <Eye className="h-3.5 w-3.5" aria-hidden />
      )}
      {seen ? "Vista" : "Marcar como vista"}
      <span className="sr-only">: {lesson.titulo}</span>
    </button>
  );
}

/** A topic's selected lessons, grouped by level. Renders nothing when there are none. */
export function LessonList({ lessons }: { lessons: Lesson[] }) {
  const { state } = useAppState();
  if (!lessons.length) return null;
  return (
    <section aria-label="Aulas selecionadas pelo professor" className="space-y-2.5">
      <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-xs font-bold uppercase tracking-wide text-muted-foreground">
        Aulas selecionadas pelo professor
        <span className="normal-case tracking-normal">
          {watchedText(watchedStats(lessons, state.lessonsWatched))}
        </span>
      </p>
      {LESSON_LEVELS.filter((n) => lessons.some((l) => l.nivel === n)).map((n) => (
        <div key={n}>
          <p className="text-xs font-semibold">{LESSON_LEVEL_LABEL[n]}</p>
          <ul className="mt-1 space-y-2">
            {lessons
              .filter((l) => l.nivel === n)
              .map((l) => (
                <li key={l.videoId}>
                  <LessonItem lesson={l} />
                </li>
              ))}
          </ul>
        </div>
      ))}
      <p className="text-xs text-muted-foreground">{WATCHED_NOTE}</p>
    </section>
  );
}

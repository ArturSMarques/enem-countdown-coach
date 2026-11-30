import { createFileRoute } from "@tanstack/react-router";
import { LessonList } from "@/components/LessonList";
import { lessonsOf, watchedStats, watchedText } from "@/lib/lessons";
import { useLessons } from "@/lib/lessons-store";
import { ChevronDown, Plus, Trash2 } from "lucide-react";
import { AREA_ICON } from "@/lib/area-style";
import { useState } from "react";
import { ExternalLinkHelp, ExternalResourceLink as A } from "@/components/ExternalResourceLink";
import { AreaTag, Loading, PageHeader, PillTabs } from "@/components/ui-bits";
import {
  AREA_ORDER,
  AREAS,
  CHANNELS_BY_SUBJECT,
  TOPICS,
  TOPIC_BY_ID,
  brasilEscola,
  todaMateria,
  ytChannel,
  ytSearch,
  type Area,
} from "@/lib/data";
import { addLink, removeLink, useAppState } from "@/lib/store";
import { normalizeResourceURL } from "@/lib/youtube";
import { pageTitle } from "@/lib/brand";

export const Route = createFileRoute("/aulas")({
  validateSearch: (s: Record<string, unknown>): { topic?: string | undefined } => ({
    topic: typeof s["topic"] === "string" ? s["topic"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: pageTitle("Aulas e criadores") },
      {
        name: "description",
        content: "Canais gratuitos recomendados para cada tópico do ENEM, e seus próprios links.",
      },
      { property: "og:title", content: "Aulas gratuitas para o ENEM" },
      {
        property: "og:description",
        content: "Ferretto, Equaciona, Me Salva!, Descomplica, Biologia Total, Boaro e mais.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Lessons,
});

function Lessons() {
  const { topic } = Route.useSearch();
  const { state, ready } = useAppState();
  const lessons = useLessons();
  const [area, setArea] = useState<Area>(topic ? (TOPIC_BY_ID[topic]?.area ?? "mat") : "mat");
  const [open, setOpen] = useState<string | null>(topic ?? null);
  const [form, setForm] = useState({ title: "", url: "" });
  const [formError, setFormError] = useState("");
  if (!ready) return <Loading />;
  const list = TOPICS.filter((t) => t.area === area);
  const mine = state.links.filter((l) => l.area === area);

  return (
    <div>
      <PageHeader
        title="Aulas e criadores"
        subtitle="Links de busca e canais — não quebram com o tempo."
      />
      <div className="px-5">
        <PillTabs
          label="Áreas"
          value={area}
          onChange={setArea}
          items={AREA_ORDER.map((a) => ({ id: a, label: AREAS[a].name, icon: AREA_ICON[a] }))}
        />
      </div>

      {(() => {
        const inArea = lessons.filter((l) => TOPIC_BY_ID[l.topicId]?.area === area);
        return inArea.length > 0 ? (
          <p className="mt-2 px-5 text-xs font-semibold text-muted-foreground">
            {AREAS[area].name}: {watchedText(watchedStats(inArea, state.lessonsWatched))}
          </p>
        ) : null;
      })()}

      <div className="mt-3 px-5">
        <ExternalLinkHelp />
      </div>

      <div className="mt-4 space-y-2 px-5">
        {list.map((t) => (
          <div key={t.id} className="card-soft p-3.5">
            <button
              onClick={() => setOpen(open === t.id ? null : t.id)}
              aria-expanded={open === t.id}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <span className="min-w-0">
                <span className="block font-semibold">{t.name}</span>
                {open !== t.id && lessonsOf(t.id, lessons).length > 0 && (
                  <span className="block text-xs text-muted-foreground">
                    {watchedText(watchedStats(lessonsOf(t.id, lessons), state.lessonsWatched))}
                  </span>
                )}
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <AreaTag area={t.area} label={t.subject} />
                <ChevronDown
                  className={`h-4 w-4 text-muted-foreground transition-transform ${open === t.id ? "rotate-180" : ""}`}
                  aria-hidden
                />
              </span>
            </button>
            {open === t.id && lessonsOf(t.id, lessons).length > 0 && (
              <div className="animate-in fade-in mt-3 border-b pb-3 text-sm">
                <LessonList lessons={lessonsOf(t.id, lessons)} />
              </div>
            )}
            {open === t.id && (
              <ul className="animate-in fade-in mt-3 space-y-2.5 text-sm">
                {(CHANNELS_BY_SUBJECT[t.subject] ?? []).map((c) => (
                  <li
                    key={c.name}
                    className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1"
                  >
                    <span>
                      <span className="font-semibold">{c.name}</span>
                      <span className="block text-xs text-muted-foreground">{c.desc}</span>
                    </span>
                    <span className="flex min-w-0 max-w-full flex-wrap gap-3 text-xs">
                      <A href={ytSearch(`${c.name} ${t.name} ENEM`)}>Buscar aula</A>
                      <A href={ytChannel(c.name)}>Canal</A>
                    </span>
                  </li>
                ))}
                <li className="flex flex-wrap gap-3 border-t pt-2.5 text-xs">
                  <span className="text-muted-foreground">Resumos:</span>
                  <A href={todaMateria(t.name)} copyable={false}>
                    Toda Matéria
                  </A>
                  <A href={brasilEscola(t.name)} copyable={false}>
                    Brasil Escola
                  </A>
                </li>
              </ul>
            )}
          </div>
        ))}
      </div>

      <section className="mx-5 mt-6 card-soft p-4">
        <h2 className="font-display text-lg font-extrabold">Meus links · {AREAS[area].name}</h2>
        <ul className="mt-2 space-y-1.5">
          {mine.map((l) => (
            <li key={l.id} className="flex items-center justify-between gap-2 text-sm">
              <A href={l.url}>{l.title}</A>
              <button
                aria-label="Remover"
                onClick={() => removeLink(l.id)}
                className="p-1 text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
          {mine.length === 0 && (
            <li className="text-xs text-muted-foreground">
              Adicione canais ou playlists que você gosta.
            </li>
          )}
        </ul>
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            const url = normalizeResourceURL(form.url);
            if (!form.title.trim() || !url) {
              setFormError("Preencha o nome e um link válido para adicionar.");
              return;
            }
            addLink({ title: form.title.trim(), url, area });
            setFormError("");
            setForm({ title: "", url: "" });
          }}
        >
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Nome (ex.: Canal do Fulano)"
            className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
          />
          <input
            value={form.url}
            onChange={(e) => setForm({ ...form, url: e.target.value })}
            placeholder="https://…"
            className="w-full rounded-xl border bg-background px-3 py-2 text-sm"
          />
          {formError && (
            <p role="alert" className="text-xs text-destructive">
              {formError}
            </p>
          )}
          <button className="btn-3d btn-3d-primary w-full py-2.5 text-sm">
            <Plus className="h-4 w-4" aria-hidden /> Adicionar link
          </button>
        </form>
      </section>
    </div>
  );
}

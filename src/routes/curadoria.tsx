import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, Star } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ExternalResourceLink } from "@/components/ExternalResourceLink";
import {
  btnClass,
  Feedback,
  fieldClass,
  primaryBtnClass,
  PublicNameForm,
  smallFieldClass,
  RoleGate,
} from "@/components/school-bits";
import { Loading, PageHeader, PillTabs } from "@/components/ui-bits";
import { AREA_ICON } from "@/lib/area-style";
import { useAccount } from "@/lib/account-store";
import { AREAS, TOPIC_BY_ID, TOPICS, type Area } from "@/lib/data";
import { LESSON_LEVEL_LABEL, LESSON_LEVELS, lessonURL, type LessonLevel } from "@/lib/lessons";
import { fmtDay } from "@/lib/planner";
import {
  curationAdd,
  curationDecide,
  curationLevel,
  curationList,
  curationMove,
  curationRecommend,
  type CurationRow,
} from "@/lib/school";
import { fetchVideoInfo, type VideoInfo } from "@/lib/youtube";
import { pageTitle } from "@/lib/brand";

export const Route = createFileRoute("/curadoria")({
  head: () => ({
    meta: [
      { title: pageTitle("Curadoria de aulas") },
      { name: "description", content: "Aprovar, recusar e ordenar as aulas de cada tópico." },
    ],
  }),
  component: CurationPage,
});

type Msg = { text: string; ok: boolean } | null;
const AREA_IDS = Object.keys(AREAS).filter((a) => TOPICS.some((t) => t.area === a)) as Area[];

const VIDEO_PROBLEM: Record<Exclude<VideoInfo, { ok: true }>["motivo"], string> = {
  link: "Não reconheci um vídeo do YouTube nesse link. Cole o endereço do vídeo (youtube.com/watch?v=… ou youtu.be/…).",
  restrito:
    "O dono desse vídeo não permite conferir os dados dele de fora do YouTube. Escolha outra aula.",
  indisponivel: "Esse vídeo não existe ou não é público.",
  rede: "Não foi possível falar com o YouTube agora. Confira a internet e tente de novo.",
};

function CurationPage() {
  return (
    <div>
      <PageHeader title="Curadoria de aulas" subtitle="Só as aulas aprovadas aparecem aos alunos" />
      <div className="space-y-4 px-5 pb-10">
        <RoleGate role="curador">
          <PublicNameForm purpose='É ele que aparece no selo "Selecionada por …" das aulas que você aprovar.' />
          <Board />
        </RoleGate>
      </div>
    </div>
  );
}

function Board() {
  const [area, setArea] = useState<Area>("mat");
  const [topic, setTopic] = useState<string>(TOPICS.find((t) => t.area === "mat")!.id);
  const [rows, setRows] = useState<CurationRow[] | null>(null);
  const [msg, setMsg] = useState<Msg>(null);

  const load = async () => {
    const r = await curationList(null);
    if (r.error) setMsg({ text: r.error, ok: false });
    setRows(r.rows);
  };
  useEffect(() => {
    void load();
  }, []);

  const count = useMemo(() => {
    const m = new Map<string, { aprovadas: number; candidatas: number }>();
    for (const r of rows ?? []) {
      const c = m.get(r.topico) ?? { aprovadas: 0, candidatas: 0 };
      if (r.status === "aprovada") c.aprovadas++;
      if (r.status === "candidata") c.candidatas++;
      m.set(r.topico, c);
    }
    return m;
  }, [rows]);

  const act = async (fn: () => Promise<string | null>, ok: string) => {
    const error = await fn();
    setMsg(error ? { text: error, ok: false } : { text: ok, ok: true });
    await load();
  };

  const topics = TOPICS.filter((t) => t.area === area);
  const mine = (rows ?? []).filter((r) => r.topico === topic);
  const approved = mine.filter((r) => r.status === "aprovada");
  const candidates = mine.filter((r) => r.status === "candidata");
  const refused = mine.filter((r) => r.status === "recusada");

  return (
    <div className="grid gap-4 lg:grid-cols-[22rem_minmax(0,1fr)] lg:items-start">
      <div className="min-w-0 space-y-4 lg:sticky lg:top-24">
        <section className="card-soft space-y-3 p-4 text-sm" aria-label="Escolher tópico">
          <PillTabs
            label="Área"
            value={area}
            onChange={(a) => {
              setArea(a);
              setTopic(TOPICS.find((t) => t.area === a)!.id);
            }}
            items={AREA_IDS.map((a) => ({ id: a, label: AREAS[a].short, icon: AREA_ICON[a] }))}
          />
          <label className="block text-xs font-semibold">
            Tópico
            <select className={fieldClass} value={topic} onChange={(e) => setTopic(e.target.value)}>
              {topics.map((t) => {
                const c = count.get(t.id);
                return (
                  <option key={t.id} value={t.id}>
                    {t.name} — {c?.aprovadas ?? 0} aprovada(s)
                    {c?.candidatas ? `, ${c.candidatas} candidata(s)` : ""}
                  </option>
                );
              })}
            </select>
          </label>
          <Feedback msg={msg} />
        </section>

        <AddLesson topic={topic} onAdded={load} />
      </div>

      <div className="min-w-0 space-y-4">
        {rows === null ? (
          <Loading />
        ) : (
          <>
            <LessonGroup
              title="Aprovadas (aparecem aos alunos, nesta ordem)"
              empty="Nenhuma aula aprovada neste tópico."
            >
              {approved.map((r, i) => (
                <Row key={r.id} r={r} act={act}>
                  <button
                    type="button"
                    className={btnClass}
                    aria-label="Subir"
                    disabled={i === 0}
                    onClick={() => void act(() => curationMove(r.id, -1), "Ordem alterada.")}
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className={btnClass}
                    aria-label="Descer"
                    disabled={i === approved.length - 1}
                    onClick={() => void act(() => curationMove(r.id, 1), "Ordem alterada.")}
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className={btnClass}
                    aria-pressed={r.recomendada}
                    onClick={() =>
                      void act(
                        () => curationRecommend(r.id),
                        r.recomendada ? "Recomendação retirada." : "Marcada como recomendada.",
                      )
                    }
                  >
                    <Star className={`inline h-3.5 w-3.5 ${r.recomendada ? "fill-current" : ""}`} />{" "}
                    {r.recomendada ? "Recomendada" : "Recomendar"}
                  </button>
                  <button
                    type="button"
                    className={btnClass}
                    onClick={() =>
                      void act(() => curationDecide(r.id, "recusada"), "Aula recusada.")
                    }
                  >
                    Recusar
                  </button>
                </Row>
              ))}
            </LessonGroup>
            <LessonGroup
              title="Candidatas (esperando decisão)"
              empty="Nenhuma candidata neste tópico."
            >
              {candidates.map((r) => (
                <Row key={r.id} r={r} act={act}>
                  <button
                    type="button"
                    className={primaryBtnClass}
                    onClick={() =>
                      void act(() => curationDecide(r.id, "aprovada"), "Aula aprovada.")
                    }
                  >
                    Aprovar
                  </button>
                  <button
                    type="button"
                    className={btnClass}
                    onClick={() =>
                      void act(() => curationDecide(r.id, "recusada"), "Aula recusada.")
                    }
                  >
                    Recusar
                  </button>
                </Row>
              ))}
            </LessonGroup>
            {refused.length > 0 && (
              <details className="card-soft p-4 text-sm">
                <summary className="cursor-pointer font-display text-base font-extrabold">
                  Recusadas ({refused.length})
                </summary>
                <ul className="mt-2 space-y-3">
                  {refused.map((r) => (
                    <Row key={r.id} r={r} act={act}>
                      <button
                        type="button"
                        className={btnClass}
                        onClick={() =>
                          void act(
                            () => curationDecide(r.id, "candidata"),
                            "Voltou para candidata.",
                          )
                        }
                      >
                        Voltar para candidata
                      </button>
                    </Row>
                  ))}
                </ul>
              </details>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function LessonGroup({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: React.ReactNode[];
}) {
  return (
    <section className="card-soft p-4 text-sm">
      <h2 className="font-display text-lg font-extrabold">{title}</h2>
      {children.length ? (
        <ul className="mt-2 space-y-3">{children}</ul>
      ) : (
        <p className="mt-2 rounded-2xl border-2 border-dashed border-[var(--border-strong)] p-3 text-center text-xs text-muted-foreground">
          {empty}
        </p>
      )}
    </section>
  );
}

function Row({
  r,
  act,
  children,
}: {
  r: CurationRow;
  act: (fn: () => Promise<string | null>, ok: string) => Promise<void>;
  children: React.ReactNode;
}) {
  return (
    <li className="flex gap-3 border-t pt-3 first:border-t-0 first:pt-0">
      <img
        src={`https://i.ytimg.com/vi/${r.video_id}/mqdefault.jpg`}
        alt=""
        onError={(e) => (e.currentTarget.style.visibility = "hidden")}
        loading="lazy"
        className="h-16 w-28 shrink-0 rounded-xl bg-muted object-cover"
      />
      <div className="min-w-0 flex-1 space-y-1.5">
        <ExternalResourceLink href={lessonURL({ videoId: r.video_id })} copyable={false}>
          {r.titulo}
        </ExternalResourceLink>
        <p className="text-xs text-muted-foreground">
          {r.canal}
          {r.duracao ? ` · ${r.duracao}` : ""} ·{" "}
          {r.origem === "api" ? "busca na API" : "link colado"}
          {r.aprovada_por_nome && r.aprovada_em
            ? ` · aprovada por ${r.aprovada_por_nome} em ${fmtDay(r.aprovada_em.slice(0, 10), { day: "numeric", month: "short", year: "numeric" })}`
            : ""}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            className={smallFieldClass}
            aria-label="Nível da aula"
            value={r.nivel}
            onChange={(e) =>
              void act(() => curationLevel(r.id, e.target.value as LessonLevel), "Nível alterado.")
            }
          >
            {LESSON_LEVELS.map((n) => (
              <option key={n} value={n}>
                {LESSON_LEVEL_LABEL[n]}
              </option>
            ))}
          </select>
          {children}
        </div>
      </div>
    </li>
  );
}

function AddLesson({ topic, onAdded }: { topic: string; onAdded: () => Promise<void> }) {
  const account = useAccount();
  const [link, setLink] = useState("");
  const [nivel, setNivel] = useState<LessonLevel>("base");
  const [duracao, setDuracao] = useState("");
  const [info, setInfo] = useState<Extract<VideoInfo, { ok: true }> | null>(null);
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  const check = async () => {
    setBusy(true);
    setMsg(null);
    const r = await fetchVideoInfo(link);
    setBusy(false);
    if (r.ok) setInfo(r);
    else {
      setInfo(null);
      setMsg({ text: VIDEO_PROBLEM[r.motivo], ok: false });
    }
  };
  const add = async (aprovar: boolean) => {
    if (!info) return;
    setBusy(true);
    const error = await curationAdd({
      topico: topic,
      nivel,
      videoId: info.videoId,
      titulo: info.titulo,
      canal: info.canal,
      duracao,
      aprovar,
    });
    setBusy(false);
    if (error) return setMsg({ text: error, ok: false });
    setMsg({ text: aprovar ? "Aula aprovada." : "Aula guardada como candidata.", ok: true });
    setInfo(null);
    setLink("");
    setDuracao("");
    await onAdded();
  };

  return (
    <section className="card-soft p-4 text-sm" aria-labelledby="sugerir">
      <h2 id="sugerir" className="font-display text-lg font-extrabold">
        Sugerir uma aula em {TOPIC_BY_ID[topic]?.name}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Cole o link do vídeo. O título e o canal vêm do próprio YouTube.
      </p>
      <div className="mt-2 flex gap-2">
        <input
          className={`${fieldClass} mt-0`}
          placeholder="https://www.youtube.com/watch?v=…"
          value={link}
          onChange={(e) => {
            setLink(e.target.value);
            setInfo(null);
          }}
          aria-label="Link do vídeo"
        />
        <button
          type="button"
          className={primaryBtnClass}
          disabled={busy || !link.trim()}
          onClick={() => void check()}
        >
          Conferir
        </button>
      </div>
      {info && (
        <div className="mt-3 flex gap-3 rounded-2xl border-2 border-[var(--border-strong)] p-3">
          <img
            src={`https://i.ytimg.com/vi/${info.videoId}/mqdefault.jpg`}
            alt=""
            onError={(e) => (e.currentTarget.style.visibility = "hidden")}
            className="h-16 w-28 shrink-0 rounded-xl bg-muted object-cover"
          />
          <div className="min-w-0 flex-1 space-y-2">
            <ExternalResourceLink href={lessonURL(info)} copyable={false}>
              {info.titulo}
            </ExternalResourceLink>
            <p className="text-xs text-muted-foreground">{info.canal}</p>
            <div className="flex flex-wrap gap-2">
              <select
                className={smallFieldClass}
                aria-label="Nível da nova aula"
                value={nivel}
                onChange={(e) => setNivel(e.target.value as LessonLevel)}
              >
                {LESSON_LEVELS.map((n) => (
                  <option key={n} value={n}>
                    {LESSON_LEVEL_LABEL[n]}
                  </option>
                ))}
              </select>
              <input
                className={`${smallFieldClass} w-36`}
                placeholder="Duração (ex.: 18 min)"
                aria-label="Duração (opcional)"
                maxLength={20}
                value={duracao}
                onChange={(e) => setDuracao(e.target.value)}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className={primaryBtnClass}
                disabled={busy || !account.publicName}
                onClick={() => void add(true)}
              >
                Aprovar já
              </button>
              <button
                type="button"
                className={btnClass}
                disabled={busy}
                onClick={() => void add(false)}
              >
                Guardar como candidata
              </button>
            </div>
          </div>
        </div>
      )}
      <Feedback msg={msg} />
    </section>
  );
}

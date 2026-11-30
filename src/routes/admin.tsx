import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import {
  btnClass,
  Feedback,
  fieldClass,
  primaryBtnClass,
  RoleGate,
} from "@/components/school-bits";
import { EmptyState, Loading, PageHeader, PillTabs } from "@/components/ui-bits";
import { Inbox, MessageSquare, Search, ShieldCheck } from "lucide-react";
import { TOPIC_BY_ID } from "@/lib/data";
import { adminFeedback, FEEDBACK_LABEL, resolveFeedback, type FeedbackRow } from "@/lib/feedback";
import { QUESTION_BY_ID } from "@/lib/questions";
import { useAccount } from "@/lib/account-store";
import { adminSearch, adminSetRole, ROLE_LABEL, ROLES, type AdminRow } from "@/lib/school";
import { pageTitle } from "@/lib/brand";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: pageTitle("Administração") },
      { name: "description", content: "Papéis de professor e curador, e mensagens dos alunos." },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  const [tab, setTab] = useState<"papeis" | "feedback">("papeis");
  return (
    <div>
      <PageHeader title="Administração" subtitle="Papéis e mensagens dos alunos" />
      <div className="space-y-4 px-5 pb-10">
        <RoleGate role="admin">
          <PillTabs
            label="Seção da administração"
            value={tab}
            onChange={setTab}
            items={[
              { id: "papeis" as const, label: "Papéis", icon: ShieldCheck },
              { id: "feedback" as const, label: "Feedback", icon: MessageSquare },
            ]}
          />
          {tab === "papeis" ? <Roles /> : <FeedbackList />}
        </RoleGate>
      </div>
    </div>
  );
}

/** "Reportar erro" and "Dar sugestão" messages, for the team to review and mark as solved. */
function FeedbackList() {
  const [solved, setSolved] = useState(false);
  const [rows, setRows] = useState<FeedbackRow[] | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [notes, setNotes] = useState<Record<number, string>>({});

  const load = async (s: boolean) => {
    setRows(null);
    const r = await adminFeedback(s);
    if (r.error) setMsg({ text: r.error, ok: false });
    setRows(r.rows);
  };
  useEffect(() => {
    void load(solved);
  }, [solved]);

  const mark = async (row: FeedbackRow, resolved: boolean) => {
    const error = await resolveFeedback(row.id, resolved, notes[row.id] ?? row.nota ?? "");
    setMsg(
      error
        ? { text: error, ok: false }
        : { text: resolved ? "Marcado como resolvido." : "Reaberto.", ok: true },
    );
    await load(solved);
  };

  return (
    <section className="card-soft p-4 text-sm" aria-labelledby="feedback-titulo">
      <h2 id="feedback-titulo" className="font-display text-lg font-extrabold">
        Mensagens dos alunos
      </h2>
      <PillTabs
        className="mt-3"
        label="Situação das mensagens"
        value={solved ? "resolvidas" : "abertas"}
        onChange={(v) => setSolved(v === "resolvidas")}
        items={[
          { id: "abertas", label: "Abertas" },
          { id: "resolvidas", label: "Resolvidas" },
        ]}
      />
      <Feedback msg={msg} />
      {rows === null ? (
        <Loading />
      ) : rows.length === 0 ? (
        <div className="mt-3">
          <EmptyState
            icon={Inbox}
            title={solved ? "Nada resolvido ainda" : "Nenhuma mensagem aberta"}
          >
            {solved
              ? "As mensagens marcadas como resolvidas aparecem aqui."
              : "Quando um aluno reportar um erro ou der uma sugestão, a mensagem aparece aqui."}
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((row) => {
            const q = row.questao ? QUESTION_BY_ID[row.questao] : undefined;
            const topic = q ? TOPIC_BY_ID[q.topicId] : undefined;
            return (
              <li
                key={row.id}
                className="space-y-1.5 rounded-2xl border-2 border-[var(--border-strong)] p-3"
              >
                <p className="text-xs text-muted-foreground">
                  <span className="font-bold text-foreground">{FEEDBACK_LABEL[row.tipo]}</span> ·{" "}
                  {new Date(row.criado_em).toLocaleString("pt-BR", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}{" "}
                  · {row.apelido ?? "sem conta"}
                  {row.pagina ? ` · tela ${row.pagina}` : ""}
                </p>
                {row.questao && (
                  <p className="text-xs">
                    Questão <span className="font-mono">{row.questao}</span>
                    {topic && (
                      <>
                        {" · "}
                        <Link
                          to="/conteudos/$topicId"
                          params={{ topicId: topic.id }}
                          className="font-semibold text-primary"
                        >
                          {topic.name}
                        </Link>
                      </>
                    )}
                    {q && (
                      <span className="block text-muted-foreground">“{q.text.slice(0, 140)}”</span>
                    )}
                  </p>
                )}
                <p className="whitespace-pre-wrap rounded-xl bg-muted p-2.5">{row.texto}</p>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    className={`${fieldClass} mt-0 min-w-0 flex-1`}
                    placeholder="Nota da equipe (opcional)"
                    maxLength={500}
                    value={notes[row.id] ?? row.nota ?? ""}
                    onChange={(e) => setNotes({ ...notes, [row.id]: e.target.value })}
                    aria-label="Nota da equipe"
                  />
                  <button
                    type="button"
                    className={row.resolvido ? btnClass : primaryBtnClass}
                    onClick={() => void mark(row, !row.resolvido)}
                  >
                    {row.resolvido ? "Reabrir" : "Resolvido"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function Roles() {
  const me = useAccount().session?.user.id;
  const [term, setTerm] = useState("");
  const [rows, setRows] = useState<AdminRow[] | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const search = async (t: string) => {
    setRows(null);
    const r = await adminSearch(t);
    if (r.error) setMsg({ text: r.error, ok: false });
    setRows(r.rows);
  };
  useEffect(() => {
    void search("");
  }, []);

  const toggle = async (row: AdminRow, role: (typeof ROLES)[number]) => {
    const on = !row.papeis.includes(role);
    if (!on && !window.confirm(`Retirar o papel de ${ROLE_LABEL[role]} de ${row.apelido}?`)) return;
    const error = await adminSetRole(row.user_id, role, on);
    setMsg(
      error
        ? { text: error, ok: false }
        : {
            text: `${row.apelido}: ${on ? "recebeu" : "perdeu"} o papel de ${ROLE_LABEL[role]}.`,
            ok: true,
          },
    );
    await search(term);
  };

  return (
    <section className="card-soft p-4 text-sm" aria-labelledby="papeis">
      <h2 id="papeis" className="font-display text-lg font-extrabold">
        Papéis
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Procure a conta pelo apelido. Só contas de maiores de 18 anos podem receber papéis. Sem
        busca, a lista mostra quem já tem algum papel.
      </p>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void search(term);
        }}
      >
        <input
          className={`${fieldClass} mt-0`}
          placeholder="Apelido"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          aria-label="Procurar pelo apelido"
        />
        <button type="submit" className={primaryBtnClass}>
          Procurar
        </button>
      </form>
      <Feedback msg={msg} />
      {rows === null ? (
        <Loading />
      ) : rows.length === 0 ? (
        <div className="mt-3">
          <EmptyState icon={Search} title="Nenhuma conta encontrada">
            Confira o apelido e procure de novo.
          </EmptyState>
        </div>
      ) : (
        <ul className="mt-3 space-y-2">
          {rows.map((r) => (
            <li key={r.user_id} className="rounded-2xl border-2 border-[var(--border-strong)] p-3">
              <div className="flex items-center gap-2">
                <Avatar id={r.avatar} size={36} />
                <span className="min-w-0">
                  <span className="block truncate font-semibold">
                    {r.apelido}
                    {r.user_id === me && <span className="ml-1 text-xs text-primary">(você)</span>}
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    {r.nome_publico ?? (r.adulto ? "sem nome público" : "menor de idade")}
                  </span>
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {ROLES.map((role) => {
                  const has = r.papeis.includes(role);
                  return (
                    <button
                      key={role}
                      type="button"
                      aria-pressed={has}
                      disabled={!r.adulto && !has}
                      className={has ? primaryBtnClass : btnClass}
                      onClick={() => void toggle(r, role)}
                    >
                      {has ? "✓ " : ""}
                      {ROLE_LABEL[role]}
                    </button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

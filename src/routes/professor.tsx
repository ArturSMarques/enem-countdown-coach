import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import {
  btnClass,
  Feedback,
  fieldClass,
  primaryBtnClass,
  PublicNameForm,
  RoleGate,
} from "@/components/school-bits";
import { EmptyState, Loading, PageHeader, StatCard } from "@/components/ui-bits";
import { Eye, School, Users } from "lucide-react";
import { useAccount } from "@/lib/account-store";
import { AREAS } from "@/lib/data";
import { fmtDay } from "@/lib/planner";
import {
  classStudents,
  createClass,
  deleteClass,
  newClassCode,
  removeStudent,
  renameClass,
  TEACHER_SEES,
  teacherClasses,
  type ClassStudent,
  type TeacherClass,
} from "@/lib/school";
import { strongWeak } from "@/lib/summary-format";
import { pageTitle } from "@/lib/brand";

export const Route = createFileRoute("/professor")({
  head: () => ({
    meta: [
      { title: pageTitle("Painel do professor") },
      { name: "description", content: "Turmas e resumo de estudo dos alunos." },
    ],
  }),
  component: TeacherPage,
});

type Msg = { text: string; ok: boolean } | null;

function TeacherPage() {
  return (
    <div>
      <PageHeader title="Painel do professor" subtitle="Suas turmas e o estudo dos alunos" />
      <div className="px-5 pb-10">
        <RoleGate role="professor">
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
            <div className="min-w-0">
              <Classes />
            </div>
            <div className="min-w-0 space-y-4 lg:sticky lg:top-24">
              <PublicNameForm purpose="Os alunos veem este nome antes de entrar na sua turma." />
              <section className="card-soft p-4 text-xs text-muted-foreground">
                <p className="flex items-center gap-1.5 font-display text-base font-extrabold text-foreground">
                  <Eye className="h-4 w-4" aria-hidden /> O que você vê de cada aluno
                </p>
                <ul className="mt-1 list-disc pl-4">
                  {TEACHER_SEES.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
                <p className="mt-1">
                  Você não vê o e-mail, as respostas uma a uma, o plano, as metas nem os links do
                  aluno.
                </p>
                <p className="mt-1">
                  O resumo é calculado no aparelho do aluno e atualizado quando ele usa o app com a
                  conta.
                </p>
              </section>
            </div>
          </div>
        </RoleGate>
      </div>
    </div>
  );
}

function Classes() {
  const account = useAccount();
  const [rows, setRows] = useState<TeacherClass[] | null>(null);
  const [nome, setNome] = useState("");
  const [msg, setMsg] = useState<Msg>(null);
  const [open, setOpen] = useState<string | null>(null);

  const load = async () => {
    const r = await teacherClasses();
    if (r.error) setMsg({ text: r.error, ok: false });
    setRows(r.rows);
  };
  useEffect(() => {
    void load();
  }, []);

  const create = async () => {
    const error = await createClass(nome);
    setMsg(error ? { text: error, ok: false } : { text: `Turma ${nome.trim()} criada.`, ok: true });
    if (!error) setNome("");
    await load();
  };

  const students = (rows ?? []).reduce((n, t) => n + t.alunos, 0);
  return (
    <div className="space-y-4">
      {rows && rows.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          <StatCard label="Turmas" value={rows.length} />
          <StatCard label="Alunos" value={students} hint="somando todas as turmas" />
        </div>
      )}
      <section className="card-soft p-4 text-sm" aria-labelledby="minhas-turmas">
        <h2 id="minhas-turmas" className="font-display text-lg font-extrabold">
          Turmas
        </h2>
        <div className="mt-2 flex gap-2">
          <input
            className={`${fieldClass} mt-0`}
            placeholder="Nome da nova turma (ex.: 3º ano A)"
            value={nome}
            maxLength={60}
            onChange={(e) => setNome(e.target.value)}
            aria-label="Nome da nova turma"
          />
          <button
            type="button"
            className={primaryBtnClass}
            disabled={nome.trim().length < 2 || !account.publicName}
            onClick={() => void create()}
          >
            Criar
          </button>
        </div>
        <Feedback msg={msg} />
        {rows === null ? (
          <Loading />
        ) : rows.length === 0 ? (
          <div className="mt-3">
            <EmptyState icon={School} title="Nenhuma turma ainda">
              Crie uma e passe o código para os alunos entrarem pelo Perfil.
            </EmptyState>
          </div>
        ) : (
          <ul className="mt-3 space-y-3">
            {rows.map((t) => (
              <li key={t.id} className="rounded-2xl border-2 border-[var(--border-strong)] p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold">{t.nome}</p>
                    <p className="text-xs text-muted-foreground">
                      Código{" "}
                      <span className="font-mono text-sm font-bold tracking-widest text-foreground">
                        {t.codigo}
                      </span>{" "}
                      · {t.alunos} {t.alunos === 1 ? "aluno" : "alunos"}
                    </p>
                  </div>
                  <button
                    type="button"
                    className={btnClass}
                    aria-expanded={open === t.id}
                    onClick={() => setOpen(open === t.id ? null : t.id)}
                  >
                    {open === t.id ? "Fechar" : "Ver alunos"}
                  </button>
                </div>
                {open === t.id && <ClassDetail turma={t} onChanged={load} />}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

const area = (a: keyof typeof AREAS | null) => (a ? AREAS[a].name : "—");
const ago = (day: string | null) => (day ? fmtDay(day, { day: "numeric", month: "short" }) : "—");

function ClassDetail({
  turma,
  onChanged,
}: {
  turma: TeacherClass;
  onChanged: () => Promise<void>;
}) {
  const [rows, setRows] = useState<ClassStudent[] | null>(null);
  const [msg, setMsg] = useState<Msg>(null);

  const load = async () => {
    const r = await classStudents(turma.id);
    if (r.error) setMsg({ text: r.error, ok: false });
    setRows(r.rows);
  };
  useEffect(() => {
    void load();
  }, [turma.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (fn: () => Promise<string | null>, ok: string) => {
    const error = await fn();
    setMsg(error ? { text: error, ok: false } : { text: ok, ok: true });
    await onChanged();
    await load();
  };

  return (
    <div className="mt-3 border-t pt-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className={btnClass}
          onClick={() => {
            const n = window.prompt("Novo nome da turma", turma.nome);
            if (n) void act(() => renameClass(turma.id, n), "Nome alterado.");
          }}
        >
          Renomear
        </button>
        <button
          type="button"
          className={btnClass}
          onClick={() => {
            if (window.confirm("Gerar um código novo? O código atual deixa de funcionar."))
              void act(() => newClassCode(turma.id), "Código novo gerado.");
          }}
        >
          Trocar código
        </button>
        <button
          type="button"
          className={btnClass}
          onClick={() => {
            if (window.confirm(`Excluir a turma ${turma.nome}? Os alunos saem dela.`))
              void act(() => deleteClass(turma.id), "Turma excluída.");
          }}
        >
          Excluir turma
        </button>
      </div>
      <Feedback msg={msg} />
      {rows === null ? (
        <Loading />
      ) : rows.length === 0 ? (
        <div className="mt-2">
          <EmptyState icon={Users} title="Nenhum aluno ainda">
            Eles entram pelo Perfil, com o código {turma.codigo}.
          </EmptyState>
        </div>
      ) : (
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 pr-2 font-semibold">Aluno</th>
                <th className="py-1 pr-2 font-semibold">Último estudo</th>
                <th className="py-1 pr-2 font-semibold">Dias (30)</th>
                <th className="py-1 pr-2 font-semibold">Min. (7 dias)</th>
                <th className="py-1 pr-2 font-semibold">Questões</th>
                <th className="py-1 pr-2 font-semibold">Acerto (30)</th>
                <th className="py-1 pr-2 font-semibold">Forte / a melhorar</th>
                <th className="py-1 pr-2 font-semibold">Pendências</th>
                <th className="py-1" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.map((r) => {
                const s = r.resumo;
                const sw = s ? strongWeak(s) : { forte: null, fraca: null };
                return (
                  <tr key={r.aluno_id} className="align-top">
                    <td className="py-2 pr-2">
                      <span className="flex items-center gap-2">
                        <Avatar id={r.avatar} size={24} />
                        <span className="font-semibold">{r.apelido}</span>
                      </span>
                      {s && <span className="text-muted-foreground">Liga {s.liga}</span>}
                    </td>
                    {s ? (
                      <>
                        <td className="py-2 pr-2">{ago(s.ultimaAtividade)}</td>
                        <td className="py-2 pr-2">{s.dias30}</td>
                        <td className="py-2 pr-2">{s.minutos7}</td>
                        <td className="py-2 pr-2">{s.questoes}</td>
                        <td className="py-2 pr-2">
                          {s.acerto30 === null ? "—" : `${s.acerto30}%`}
                        </td>
                        <td className="py-2 pr-2">
                          {area(sw.forte)} / {area(sw.fraca)}
                        </td>
                        <td className="py-2 pr-2">
                          {s.pendencias.length
                            ? s.pendencias
                                .slice(0, 3)
                                .map((p) => `${p.nome} (${p.erros})`)
                                .join(", ")
                            : "—"}
                        </td>
                      </>
                    ) : (
                      <td className="py-2 pr-2 text-muted-foreground" colSpan={7}>
                        Sem dados ainda: aparece quando o aluno usar o app com a conta.
                      </td>
                    )}
                    <td className="py-2">
                      <button
                        type="button"
                        className="rounded-full border-2 border-destructive/40 px-2.5 py-1 text-xs font-extrabold text-destructive hover:bg-destructive/10"
                        onClick={() => {
                          if (window.confirm(`Remover ${r.apelido} da turma?`))
                            void act(
                              () => removeStudent(turma.id, r.aluno_id),
                              `${r.apelido} saiu da turma.`,
                            );
                        }}
                      >
                        Remover
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Pentágono e pendências dos últimos 30 dias, calculados como na tela Desempenho do aluno.
          </p>
        </div>
      )}
    </div>
  );
}

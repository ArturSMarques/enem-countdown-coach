import { Link } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { CloudOff, Lock, UserRound, type LucideIcon } from "lucide-react";
import { EmptyState, Loading } from "@/components/ui-bits";
import { useAccount } from "@/lib/account-store";
import {
  leaveClass,
  joinClass,
  myClasses,
  previewClass,
  ROLE_LABEL,
  setPublicName,
  TEACHER_NEVER_SEES,
  TEACHER_SEES,
  type ClassPreview,
  type Role,
  type StudentClass,
} from "@/lib/school";
import { canSync } from "@/lib/account";
import { accountsEnabled } from "@/lib/supabase";

export const fieldClass =
  "mt-1 w-full rounded-xl border-2 border-input bg-background px-3 py-2 text-sm";
export const btnClass = "btn-3d btn-3d-secondary px-3 py-1.5 text-xs disabled:opacity-50";
export const primaryBtnClass = "btn-3d btn-3d-primary px-3 py-1.5 text-xs disabled:opacity-50";
/** Small select or input inside a row (lesson level, duration). */
export const smallFieldClass = "rounded-xl border-2 border-input bg-background px-2 py-1.5 text-xs";

export function Notice({
  icon,
  title,
  children,
  action,
}: {
  icon: LucideIcon;
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <EmptyState icon={icon} title={title} action={action}>
      {children}
    </EmptyState>
  );
}

export function Feedback({ msg }: { msg: { text: string; ok: boolean } | null }) {
  if (!msg) return null;
  return (
    <p
      role={msg.ok ? "status" : "alert"}
      className={`mt-2 text-xs font-semibold ${msg.ok ? "text-success" : "text-destructive"}`}
    >
      {msg.text}
    </p>
  );
}

/** Shows the page only to accounts with the role; everyone else gets a short explanation. */
export function RoleGate({ role, children }: { role: Role; children: ReactNode }) {
  const a = useAccount();
  if (!accountsEnabled || a.status === "off")
    return (
      <Notice icon={CloudOff} title="Contas desativadas">
        As contas ainda não estão ativadas neste site.
      </Notice>
    );
  if (a.status === "loading") return <Loading />;
  if (a.status !== "student")
    return (
      <Notice
        icon={UserRound}
        title="Entre na sua conta"
        action={
          <Link to="/entrar" className="btn-3d btn-3d-primary px-4 py-2 text-sm">
            Entrar
          </Link>
        }
      >
        Esta área é para quem tem o papel de {ROLE_LABEL[role].toLowerCase()}.
      </Notice>
    );
  if (!a.roles.includes(role))
    return (
      <Notice icon={Lock} title={`Só para ${ROLE_LABEL[role].toLowerCase()}`}>
        Esta área é só para quem tem o papel de {ROLE_LABEL[role].toLowerCase()}. Quem concede os
        papéis é o administrador do Reta Enem.
      </Notice>
    );
  return <>{children}</>;
}

/** The name students see ("Prof. Fulano"), required before creating classes or approving lessons. */
export function PublicNameForm({ purpose }: { purpose: string }) {
  const a = useAccount();
  const [nome, setNome] = useState(a.publicName ?? "");
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setNome(a.publicName ?? ""), [a.publicName]);
  const save = async () => {
    setBusy(true);
    const error = await setPublicName(nome);
    setBusy(false);
    setMsg(error ? { text: error, ok: false } : { text: "Nome salvo.", ok: true });
  };
  return (
    <section className="card-soft p-4 text-sm" aria-labelledby="nome-publico">
      <h2 id="nome-publico" className="font-display text-lg font-extrabold">
        Seu nome público
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        {purpose} Escreva como quer aparecer, com o título (ex.: Prof. Ana Souza ou Profa. Ana).
      </p>
      <div className="mt-2 flex gap-2">
        <input
          className={`${fieldClass} mt-0`}
          value={nome}
          maxLength={60}
          onChange={(e) => setNome(e.target.value)}
          aria-label="Nome público"
        />
        <button
          type="button"
          className={primaryBtnClass}
          disabled={busy || nome.trim() === (a.publicName ?? "")}
          onClick={() => void save()}
        >
          Salvar
        </button>
      </div>
      {!a.publicName && (
        <p className="mt-2 text-xs font-semibold text-area-hum-ink">
          Defina o nome antes de continuar.
        </p>
      )}
      <Feedback msg={msg} />
    </section>
  );
}

/** "Turmas" on the student's profile: join with a code (after the notice) and leave. */
export function StudentClasses() {
  const a = useAccount();
  const [rows, setRows] = useState<StudentClass[] | null>(null);
  const [code, setCode] = useState("");
  const [preview, setPreview] = useState<ClassPreview | null>(null);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const allowed = a.status === "student" && canSync(a.profile);

  const load = async () => {
    const r = await myClasses();
    setRows(r.error ? [] : r.rows);
  };
  useEffect(() => {
    if (allowed) void load();
  }, [allowed]);

  if (a.status !== "student") return null;

  const check = async () => {
    setBusy(true);
    setMsg(null);
    const r = await previewClass(code);
    setBusy(false);
    setPreview(r.turma);
    if (r.error) setMsg({ text: r.error, ok: false });
  };
  const join = async () => {
    setBusy(true);
    const error = await joinClass(code);
    setBusy(false);
    if (error) return setMsg({ text: error, ok: false });
    setMsg({ text: `Você entrou na turma ${preview?.nome ?? ""}.`, ok: true });
    setPreview(null);
    setCode("");
    await load();
  };
  const leave = async (t: StudentClass) => {
    if (!window.confirm(`Sair da turma ${t.nome}? ${t.professor} deixa de ver o seu desempenho.`))
      return;
    const error = await leaveClass(t.id);
    setMsg(
      error ? { text: error, ok: false } : { text: `Você saiu da turma ${t.nome}.`, ok: true },
    );
    await load();
  };

  return (
    <section className="card-soft p-4 text-sm" aria-labelledby="turmas">
      <h2 id="turmas" className="font-display text-lg font-extrabold">
        Turmas
      </h2>
      {!allowed ? (
        <p className="mt-1 text-xs text-muted-foreground">
          Para entrar numa turma, o seu responsável precisa autorizar a conta antes.
        </p>
      ) : (
        <>
          {rows && rows.length > 0 && (
            <ul className="mt-2 space-y-2">
              {rows.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-2">
                  <span>
                    <span className="font-semibold">{t.nome}</span>
                    <span className="block text-xs text-muted-foreground">{t.professor}</span>
                  </span>
                  <button type="button" className={btnClass} onClick={() => void leave(t)}>
                    Sair
                  </button>
                </li>
              ))}
            </ul>
          )}
          {!preview ? (
            <div className="mt-3">
              <label className="block text-xs font-semibold" htmlFor="codigo-turma">
                Código da turma (o professor passa para você)
              </label>
              <div className="mt-1 flex gap-2">
                <input
                  id="codigo-turma"
                  className={`${fieldClass} mt-0 uppercase tracking-widest`}
                  value={code}
                  maxLength={8}
                  autoComplete="off"
                  onChange={(e) => setCode(e.target.value)}
                />
                <button
                  type="button"
                  className={primaryBtnClass}
                  disabled={busy || code.trim().length < 6}
                  onClick={() => void check()}
                >
                  Continuar
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 rounded-2xl border-2 border-area-hum/50 bg-area-hum/10 p-3">
              <p className="font-semibold">
                Turma {preview.nome} · {preview.professor}
              </p>
              <p className="mt-1 text-xs">Ao entrar, {preview.professor} vai ver:</p>
              <ul className="mt-1 list-disc pl-4 text-xs">
                {TEACHER_SEES.map((x) => (
                  <li key={x}>{x}</li>
                ))}
              </ul>
              <p className="mt-1 text-xs">
                {TEACHER_NEVER_SEES} Você pode sair da turma quando quiser.
              </p>
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  className={primaryBtnClass}
                  disabled={busy}
                  onClick={() => void join()}
                >
                  Entrar na turma
                </button>
                <button type="button" className={btnClass} onClick={() => setPreview(null)}>
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </>
      )}
      <Feedback msg={msg} />
    </section>
  );
}

/** Links to the panels of the roles this account has. */
export function RoleLinks() {
  const a = useAccount();
  if (a.status !== "student" || !a.roles.length) return null;
  const links: { to: "/professor" | "/curadoria" | "/admin"; label: string; role: Role }[] = [
    { to: "/professor", label: "Painel do professor", role: "professor" },
    { to: "/curadoria", label: "Curadoria de aulas", role: "curador" },
    { to: "/admin", label: "Administração", role: "admin" },
  ];
  return (
    <section className="card-soft p-4 text-sm" aria-label="Painéis">
      <div className="flex flex-wrap gap-2">
        {links
          .filter((l) => a.roles.includes(l.role))
          .map((l) => (
            <Link key={l.to} to={l.to} className={btnClass}>
              {l.label}
            </Link>
          ))}
      </div>
    </section>
  );
}

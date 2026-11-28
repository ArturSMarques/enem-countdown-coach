import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Avatar } from "@/components/Avatar";
import {
  btnClass,
  Feedback,
  fieldClass,
  primaryBtnClass,
  RoleGate,
} from "@/components/school-bits";
import { Loading, PageHeader } from "@/components/ui-bits";
import { useAccount } from "@/lib/account-store";
import { adminSearch, adminSetRole, ROLE_LABEL, ROLES, type AdminRow } from "@/lib/school";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Administração — Reta Final ENEM" },
      { name: "description", content: "Conceder e retirar os papéis de professor e curador." },
    ],
  }),
  component: AdminPage,
});

function AdminPage() {
  return (
    <div>
      <PageHeader title="Administração" subtitle="Papéis de professor, curador e administrador" />
      <div className="space-y-4 px-5 pb-10">
        <RoleGate role="admin">
          <Roles />
        </RoleGate>
      </div>
    </div>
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
      <h2 id="papeis" className="text-base font-bold">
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
        <p className="mt-3 text-xs text-muted-foreground">Nenhuma conta encontrada.</p>
      ) : (
        <ul className="mt-3 divide-y">
          {rows.map((r) => (
            <li key={r.user_id} className="py-2.5">
              <div className="flex items-center gap-2">
                <Avatar id={r.avatar} size={28} />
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

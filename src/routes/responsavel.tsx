import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Inbox } from "lucide-react";
import { EmptyState, Loading, PageHeader } from "@/components/ui-bits";
import {
  guardianStudents,
  setAuthorization,
  signOut,
  useAccount,
  type PendingStudent,
} from "@/lib/account-store";
import { fmtDay } from "@/lib/planner";
import { pageTitle } from "@/lib/brand";

export const Route = createFileRoute("/responsavel")({
  head: () => ({
    meta: [
      { title: pageTitle("Autorização do responsável") },
      { name: "description", content: "Autorize o uso da conta de um estudante menor de idade." },
    ],
  }),
  component: GuardianPage,
});

/** Opened from the e-mail sent to the guardian: shows who asked and lets them authorize. */
function GuardianPage() {
  const account = useAccount();
  const [students, setStudents] = useState<PendingStudent[] | null>(null);
  const [msg, setMsg] = useState("");
  const load = () => void guardianStudents().then(setStudents);
  useEffect(() => {
    if (account.session) load();
  }, [account.session]);

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title="Autorização do responsável"
        subtitle="Reta Enem, um app gratuito de estudos para o ENEM."
      />
      <div className="space-y-4 px-5 pb-10 text-sm leading-relaxed">
        <section className="card-soft p-4">
          <p>
            Um estudante menor de idade criou uma conta no Reta Enem e indicou este e-mail como
            responsável. Ao autorizar, o progresso de estudo dele (plano, respostas e desempenho)
            passa a ficar guardado no servidor, ligado a um apelido, e ele passa a participar do
            ranking, em que outros alunos veem só o apelido, o avatar e os pontos. Ele também pode
            entrar numa turma pelo código do professor: o professor vê só um resumo do estudo (dias
            estudados, questões, acerto, desempenho por área e tópicos com erros), nunca o e-mail.
            Se quiser, ele também pode ligar lembretes de estudo por e-mail. O app não pede nome,
            telefone nem escola.
          </p>
          <p className="mt-2 text-muted-foreground">
            Você pode retirar a autorização quando quiser, por esta mesma página: o progresso, as
            respostas do ranking e o resumo de estudo salvos no servidor são apagados, e ele sai das
            turmas. Leia os{" "}
            <Link to="/termos" className="font-semibold text-primary">
              Termos de Uso
            </Link>{" "}
            e a{" "}
            <Link to="/privacidade" className="font-semibold text-primary">
              Política de Privacidade
            </Link>
            .
          </p>
        </section>

        {!account.session ? (
          <p className="card-soft p-4">
            Para continuar, abra o link enviado para o seu e-mail. Ele vale por pouco tempo; se
            expirou, peça ao estudante para reenviar pelo perfil dele.
          </p>
        ) : students === null ? (
          <Loading />
        ) : students.length === 0 ? (
          <EmptyState icon={Inbox} title="Nenhum pedido de autorização">
            Não há pedidos para {account.session.user.email}.
          </EmptyState>
        ) : (
          <ul className="space-y-3">
            {students.map((s) => (
              <li key={s.id} className="card-soft p-4">
                <p className="font-display text-lg font-extrabold">{s.apelido}</p>
                <p className="text-xs text-muted-foreground">
                  Conta criada em{" "}
                  {fmtDay(s.criado_em.slice(0, 10), {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}{" "}
                  · {s.autorizado ? "autorizada" : "aguardando autorização"}
                </p>
                <button
                  onClick={async () => {
                    setMsg(
                      (await setAuthorization(s.id, !s.autorizado)) ??
                        (s.autorizado
                          ? "Autorização retirada."
                          : "Autorização registrada. Obrigado!"),
                    );
                    load();
                  }}
                  className={
                    s.autorizado
                      ? "mt-3 rounded-full border-2 border-destructive/40 px-4 py-2 text-sm font-extrabold text-destructive hover:bg-destructive/10"
                      : "btn-3d btn-3d-primary mt-3 px-5 py-2 text-sm"
                  }
                >
                  {s.autorizado ? "Retirar autorização" : "Autorizo"}
                </button>
              </li>
            ))}
          </ul>
        )}
        {msg && <p role="status">{msg}</p>}
        {account.session && (
          <button
            onClick={() => void signOut()}
            className="btn-3d btn-3d-secondary px-4 py-2 text-sm"
          >
            Sair
          </button>
        )}
      </div>
    </div>
  );
}

import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AreaPentagon } from "@/components/AreaPentagon";
import { Avatar, AvatarPicker } from "@/components/Avatar";
import { ReminderSettings } from "@/components/ReminderSettings";
import { RoleLinks, StudentClasses } from "@/components/school-bits";
import { Chip, Loading, PageHeader, StatCard } from "@/components/ui-bits";
import { DEFAULT_AVATAR } from "@/lib/avatars";
import { canSync, completeProfileProblem, NICKNAME_RULE, PASSWORD_MIN } from "@/lib/account";
import {
  changeEmail,
  completeProfile,
  changeGuardian,
  deleteAccount,
  sendGuardianLink,
  signOut,
  syncNow,
  updatePassword,
  updateProfile,
  useAccount,
} from "@/lib/account-store";
import { achievementsOf } from "@/lib/achievements";
import { leagueOf } from "@/lib/league";
import { areaScores, pendingSentence, pendingTopics } from "@/lib/performance";
import { todayISO } from "@/lib/planner";
import { clearAllData, streakOf, useAppState } from "@/lib/store";
import { accountsEnabled } from "@/lib/supabase";
import { pageTitle } from "@/lib/brand";

export const Route = createFileRoute("/perfil")({
  head: () => ({
    meta: [
      { title: pageTitle("Perfil") },
      { name: "description", content: "Seu resumo de estudo, conquistas e conta." },
    ],
  }),
  component: ProfilePage,
});

const input = "mt-1 w-full rounded-xl border bg-background px-3 py-2 text-sm";
const btn = "btn-3d btn-3d-secondary px-3 py-1.5 text-xs";

function ProfilePage() {
  const { state, ready } = useAppState();
  const account = useAccount();
  if (!ready) return <Loading />;
  const today = todayISO();
  const profile = account.status === "student" ? account.profile : null;
  const league = leagueOf(state, today);
  const answers = state.attempts.length;
  const hits = state.attempts.filter((a) => a.correct).length;
  const minutes = Object.values(state.plan)
    .flat()
    .filter((b) => b.done)
    .reduce((m, b) => m + b.minutes, 0);
  const achievements = achievementsOf(state, today);
  const pending = pendingTopics(state.attempts, today).slice(0, 3);

  const conquistas = (
    <section className="card-soft p-4" aria-labelledby="conquistas">
      <h2 id="conquistas" className="font-display text-lg font-extrabold">
        Conquistas{" "}
        <span className="text-xs font-semibold text-muted-foreground">
          {achievements.filter((a) => a.feita).length} de {achievements.length}
        </span>
      </h2>
      <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {achievements.map((a) => (
          <li
            key={a.id}
            className={`rounded-xl border p-3 text-xs ${a.feita ? "border-primary/40 bg-primary/10" : "bg-muted text-muted-foreground"}`}
          >
            <p className={`text-sm font-bold ${a.feita ? "text-primary" : ""}`}>
              {a.feita ? "✓ " : ""}
              {a.titulo}
            </p>
            <p className="mt-0.5">{a.condicao}</p>
            {!a.feita && a.meta > 1 && (
              <p className="mt-1 font-semibold">
                {a.atual.toLocaleString("pt-BR")} de {a.meta.toLocaleString("pt-BR")}
              </p>
            )}
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div>
      <PageHeader
        title="Perfil"
        subtitle={profile ? "Sua conta e seu estudo" : "Seu estudo neste aparelho"}
      />
      <div className="space-y-4 px-5 pb-10">
        <section className="card-soft flex items-center gap-4 p-4 sm:p-5">
          <Avatar id={profile?.avatar} size={72} />
          <div className="min-w-0">
            <p className="truncate font-display text-2xl font-extrabold leading-tight">
              {profile?.apelido ?? "Você"}
            </p>
            <p className="mt-1 flex flex-wrap gap-1.5 text-xs font-bold">
              <span className="rounded-full bg-primary/12 px-2 py-0.5 text-primary">
                Liga {league.name}
              </span>
              <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                {league.xp.toLocaleString("pt-BR")} XP
              </span>
            </p>
            <SyncLine />
            {profile && canSync(profile) && (
              <Link to="/ranking" className="mt-1 inline-block text-xs font-semibold text-primary">
                Ver o ranking
              </Link>
            )}
          </div>
        </section>

        <AccountCallout />
        <RoleLinks />

        <section aria-labelledby="resumo">
          <h2 id="resumo" className="mb-2 font-display text-lg font-extrabold">
            Resumo
          </h2>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <StatCard label="Dias seguidos" value={streakOf(state.studied)} />
            <StatCard
              label="Horas estudadas"
              value={(minutes / 60).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}
            />
            <StatCard label="Questões" value={answers} />
            <StatCard
              label="Acerto"
              value={answers ? `${Math.round((hits / answers) * 100)}%` : "—"}
            />
            <StatCard label="XP" value={league.xp.toLocaleString("pt-BR")} />
            <StatCard label="Liga" value={league.name} />
          </div>
        </section>

        <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
          <div className="min-w-0 space-y-4">
            <section className="card-soft p-4" aria-labelledby="desempenho">
              <h2 id="desempenho" className="font-display text-lg font-extrabold">
                Desempenho
              </h2>
              <AreaPentagon scores={areaScores(state.attempts, today)} />
              {pending.length > 0 && (
                <ul className="mt-3 space-y-1.5 text-sm">
                  {pending.map((p) => (
                    <li key={p.topicId}>{pendingSentence(p)}</li>
                  ))}
                </ul>
              )}
              <Link
                to="/desempenho"
                className="mt-2 inline-block text-sm font-semibold text-primary"
              >
                Ver o desempenho completo
              </Link>
            </section>

            {profile && conquistas}
          </div>

          <div className="min-w-0 space-y-4">
            {profile ? (
              <>
                <StudentClasses />
                <ReminderSettings />
                <AccountSettings />
              </>
            ) : (
              conquistas
            )}
          </div>
        </div>
        {!profile && (
          <Link to="/onboarding" className="btn-3d btn-3d-secondary w-full text-sm">
            Refazer o plano
          </Link>
        )}
      </div>
    </div>
  );
}

function SyncLine() {
  const a = useAccount();
  if (a.status !== "student") return null;
  const text =
    a.sync === "saving"
      ? "Salvando na conta…"
      : a.sync === "saved"
        ? `Progresso salvo na conta${a.lastSync ? ` às ${new Date(a.lastSync).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : ""}`
        : a.sync === "blocked"
          ? "Progresso só neste aparelho até o responsável autorizar"
          : a.sync === "error"
            ? "Não deu para salvar agora; tentamos de novo na próxima mudança"
            : "";
  return text ? <p className="text-xs text-muted-foreground">{text}</p> : null;
}

/** Sign-in invitation, guardian notice or the minor's pending authorization. */
function AccountCallout() {
  const a = useAccount();
  const [msg, setMsg] = useState("");
  const [email, setEmail] = useState("");
  if (!accountsEnabled || a.status === "off" || a.status === "loading") return null;
  if (a.status === "signed-out")
    return (
      <section className="rounded-3xl border-2 border-primary/30 bg-primary/5 p-4 text-sm">
        <p className="font-display text-base font-extrabold">Guarde seu progresso numa conta</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Com conta, o progresso não se perde se você trocar de celular. O que já está neste
          aparelho vai junto.
        </p>
        <div className="mt-3 flex gap-2">
          <Link
            to="/entrar"
            search={{ modo: "criar" }}
            className="btn-3d btn-3d-primary px-3 py-1.5 text-xs"
          >
            Criar conta
          </Link>
          <Link to="/entrar" className={btn}>
            Entrar
          </Link>
        </div>
      </section>
    );
  if (a.status === "no-profile") return <CompleteProfile />;
  const p = a.profile;
  if (!p || canSync(p)) return null;
  return (
    <section
      className="rounded-3xl border-2 border-area-hum/50 bg-area-hum/10 p-4 text-sm"
      aria-live="polite"
    >
      <p className="font-semibold">Esperando a autorização do responsável</p>
      <p className="mt-1 text-xs text-muted-foreground">
        Enviamos um link para <strong>{p.responsavel_email}</strong>. Até a autorização, seu
        progresso fica só neste aparelho e você não aparece em rankings.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          className={btn}
          onClick={async () =>
            setMsg((await sendGuardianLink(p.responsavel_email ?? "")) ?? "E-mail reenviado.")
          }
        >
          Reenviar e-mail
        </button>
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setMsg(
            (await changeGuardian(email)) ?? "E-mail do responsável corrigido e link enviado.",
          );
        }}
      >
        <input
          type="email"
          placeholder="Corrigir o e-mail do responsável"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={`${input} mt-0`}
        />
        <button className={btn}>Salvar</button>
      </form>
      {msg && (
        <p className="mt-1 text-xs" role="status">
          {msg}
        </p>
      )}
    </section>
  );
}

/**
 * After signing in with Google: asks once for nickname, avatar, age, guardian and terms. Guardians
 * who came through the authorization link see a shortcut to their page instead.
 */
function CompleteProfile() {
  const a = useAccount();
  const [apelido, setApelido] = useState("");
  const [avatar, setAvatar] = useState(DEFAULT_AVATAR);
  const [adulto, setAdulto] = useState<boolean | null>(null);
  const [responsavelEmail, setResponsavelEmail] = useState("");
  const [aceitou, setAceitou] = useState(false);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const email = a.session?.user.email ?? "";
  return (
    <section className="card-soft space-y-4 p-4 text-sm" aria-labelledby="completar">
      <div>
        <h2 id="completar" className="font-display text-lg font-extrabold">
          Complete seu cadastro
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Você entrou como <strong>{email}</strong>. Falta escolher um apelido e responder duas
          perguntas. Até completar, o seu progresso fica só neste aparelho.
        </p>
      </div>
      <form
        className="space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          const problem = completeProfileProblem(
            { apelido, adulto, responsavelEmail, aceitou },
            email,
          );
          if (problem) return setMsg(problem);
          setBusy(true);
          const error = await completeProfile({
            apelido,
            avatar,
            adulto: adulto!,
            responsavelEmail,
          });
          setBusy(false);
          setMsg(error ?? "");
        }}
      >
        <label className="block font-semibold">
          Apelido (aparece no app; não use seu nome completo)
          <input value={apelido} onChange={(e) => setApelido(e.target.value)} className={input} />
        </label>
        <div>
          <p className="font-semibold">Avatar</p>
          <div className="mt-2">
            <AvatarPicker value={avatar} onChange={setAvatar} />
          </div>
        </div>
        <fieldset>
          <legend className="font-semibold">Você tem 18 anos ou mais?</legend>
          <div className="mt-2 flex gap-2">
            <Chip active={adulto === true} onClick={() => setAdulto(true)}>
              Sim
            </Chip>
            <Chip active={adulto === false} onClick={() => setAdulto(false)}>
              Não
            </Chip>
          </div>
        </fieldset>
        {adulto === false && (
          <label className="block font-semibold">
            E-mail do seu responsável
            <span className="block text-xs font-normal text-muted-foreground">
              Ele recebe um link para autorizar. Até autorizar, nada do seu progresso vai para o
              servidor e você não aparece em rankings.
            </span>
            <input
              type="email"
              value={responsavelEmail}
              onChange={(e) => setResponsavelEmail(e.target.value)}
              className={input}
            />
          </label>
        )}
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            checked={aceitou}
            onChange={(e) => setAceitou(e.target.checked)}
            className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
          />
          <span>
            Li e aceito os{" "}
            <Link to="/termos" className="font-semibold text-primary">
              Termos de Uso
            </Link>{" "}
            e a{" "}
            <Link to="/privacidade" className="font-semibold text-primary">
              Política de Privacidade
            </Link>
            .
          </span>
        </label>
        {msg && (
          <p role="alert" className="text-destructive">
            {msg}
          </p>
        )}
        <button disabled={busy} className="btn-3d btn-3d-primary w-full disabled:opacity-60">
          {busy ? "Salvando…" : "Concluir cadastro"}
        </button>
      </form>
      <p className="border-t pt-3 text-xs text-muted-foreground">
        É responsável e veio pelo link de autorização?{" "}
        <Link to="/responsavel" className="font-semibold text-primary">
          Abra a página de autorização
        </Link>
        . Entrou com a conta errada?{" "}
        <button onClick={() => void signOut()} className="font-semibold text-primary">
          Sair
        </button>
      </p>
    </section>
  );
}

function AccountSettings() {
  const a = useAccount();
  const nav = useNavigate();
  const p = a.profile!;
  const [apelido, setApelido] = useState(p.apelido);
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [msg, setMsg] = useState("");
  const say = (error: string | null, ok: string) => setMsg(error ?? ok);

  return (
    <section className="card-soft space-y-4 p-4" aria-labelledby="config">
      <h2 id="config" className="font-display text-lg font-extrabold">
        Configurações da conta
      </h2>
      <div>
        <p className="text-sm font-semibold">Avatar</p>
        <div className="mt-2">
          <AvatarPicker
            value={p.avatar}
            onChange={async (id) => say(await updateProfile({ avatar: id }), "Avatar trocado.")}
          />
        </div>
      </div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (!NICKNAME_RULE.test(apelido.trim()))
            return setMsg("Apelido: de 3 a 20 caracteres, sem espaço.");
          say(await updateProfile({ apelido: apelido.trim() }), "Apelido salvo.");
        }}
      >
        <label className="text-sm font-semibold">
          Apelido
          <div className="flex gap-2">
            <input value={apelido} onChange={(e) => setApelido(e.target.value)} className={input} />
            <button className={`${btn} mt-1`}>Salvar</button>
          </div>
        </label>
      </form>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          say(
            await changeEmail(email),
            "Enviamos um link para o novo e-mail. A troca vale depois que você confirmar.",
          );
        }}
      >
        <label className="text-sm font-semibold">
          Trocar e-mail{" "}
          <span className="font-normal text-muted-foreground">
            (atual: {a.session?.user.email})
          </span>
          <div className="flex gap-2">
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={input}
            />
            <button className={`${btn} mt-1`}>Salvar</button>
          </div>
        </label>
      </form>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (senha.length < PASSWORD_MIN)
            return setMsg(`Senha: pelo menos ${PASSWORD_MIN} caracteres.`);
          say(await updatePassword(senha), "Senha trocada.");
          setSenha("");
        }}
      >
        <label className="text-sm font-semibold">
          Trocar senha
          <div className="flex gap-2">
            <input
              type="password"
              autoComplete="new-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className={input}
            />
            <button className={`${btn} mt-1`}>Salvar</button>
          </div>
        </label>
      </form>
      {msg && (
        <p role="status" className="text-sm">
          {msg}
        </p>
      )}
      <div className="flex flex-wrap gap-2 border-t pt-3">
        <Link to="/onboarding" className={btn}>
          Refazer o plano
        </Link>
        <button className={btn} onClick={() => void syncNow()}>
          Salvar agora
        </button>
        <button
          className={btn}
          onClick={async () => {
            await signOut();
            nav({ to: "/" });
          }}
        >
          Sair
        </button>
        <button
          className="rounded-full border-2 border-destructive/40 px-3 py-1.5 text-xs font-extrabold text-destructive hover:bg-destructive/10"
          onClick={async () => {
            if (
              !confirm(
                "Excluir a sua conta? O perfil e o progresso salvos no servidor serão apagados e não dá para desfazer.",
              )
            )
              return;
            const error = await deleteAccount();
            if (error) return setMsg(error);
            if (confirm("Conta excluída. Apagar também o progresso guardado neste aparelho?"))
              clearAllData();
            nav({ to: "/" });
          }}
        >
          Excluir conta e dados
        </button>
      </div>
      <p className="text-xs text-muted-foreground">
        Ao sair, o progresso continua neste aparelho. Veja a{" "}
        <Link to="/privacidade" className="font-semibold text-primary">
          Política de Privacidade
        </Link>
        .
      </p>
    </section>
  );
}

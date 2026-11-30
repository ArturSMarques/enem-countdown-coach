import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { AvatarPicker } from "@/components/Avatar";
import { Chip, EmptyState, PageHeader, PillTabs } from "@/components/ui-bits";
import { CloudOff } from "lucide-react";
import { PASSWORD_MIN, signUpProblem } from "@/lib/account";
import { sendPasswordReset, signIn, signInWithGoogle, signUp } from "@/lib/account-store";
import { DEFAULT_AVATAR } from "@/lib/avatars";
import { accountsEnabled } from "@/lib/supabase";
import { pageTitle } from "@/lib/brand";

type Mode = "entrar" | "criar" | "senha";

export const Route = createFileRoute("/entrar")({
  validateSearch: (s: Record<string, unknown>): { modo?: Mode | undefined } => ({
    modo: s["modo"] === "criar" || s["modo"] === "senha" ? s["modo"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: pageTitle("Entrar") },
      { name: "description", content: "Entre ou crie sua conta para guardar o progresso." },
    ],
  }),
  component: SignInPage,
});

const input = "mt-1 w-full rounded-xl border-2 border-input bg-background px-3 py-2.5 text-base";

function SignInPage() {
  const { modo } = Route.useSearch();
  const [mode, setMode] = useState<Mode>(modo ?? "entrar");
  // E-mail typed in one form, carried to the next (e.g. "account already exists" → sign in).
  const [email, setEmail] = useState("");
  if (!accountsEnabled)
    return (
      <div className="mx-auto max-w-md">
        <PageHeader title="Conta" />
        <div className="px-5">
          <EmptyState
            icon={CloudOff}
            title="As contas ainda não estão ativadas neste site"
            action={
              <Link to="/" className="btn-3d btn-3d-primary px-4 py-2 text-sm">
                Voltar para o Início
              </Link>
            }
          >
            Tudo continua funcionando, com o seu progresso salvo neste aparelho.
          </EmptyState>
        </div>
      </div>
    );
  return (
    <div className="mx-auto max-w-md">
      <PageHeader
        title={mode === "criar" ? "Criar conta" : mode === "senha" ? "Recuperar senha" : "Entrar"}
        subtitle="Com uma conta, o seu progresso fica guardado e vai junto para outros aparelhos."
      />
      <div className="px-5 pb-10">
        <div className="space-y-4">
          <PillTabs
            label="Entrar ou criar conta"
            value={mode}
            onChange={setMode}
            className="justify-center"
            items={[
              { id: "entrar" as Mode, label: "Entrar" },
              { id: "criar" as Mode, label: "Criar conta" },
            ]}
          />
          {mode === "senha" && (
            <button
              type="button"
              onClick={() => setMode("entrar")}
              className="text-sm font-semibold text-primary"
            >
              ← Voltar para Entrar
            </button>
          )}
          {mode !== "senha" && <GoogleButton />}
          {mode === "entrar" && (
            <SignInForm key={email} initialEmail={email} onForgot={() => setMode("senha")} />
          )}
          {mode === "criar" && (
            <SignUpForm
              onExisting={(e, next) => {
                setEmail(e);
                setMode(next);
              }}
            />
          )}
          {mode === "senha" && <ResetForm key={email} initialEmail={email} />}
        </div>
      </div>
    </div>
  );
}

/** "Continuar com o Google": the Google account confirms the e-mail; the app then asks for the
 * nickname, age and terms once, on the profile page. */
function GoogleButton() {
  const [msg, setMsg] = useState("");
  return (
    <div>
      <button
        type="button"
        onClick={async () => setMsg((await signInWithGoogle()) ?? "")}
        className="btn-3d btn-3d-secondary w-full text-sm text-foreground"
      >
        Continuar com o Google
      </button>
      {msg && (
        <p role="alert" className="mt-1 text-sm text-destructive">
          {msg}
        </p>
      )}
      <p className="mt-4 flex items-center gap-3 text-xs text-muted-foreground before:h-px before:flex-1 before:bg-border after:h-px after:flex-1 after:bg-border">
        ou use e-mail e senha
      </p>
    </div>
  );
}

function SignInForm({ onForgot, initialEmail }: { onForgot: () => void; initialEmail: string }) {
  const nav = useNavigate();
  const [email, setEmail] = useState(initialEmail);
  const [senha, setSenha] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const error = await signIn(email, senha);
        setBusy(false);
        if (error) setMsg(error);
        else nav({ to: "/perfil" });
      }}
    >
      <label className="block text-sm font-semibold">
        E-mail
        <input
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={input}
        />
      </label>
      <label className="block text-sm font-semibold">
        Senha
        <input
          type="password"
          autoComplete="current-password"
          required
          value={senha}
          onChange={(e) => setSenha(e.target.value)}
          className={input}
        />
      </label>
      {msg && (
        <p role="alert" className="text-sm text-destructive">
          {msg}
        </p>
      )}
      <button disabled={busy} className="btn-3d btn-3d-primary w-full disabled:opacity-60">
        {busy ? "Entrando…" : "Entrar"}
      </button>
      <button
        type="button"
        onClick={onForgot}
        className="w-full text-sm font-semibold text-primary"
      >
        Esqueci minha senha
      </button>
    </form>
  );
}

function SignUpForm({
  onExisting,
}: {
  onExisting: (email: string, next: "entrar" | "senha") => void;
}) {
  const [f, setF] = useState({ apelido: "", email: "", senha: "", responsavelEmail: "" });
  const [adulto, setAdulto] = useState<boolean | null>(null);
  const [avatar, setAvatar] = useState(DEFAULT_AVATAR);
  const [aceitou, setAceitou] = useState(false);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState<null | { confirmar: boolean }>(null);
  const [exists, setExists] = useState(false);
  const [busy, setBusy] = useState(false);

  if (done)
    return (
      <div className="space-y-2 text-sm" role="status">
        <p className="font-display text-xl font-extrabold">Conta criada!</p>
        {done.confirmar && (
          <p>
            Enviamos um link para <strong>{f.email}</strong>. Abra o e-mail e confirme para poder
            entrar.
          </p>
        )}
        {adulto === false && (
          <p>
            Também enviamos um e-mail para o seu responsável (<strong>{f.responsavelEmail}</strong>)
            com um link para autorizar. Até lá, o seu progresso continua salvo só neste aparelho.
          </p>
        )}
        {!done.confirmar && (
          <p>
            Você já entrou na conta, e o progresso deste aparelho foi junto.{" "}
            <Link to="/perfil" className="font-semibold text-primary">
              Ver meu perfil
            </Link>
          </p>
        )}
        {(done.confirmar || adulto === false) && (
          <p className="text-muted-foreground">
            Se o e-mail não chegar em alguns minutos, olhe a caixa de spam.
          </p>
        )}
      </div>
    );

  return (
    <form
      className="card-soft space-y-4 p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        const problem = signUpProblem({ ...f, adulto, aceitou });
        if (problem) return setMsg(problem);
        setBusy(true);
        const r = await signUp({ ...f, adulto: adulto!, avatar });
        setBusy(false);
        if (r.error) setMsg(r.error);
        else if (r.exists) setExists(true);
        else setDone({ confirmar: r.needsConfirmation });
      }}
    >
      <label className="block text-sm font-semibold">
        Apelido (aparece no app; não use seu nome completo)
        <input
          autoComplete="nickname"
          value={f.apelido}
          onChange={(e) => setF({ ...f, apelido: e.target.value })}
          className={input}
        />
      </label>
      <div>
        <p className="text-sm font-semibold">Avatar</p>
        <div className="mt-2">
          <AvatarPicker value={avatar} onChange={setAvatar} />
        </div>
      </div>
      <label className="block text-sm font-semibold">
        E-mail
        <input
          type="email"
          autoComplete="email"
          value={f.email}
          onChange={(e) => {
            setF({ ...f, email: e.target.value });
            setExists(false);
          }}
          className={input}
        />
      </label>
      <label className="block text-sm font-semibold">
        Senha (pelo menos {PASSWORD_MIN} caracteres)
        <input
          type="password"
          autoComplete="new-password"
          value={f.senha}
          onChange={(e) => setF({ ...f, senha: e.target.value })}
          className={input}
        />
      </label>
      <fieldset>
        <legend className="text-sm font-semibold">Você tem 18 anos ou mais?</legend>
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
        <label className="block text-sm font-semibold">
          E-mail do seu responsável
          <span className="block text-xs font-normal text-muted-foreground">
            Ele recebe um link para autorizar. Até autorizar, nada do seu progresso vai para o
            servidor e você não aparece em rankings.
          </span>
          <input
            type="email"
            value={f.responsavelEmail}
            onChange={(e) => setF({ ...f, responsavelEmail: e.target.value })}
            className={input}
          />
        </label>
      )}
      <label className="flex items-start gap-3 text-sm">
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
        <p role="alert" className="text-sm text-destructive">
          {msg}
        </p>
      )}
      {exists && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-area-hum/50 bg-area-hum/10 p-3 text-sm"
        >
          <p className="font-semibold">Já existe uma conta com o e-mail {f.email.trim()}.</p>
          <p className="mt-1 text-xs">
            Nenhuma conta nova foi criada e nenhum e-mail foi enviado. Entre com a sua senha ou, se
            não lembrar, peça uma nova. Se você criou a conta com o Google, use "Continuar com o
            Google", lá em cima.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="btn-3d btn-3d-primary px-3 py-1.5 text-xs"
              onClick={() => onExisting(f.email.trim(), "entrar")}
            >
              Entrar
            </button>
            <button
              type="button"
              className="btn-3d btn-3d-secondary px-3 py-1.5 text-xs"
              onClick={() => onExisting(f.email.trim(), "senha")}
            >
              Esqueci minha senha
            </button>
          </div>
        </div>
      )}
      <button disabled={busy} className="btn-3d btn-3d-primary w-full disabled:opacity-60">
        {busy ? "Criando…" : "Criar conta"}
      </button>
      <p className="text-xs text-muted-foreground">
        O progresso que já está neste aparelho vai para a conta no primeiro acesso. Ninguém recomeça
        do zero.
      </p>
    </form>
  );
}

function ResetForm({ initialEmail }: { initialEmail: string }) {
  const [email, setEmail] = useState(initialEmail);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const error = await sendPasswordReset(email);
        setMsg(
          error
            ? { ok: false, text: error }
            : {
                ok: true,
                text: "Se existir uma conta com esse e-mail, enviamos um link para criar uma senha nova.",
              },
        );
      }}
    >
      <label className="block text-sm font-semibold">
        E-mail da conta
        <input
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={input}
        />
      </label>
      {msg && (
        <p
          role={msg.ok ? "status" : "alert"}
          className={`text-sm ${msg.ok ? "" : "text-destructive"}`}
        >
          {msg.text}
        </p>
      )}
      <button className="btn-3d btn-3d-primary w-full">Enviar link</button>
    </form>
  );
}

import { useRouterState } from "@tanstack/react-router";
import { Flag, MessageSquarePlus } from "lucide-react";
import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  FEEDBACK_LABEL,
  FEEDBACK_RULES,
  PAGE_FEEDBACK,
  QUESTION_FEEDBACK,
  sendFeedback,
  type FeedbackType,
} from "@/lib/feedback";
import { accountsEnabled } from "@/lib/supabase";

/**
 * "Reportar erro" (on a question) or "Dar sugestão" (any screen). Sends a short text to the team;
 * with an account the message is linked to it, without one nothing identifies the sender.
 */
export function FeedbackDialog({ questionId }: { questionId?: string }) {
  // Without the server settings there is nowhere to send to: show nothing.
  if (!accountsEnabled) return null;
  return <FeedbackForm questionId={questionId} />;
}

function FeedbackForm({ questionId }: { questionId: string | undefined }) {
  const pagina = useRouterState({ select: (s) => s.location.pathname });
  const kinds = questionId ? QUESTION_FEEDBACK : PAGE_FEEDBACK;
  const [open, setOpen] = useState(false);
  const [tipo, setTipo] = useState<FeedbackType>(kinds[0]!);
  const [texto, setTexto] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  const send = async () => {
    setBusy(true);
    const error = await sendFeedback({ tipo, texto, questao: questionId, pagina });
    setBusy(false);
    if (error) return setMsg({ text: error, ok: false });
    setMsg({ text: "Obrigado! A equipe vai ler a sua mensagem.", ok: true });
    setTexto("");
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setMsg(null);
      }}
    >
      <DialogTrigger asChild>
        {questionId ? (
          <button
            type="button"
            className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <Flag className="h-3.5 w-3.5" aria-hidden /> Reportar erro nesta questão
          </button>
        ) : (
          <button
            type="button"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
          >
            <MessageSquarePlus className="h-4 w-4" aria-hidden /> Dar sugestão ou reportar erro
          </button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogTitle>{questionId ? "Reportar erro na questão" : "Fale com a equipe"}</DialogTitle>
        <DialogDescription>
          Conte o que encontrou. Não escreva dados pessoais (nome, telefone, escola).
        </DialogDescription>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <fieldset>
            <legend className="text-xs font-semibold">Tipo</legend>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {kinds.map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={tipo === k}
                  onClick={() => setTipo(k)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${tipo === k ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}
                >
                  {FEEDBACK_LABEL[k]}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="block text-xs font-semibold">
            Mensagem
            <textarea
              className="mt-1 min-h-28 w-full rounded-xl border bg-background px-3 py-2 text-sm"
              value={texto}
              maxLength={FEEDBACK_RULES.maxText}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={
                questionId
                  ? "Ex.: acho que a resposta certa é a C, porque…"
                  : "Ex.: seria bom se o cronograma…"
              }
            />
            <span className="block text-right font-normal text-muted-foreground">
              {texto.length}/{FEEDBACK_RULES.maxText}
            </span>
          </label>
          {msg && (
            <p
              role={msg.ok ? "status" : "alert"}
              className={`text-xs font-semibold ${msg.ok ? "text-success" : "text-destructive"}`}
            >
              {msg.text}
            </p>
          )}
          <button
            type="submit"
            disabled={busy || texto.trim().length < FEEDBACK_RULES.minText}
            className="w-full rounded-xl bg-primary py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-50"
          >
            {busy ? "Enviando…" : "Enviar"}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

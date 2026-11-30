import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PageHeader } from "@/components/ui-bits";
import { stopReminders } from "@/lib/reminders";
import { pageTitle } from "@/lib/brand";

/**
 * Link at the end of every reminder e-mail. It asks for one click instead of stopping on load,
 * because e-mail services open links on their own to check them.
 */
export const Route = createFileRoute("/descadastrar")({
  validateSearch: (s: Record<string, unknown>): { t?: string } =>
    typeof s["t"] === "string" ? { t: s["t"] } : {},
  head: () => ({
    meta: [{ title: pageTitle("Parar lembretes") }, { name: "robots", content: "noindex" }],
  }),
  component: Unsubscribe,
});

function Unsubscribe() {
  const { t } = Route.useSearch();
  const [status, setStatus] = useState<"idle" | "busy" | "ok" | "invalido" | "erro">("idle");
  const stop = async () => {
    setStatus("busy");
    setStatus(await stopReminders(t ?? ""));
  };
  return (
    <div className="mx-auto max-w-md">
      <PageHeader title="Lembretes por e-mail" />
      <div className="px-5">
        <section className="card-soft space-y-3 p-5 text-sm" aria-live="polite">
          {status === "ok" ? (
            <>
              <p className="font-display text-xl font-extrabold">
                Pronto, os lembretes foram desligados.
              </p>
              <p className="text-muted-foreground">
                Você não vai receber mais lembretes de estudo. Para voltar a receber, ligue de novo
                no{" "}
                <Link to="/perfil" className="font-semibold text-primary">
                  Perfil
                </Link>
                .
              </p>
            </>
          ) : status === "invalido" || !t ? (
            <p>
              Este link não é válido ou já foi usado de outro jeito. Você também pode desligar os
              lembretes no{" "}
              <Link to="/perfil" className="font-semibold text-primary">
                Perfil
              </Link>
              .
            </p>
          ) : (
            <>
              <p>Quer parar de receber os lembretes de estudo por e-mail?</p>
              <button
                type="button"
                onClick={() => void stop()}
                disabled={status === "busy"}
                className="btn-3d btn-3d-primary w-full disabled:opacity-60"
              >
                {status === "busy" ? "Desligando…" : "Parar os lembretes"}
              </button>
              {status === "erro" && (
                <p role="alert" className="text-xs font-semibold text-destructive">
                  Não foi possível agora. Confira a internet e tente de novo.
                </p>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}

import { useEffect, useState } from "react";
import { btnClass, Feedback, primaryBtnClass } from "@/components/school-bits";
import { canSync } from "@/lib/account";
import { useAccount } from "@/lib/account-store";
import {
  DAY_LABEL,
  daysText,
  defaultReminder,
  myReminder,
  reminderTimes,
  saveReminder,
  testReminder,
  type Reminder,
} from "@/lib/reminders";
import { useAppState } from "@/lib/store";

type Msg = { text: string; ok: boolean } | null;

/** "Lembretes por e-mail" on the profile: on/off, time, days and a test e-mail. */
export function ReminderSettings() {
  const a = useAccount();
  const { state } = useAppState();
  const allowed = a.status === "student" && canSync(a.profile);
  const [saved, setSaved] = useState<Reminder | null | undefined>(undefined);
  const [r, setR] = useState<Reminder>(() => defaultReminder(state.config?.shifts));
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!allowed) return;
    void myReminder().then(({ reminder }) => {
      setSaved(reminder);
      if (reminder) setR(reminder);
    });
  }, [allowed]);
  // Nothing saved yet: suggest the start of the first shift of the plan (once the plan has loaded).
  const shiftsKey = state.config?.shifts?.join(",") ?? "";
  useEffect(() => {
    if (saved === null) setR(defaultReminder(state.config?.shifts));
  }, [saved, shiftsKey]); // eslint-disable-line react-hooks/exhaustive-deps

  if (a.status !== "student") return null;

  const save = async (next: Reminder) => {
    setBusy(true);
    const error = await saveReminder(next);
    setBusy(false);
    if (error) return setMsg({ text: error, ok: false });
    setSaved(next);
    setR(next);
    setMsg({
      text: next.ativo
        ? `Pronto: lembrete às ${next.hora}, ${daysText(next.dias)}.`
        : "Lembretes desligados.",
      ok: true,
    });
  };
  const test = async () => {
    setBusy(true);
    const error = await testReminder();
    setBusy(false);
    setMsg(
      error
        ? { text: error, ok: false }
        : { text: "Enviamos um lembrete de teste. Veja o seu e-mail (e o spam).", ok: true },
    );
  };
  const toggleDay = (d: number) =>
    setR({ ...r, dias: r.dias.includes(d) ? r.dias.filter((x) => x !== d) : [...r.dias, d] });
  const changed = JSON.stringify(saved) !== JSON.stringify({ ...r, dias: [...r.dias].sort() });

  return (
    <section className="card-soft p-4 text-sm" aria-labelledby="lembretes">
      <h2 id="lembretes" className="font-display text-lg font-extrabold">
        Lembretes por e-mail
      </h2>
      {!allowed ? (
        <p className="mt-1 text-xs text-muted-foreground">
          Ficam disponíveis depois que o seu responsável autorizar a conta.
        </p>
      ) : saved === undefined ? (
        <p className="mt-1 text-xs text-muted-foreground">Carregando…</p>
      ) : (
        <>
          <p className="mt-1 text-xs text-muted-foreground">
            Um e-mail curto no horário que você escolher, com o plano do dia
            {a.session?.user.email ? ` (para ${a.session.user.email})` : ""}. Se o plano do dia já
            estiver concluído, o lembrete não é enviado. Todo e-mail tem um link para parar.
          </p>
          <label className="mt-3 flex items-center gap-2 font-semibold">
            <input
              type="checkbox"
              className="h-4 w-4 accent-primary"
              checked={r.ativo}
              onChange={(e) => setR({ ...r, ativo: e.target.checked })}
            />
            Receber lembretes
          </label>
          <div className={`mt-3 space-y-3 ${r.ativo ? "" : "opacity-50"}`}>
            <label className="block text-xs font-semibold">
              Horário
              <select
                className="mt-1 block rounded-xl border bg-background px-3 py-2 text-sm"
                value={r.hora}
                disabled={!r.ativo}
                onChange={(e) => setR({ ...r, hora: e.target.value })}
              >
                {reminderTimes().map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </label>
            <fieldset disabled={!r.ativo}>
              <legend className="text-xs font-semibold">Dias</legend>
              <div className="mt-1 flex flex-wrap gap-1.5">
                {DAY_LABEL.map((label, d) => (
                  <button
                    key={label}
                    type="button"
                    aria-pressed={r.dias.includes(d)}
                    onClick={() => toggleDay(d)}
                    className={`h-9 w-11 rounded-full border text-xs font-bold ${r.dias.includes(d) ? "border-primary bg-primary text-primary-foreground" : "bg-card"}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              className={primaryBtnClass}
              disabled={busy || (!changed && saved !== null)}
              onClick={() => void save({ ...r, dias: [...r.dias].sort() })}
            >
              Salvar
            </button>
            {saved && (
              <button
                type="button"
                className={btnClass}
                disabled={busy}
                onClick={() => void test()}
              >
                Enviar um teste agora
              </button>
            )}
          </div>
        </>
      )}
      <Feedback msg={msg} />
    </section>
  );
}

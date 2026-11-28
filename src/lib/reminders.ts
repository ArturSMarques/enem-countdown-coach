import type { Shift } from "./planner";
import { rpcErrorText } from "./school";
import { supabase } from "./supabase";

/**
 * Study reminders by e-mail (phase 14). Saved in the account (table lembretes); the server sends
 * them every 15 minutes through Resend (supabase/migrations/0005_feedback_lembretes.sql and
 * supabase/lembretes-agendar.sql). Every e-mail has a link to stop them without signing in.
 */
export const REMINDER_RULES = { first: "06:00", last: "22:45", stepMinutes: 15 };

/** 0 = Sunday, as in the database (extract(dow ...)). */
export const DAY_LABEL = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export type Reminder = { ativo: boolean; hora: string; dias: number[] };

const toMinutes = (h: string) => Number(h.slice(0, 2)) * 60 + Number(h.slice(3, 5));
const fromMinutes = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Every time the student can choose: 06:00, 06:15, … 22:45. */
export function reminderTimes(): string[] {
  const out: string[] = [];
  for (
    let m = toMinutes(REMINDER_RULES.first);
    m <= toMinutes(REMINDER_RULES.last);
    m += REMINDER_RULES.stepMinutes
  )
    out.push(fromMinutes(m));
  return out;
}

const SHIFT_TIME: Record<Shift, string> = { manha: "07:00", tarde: "13:30", noite: "19:00" };

/** First suggestion: the start of the first shift chosen in the plan, Monday to Saturday. */
export function defaultReminder(shifts: Shift[] | undefined): Reminder {
  const first = (["manha", "tarde", "noite"] as Shift[]).find((s) => shifts?.includes(s));
  return { ativo: true, hora: SHIFT_TIME[first ?? "noite"], dias: [1, 2, 3, 4, 5, 6] };
}

export function reminderProblem(r: Pick<Reminder, "hora" | "dias">): string | null {
  if (!reminderTimes().includes(r.hora))
    return "Escolha um horário entre 06:00 e 22:45, de 15 em 15 minutos.";
  if (!r.dias.length) return "Escolha pelo menos um dia.";
  if (r.dias.some((d) => !Number.isInteger(d) || d < 0 || d > 6)) return "Dia inválido.";
  return null;
}

/** "Seg a Sex", "Todos os dias", "Seg, Qua e Sex". */
export function daysText(dias: number[]): string {
  const d = [...new Set(dias)].sort((a, b) => a - b);
  if (d.length === 7) return "todos os dias";
  const run = d.length > 2 && d.every((x, i) => i === 0 || x === d[i - 1]! + 1);
  if (run) return `${DAY_LABEL[d[0]!]} a ${DAY_LABEL[d[d.length - 1]!]}`;
  const names = d.map((x) => DAY_LABEL[x]!);
  return names.length > 1
    ? `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`
    : names.join("");
}

export async function myReminder(): Promise<{ reminder: Reminder | null; error: string | null }> {
  const sb = supabase();
  if (!sb) return { reminder: null, error: null };
  const { data, error } = await sb.rpc("meu_lembrete");
  const row = Array.isArray(data)
    ? (data[0] as { ativo?: unknown; hora?: unknown; dias?: unknown } | undefined)
    : undefined;
  if (error || !row) return { reminder: null, error: rpcErrorText(error) };
  return {
    reminder: {
      ativo: row.ativo === true,
      hora: typeof row.hora === "string" ? row.hora : "19:00",
      dias: Array.isArray(row.dias) ? row.dias.map(Number) : [],
    },
    error: null,
  };
}

export async function saveReminder(r: Reminder): Promise<string | null> {
  const problem = reminderProblem(r);
  if (problem) return problem;
  const sb = supabase();
  if (!sb) return "As contas ainda não estão ativadas neste site.";
  const { error } = await sb.rpc("salvar_lembrete", {
    p_ativo: r.ativo,
    p_hora: r.hora,
    p_dias: r.dias,
  });
  return rpcErrorText(error);
}

export async function testReminder(): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "As contas ainda não estão ativadas neste site.";
  const { error } = await sb.rpc("testar_meu_lembrete");
  return rpcErrorText(error);
}

/** The link in the e-mail: stops the reminders, no sign-in needed. */
export async function stopReminders(token: string): Promise<"ok" | "invalido" | "erro"> {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return "invalido";
  const sb = supabase();
  if (!sb) return "erro";
  const { data, error } = await sb.rpc("parar_lembretes", { p_token: token });
  if (error) return "erro";
  return data === true ? "ok" : "invalido";
}

import { rpcErrorText } from "./school";
import { supabase } from "./supabase";

/**
 * "Reportar erro" and "Dar sugestão" (phase 14). Anyone can send, with or without an account; the
 * server (supabase/migrations/0005_feedback_lembretes.sql, enviar_feedback) checks the size and the
 * hourly limits again. Only administrators read the list (/admin → Feedback).
 */
export type FeedbackType = "gabarito" | "enunciado" | "explicacao" | "sugestao" | "outro";

export const FEEDBACK_LABEL: Record<FeedbackType, string> = {
  gabarito: "Gabarito errado",
  enunciado: "Enunciado confuso",
  explicacao: "Explicação errada",
  sugestao: "Sugestão",
  outro: "Outro problema",
};

/** Kinds offered on a question, and on any screen. */
export const QUESTION_FEEDBACK: FeedbackType[] = ["gabarito", "enunciado", "explicacao", "outro"];
export const PAGE_FEEDBACK: FeedbackType[] = ["sugestao", "outro"];

/** Same numbers as the SQL (a test compares them). */
export const FEEDBACK_RULES = { minText: 3, maxText: 1000, perAccountHour: 10, anonHour: 60 };

export function feedbackProblem(texto: string): string | null {
  const t = texto.trim();
  if (t.length < FEEDBACK_RULES.minText) return "Escreva um pouco mais (pelo menos 3 letras).";
  if (t.length > FEEDBACK_RULES.maxText)
    return `O texto pode ter até ${FEEDBACK_RULES.maxText} caracteres.`;
  return null;
}

export async function sendFeedback(input: {
  tipo: FeedbackType;
  texto: string;
  questao?: string | undefined;
  pagina?: string | undefined;
}): Promise<string | null> {
  const problem = feedbackProblem(input.texto);
  if (problem) return problem;
  const sb = supabase();
  if (!sb) return "O envio de mensagens ainda não está ativado neste site.";
  const { error } = await sb.rpc("enviar_feedback", {
    p_tipo: input.tipo,
    p_questao: input.questao ?? null,
    p_pagina: input.pagina ?? null,
    p_texto: input.texto.trim(),
  });
  return rpcErrorText(error);
}

// ---------- team (admin) ----------

export type FeedbackRow = {
  id: number;
  tipo: FeedbackType;
  questao: string | null;
  pagina: string | null;
  texto: string;
  criado_em: string;
  apelido: string | null;
  resolvido: boolean;
  resolvido_em: string | null;
  nota: string | null;
};

export async function adminFeedback(
  resolvidos: boolean,
): Promise<{ rows: FeedbackRow[]; error: string | null }> {
  const sb = supabase();
  if (!sb) return { rows: [], error: "As contas ainda não estão ativadas neste site." };
  const { data, error } = await sb.rpc("admin_feedback", { p_resolvidos: resolvidos });
  return { rows: (data as FeedbackRow[] | null) ?? [], error: rpcErrorText(error) };
}

export async function resolveFeedback(
  id: number,
  resolvido: boolean,
  nota: string,
): Promise<string | null> {
  const sb = supabase();
  if (!sb) return "As contas ainda não estão ativadas neste site.";
  const { error } = await sb.rpc("admin_resolver_feedback", {
    p_id: id,
    p_resolvido: resolvido,
    p_nota: nota,
  });
  return rpcErrorText(error);
}

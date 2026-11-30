import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTACT_EMAIL } from "@/lib/legal";
import {
  FEEDBACK_LABEL,
  FEEDBACK_RULES,
  feedbackProblem,
  PAGE_FEEDBACK,
  QUESTION_FEEDBACK,
} from "@/lib/feedback";
import {
  daysText,
  defaultReminder,
  REMINDER_RULES,
  reminderProblem,
  reminderTimes,
} from "@/lib/reminders";

const SQL = readFileSync("supabase/migrations/0005_feedback_lembretes.sql", "utf8");
const SCHEDULE = readFileSync("supabase/lembretes-agendar.sql", "utf8");
const CONTACT_SQL = readFileSync("supabase/migrations/0006_contato.sql", "utf8");

describe("SQL 0005: mesmas regras do app", () => {
  it("feedback: tamanho e limites por hora", () => {
    expect(SQL).toContain(`max_por_conta_hora constant int := ${FEEDBACK_RULES.perAccountHour};`);
    expect(SQL).toContain(`max_sem_conta_hora constant int := ${FEEDBACK_RULES.anonHour};`);
    expect(SQL).toContain(
      `check (char_length(texto) between ${FEEDBACK_RULES.minText} and ${FEEDBACK_RULES.maxText})`,
    );
    const tipos = /tipo in \(([^)]+)\)/.exec(SQL)![1]!.replace(/'/g, "").split(/,\s*/);
    expect(tipos.sort()).toEqual(Object.keys(FEEDBACK_LABEL).sort());
    expect([...QUESTION_FEEDBACK, ...PAGE_FEEDBACK].every((t) => tipos.includes(t))).toBe(true);
  });

  it("lembretes: faixa de horário, passo e agendamento", () => {
    expect(SQL).toContain(
      `hora between time '${REMINDER_RULES.first}' and time '${REMINDER_RULES.last}'`,
    );
    expect(SQL).toContain(`% ${REMINDER_RULES.stepMinutes} = 0`);
    expect(SCHEDULE).toContain(`'*/${REMINDER_RULES.stepMinutes} * * * *'`);
    expect(SCHEDULE).toContain("select public.enviar_lembretes()");
  });

  it("acesso: só o envio de feedback e o link de parar são abertos a visitantes", () => {
    expect(SQL).toContain(
      "grant execute on function public.enviar_feedback(text, text, text, text) to anon, authenticated;",
    );
    expect(SQL).toContain(
      "grant execute on function public.parar_lembretes(uuid) to anon, authenticated;",
    );
    const anonGrants = [
      ...SQL.matchAll(/grant execute on function public\.(\w+)\([^)]*\) to anon/g),
    ].map((m) => m[1]);
    expect(anonGrants.sort()).toEqual(["enviar_feedback", "parar_lembretes"]);
    for (const t of ["feedback", "lembretes"])
      expect(SQL).toContain(`revoke all on public.${t} from anon, authenticated;`);
    // Envio e conteúdo são internos: ninguém dispara lembretes para os outros pelo app.
    for (const fn of [
      "lembrete_site()",
      "lembrete_conteudo(text, int, int, int, uuid)",
      "enviar_um_lembrete(uuid)",
      "enviar_lembretes()",
    ])
      expect(SQL).toContain(
        `revoke all on function public.${fn} from public, anon, authenticated;`,
      );
    expect(SQL.slice(SQL.indexOf("function public.admin_feedback")).slice(0, 600)).toContain(
      "public.tem_papel('admin')",
    );
  });

  it("a chave do Resend fica no Vault, nunca no código", () => {
    expect(SQL).toContain("from vault.decrypted_secrets where name = 'resend_lembretes'");
    expect(SQL).not.toMatch(/re_[A-Za-z0-9]{8,}/);
    expect(SCHEDULE).not.toMatch(/re_[A-Za-z0-9]{8,}/);
  });

  it("todo lembrete tem link para parar, e só menores autorizados recebem", () => {
    expect(SQL).toContain("'/descadastrar?t='");
    expect(SQL).toContain("'List-Unsubscribe'");
    const envio = SQL.slice(SQL.indexOf("function public.enviar_lembretes"));
    expect(envio.slice(0, 1500)).toContain("(p.adulto or p.consentimento_em is not null)");
    const salvar = SQL.slice(SQL.indexOf("function public.salvar_lembrete"));
    expect(salvar.slice(0, 600)).toContain("public.pode_sincronizar()");
    const revogar = SQL.slice(SQL.indexOf("function public.revogar_autorizacao"));
    expect(revogar).toContain("delete from public.lembretes where user_id = p_aluno;");
  });
});

describe("feedback", () => {
  it("confere o tamanho do texto", () => {
    expect(feedbackProblem("ok")).toMatch(/pelo menos 3/);
    expect(feedbackProblem("   abc   ")).toBeNull();
    expect(feedbackProblem("a".repeat(1001))).toMatch(/até 1000/);
  });
});

describe("lembretes", () => {
  it("horários de 15 em 15 minutos, das 06:00 às 22:45", () => {
    const t = reminderTimes();
    expect(t[0]).toBe("06:00");
    expect(t[1]).toBe("06:15");
    expect(t[t.length - 1]).toBe("22:45");
    expect(t).toHaveLength(68);
  });

  it("sugere o horário do primeiro turno do plano", () => {
    expect(defaultReminder(["manha", "noite"]).hora).toBe("07:00");
    expect(defaultReminder(["tarde"]).hora).toBe("13:30");
    expect(defaultReminder(undefined).hora).toBe("19:00");
    expect(defaultReminder(["noite"]).dias).toEqual([1, 2, 3, 4, 5, 6]);
    for (const s of ["manha", "tarde", "noite"] as const)
      expect(reminderTimes()).toContain(defaultReminder([s]).hora);
  });

  it("recusa horário fora da lista e dias vazios ou inválidos", () => {
    expect(reminderProblem({ hora: "19:00", dias: [1] })).toBeNull();
    expect(reminderProblem({ hora: "19:10", dias: [1] })).toMatch(/15 em 15/);
    expect(reminderProblem({ hora: "23:00", dias: [1] })).toMatch(/22:45/);
    expect(reminderProblem({ hora: "19:00", dias: [] })).toMatch(/pelo menos um dia/);
    expect(reminderProblem({ hora: "19:00", dias: [7] })).toMatch(/inválido/);
  });

  it("descreve os dias em português", () => {
    expect(daysText([1, 2, 3, 4, 5])).toBe("Seg a Sex");
    expect(daysText([0, 1, 2, 3, 4, 5, 6])).toBe("todos os dias");
    expect(daysText([5, 1, 3])).toBe("Seg, Qua e Sex");
    expect(daysText([6])).toBe("Sáb");
    expect(daysText([1, 2])).toBe("Seg e Ter");
  });
});

describe("SQL 0006: contato nos lembretes", () => {
  it("usa o mesmo e-mail de contato do app", () => {
    expect(CONTACT_SQL).toContain(`select '${CONTACT_EMAIL}'`);
    expect(CONTACT_SQL).toContain("Dúvidas: ");
  });
});

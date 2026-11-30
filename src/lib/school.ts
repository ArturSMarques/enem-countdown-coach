import type { PostgrestError } from "@supabase/supabase-js";
import { refreshRoles } from "./account-store";
import type { LessonLevel } from "./lessons";
import { refreshLessons } from "./lessons-store";
import { parseSummary, type StudySummary } from "./summary-format";
import { supabase } from "./supabase";

/**
 * Teachers, classes and lesson curation (phase 13). Every call goes through the functions in
 * supabase/migrations/0004_professores.sql, which check the role and the owner of each class.
 * Each action returns an error text in Portuguese, or null when it worked.
 */
export type Role = "admin" | "professor" | "curador";
export const ROLE_LABEL: Record<Role, string> = {
  admin: "Administrador",
  professor: "Professor",
  curador: "Curador de aulas",
};
export const ROLES: Role[] = ["professor", "curador", "admin"];

/** What the teacher of a class sees (shown to the student before joining, and in the terms). */
export const TEACHER_SEES = [
  "seu apelido e avatar",
  "quando você estudou pela última vez, dias estudados e minutos de estudo",
  "quantas questões respondeu e a porcentagem de acerto",
  "o desempenho por área (o pentágono) e os tópicos com erros recentes",
];
export const TEACHER_NEVER_SEES =
  "Ninguém na turma vê o seu e-mail, as suas respostas uma a uma, o seu plano, as suas metas nem os seus links.";

/** Class codes: 6 characters without the ones that look alike (0/O, 1/I/L). */
export const CLASS_CODE = /^[A-HJKMNP-Z2-9]{6}$/;
export const normalizeCode = (c: string) => c.trim().toUpperCase().replace(/\s+/g, "");

type Result = string | null;
const off = "As contas ainda não estão ativadas neste site.";

/** Messages raised by our SQL functions are already in plain Portuguese; others are not shown. */
export function rpcErrorText(error: Pick<PostgrestError, "code" | "message"> | null): Result {
  if (!error) return null;
  if (error.code === "P0001" && error.message) return error.message;
  if (error.code === "PGRST202" || error.message?.includes("Could not find the function"))
    return "Esta parte ainda não foi ativada no servidor (falta rodar o SQL no Supabase).";
  return "Não foi possível concluir agora. Confira a internet e tente de novo.";
}

async function call<T>(
  fn: string,
  args?: Record<string, unknown>,
): Promise<{ data: T | null; error: Result }> {
  const sb = supabase();
  if (!sb) return { data: null, error: off };
  const { data, error } = await sb.rpc(fn, args);
  return { data: (data as T) ?? null, error: rpcErrorText(error) };
}

// ---------- public name (teacher, curator, admin) ----------

export async function setPublicName(nome: string): Promise<Result> {
  const { error } = await call("definir_nome_publico", { p_nome: nome });
  if (!error) await refreshRoles();
  return error;
}

// ---------- admin ----------

export type AdminRow = {
  user_id: string;
  apelido: string;
  avatar: string;
  adulto: boolean;
  papeis: Role[];
  nome_publico: string | null;
};

export async function adminSearch(term: string): Promise<{ rows: AdminRow[]; error: Result }> {
  const { data, error } = await call<AdminRow[]>("admin_buscar", { p_termo: term });
  return { rows: data ?? [], error };
}

export async function adminSetRole(user: string, role: Role, on: boolean): Promise<Result> {
  const { error } = await call("admin_definir_papel", {
    p_usuario: user,
    p_papel: role,
    p_ativo: on,
  });
  if (!error) await refreshRoles();
  return error;
}

// ---------- classes: teacher ----------

export type TeacherClass = {
  id: string;
  nome: string;
  codigo: string;
  alunos: number;
  criada_em: string;
};

export async function teacherClasses(): Promise<{ rows: TeacherClass[]; error: Result }> {
  const { data, error } = await call<TeacherClass[]>("turmas_do_professor");
  return { rows: (data ?? []).map((t) => ({ ...t, alunos: Number(t.alunos) || 0 })), error };
}

export async function createClass(nome: string): Promise<Result> {
  return (await call("criar_turma", { p_nome: nome })).error;
}
export async function renameClass(id: string, nome: string): Promise<Result> {
  return (await call("renomear_turma", { p_turma: id, p_nome: nome })).error;
}
export async function newClassCode(id: string): Promise<Result> {
  return (await call("trocar_codigo_turma", { p_turma: id })).error;
}
export async function deleteClass(id: string): Promise<Result> {
  return (await call("excluir_turma", { p_turma: id })).error;
}

export type ClassStudent = {
  aluno_id: string;
  apelido: string;
  avatar: string;
  entrou_em: string;
  resumo: StudySummary | null;
  resumo_em: string | null;
};

export async function classStudents(id: string): Promise<{ rows: ClassStudent[]; error: Result }> {
  const { data, error } = await call<(Omit<ClassStudent, "resumo"> & { resumo: unknown })[]>(
    "alunos_da_turma",
    { p_turma: id },
  );
  return {
    rows: (data ?? []).map((r) => ({ ...r, resumo: parseSummary(r.resumo) })),
    error,
  };
}

export async function removeStudent(turma: string, aluno: string): Promise<Result> {
  return (await call("remover_aluno", { p_turma: turma, p_aluno: aluno })).error;
}

// ---------- classes: student ----------

export type ClassPreview = { nome: string; professor: string };

export async function previewClass(
  code: string,
): Promise<{ turma: ClassPreview | null; error: Result }> {
  const c = normalizeCode(code);
  if (!CLASS_CODE.test(c))
    return { turma: null, error: "O código tem 6 letras e números. Confira com o professor." };
  const { data, error } = await call<ClassPreview[]>("ver_turma", { p_codigo: c });
  if (error) return { turma: null, error };
  return data?.[0]
    ? { turma: data[0], error: null }
    : { turma: null, error: "Código não encontrado. Confira com o professor." };
}

export async function joinClass(code: string): Promise<Result> {
  return (await call("entrar_na_turma", { p_codigo: normalizeCode(code) })).error;
}

export type StudentClass = { id: string; nome: string; professor: string; entrou_em: string };

export async function myClasses(): Promise<{ rows: StudentClass[]; error: Result }> {
  const { data, error } = await call<StudentClass[]>("turmas_do_aluno");
  return { rows: data ?? [], error };
}

export async function leaveClass(id: string): Promise<Result> {
  return (await call("sair_da_turma", { p_turma: id })).error;
}

// ---------- lesson curation ----------

export type CurationStatus = "candidata" | "aprovada" | "recusada";
export type CurationRow = {
  id: string;
  topico: string;
  nivel: LessonLevel;
  video_id: string;
  titulo: string;
  canal: string;
  duracao: string | null;
  status: CurationStatus;
  ordem: number;
  recomendada: boolean;
  origem: "api" | "link";
  aprovada_por_nome: string | null;
  aprovada_em: string | null;
};

export async function curationList(
  topico: string | null,
): Promise<{ rows: CurationRow[]; error: Result }> {
  const { data, error } = await call<CurationRow[]>("curadoria_listar", { p_topico: topico });
  return { rows: data ?? [], error };
}

/** After any change, the students' copy of the approved lessons is refreshed too. */
async function changed(error: Result): Promise<Result> {
  if (!error) await refreshLessons();
  return error;
}

export async function curationAdd(input: {
  topico: string;
  nivel: LessonLevel;
  videoId: string;
  titulo: string;
  canal: string;
  duracao: string;
  aprovar: boolean;
}): Promise<Result> {
  const { error } = await call("curadoria_adicionar", {
    p_topico: input.topico,
    p_nivel: input.nivel,
    p_video: input.videoId,
    p_titulo: input.titulo,
    p_canal: input.canal,
    p_duracao: input.duracao,
    p_aprovar: input.aprovar,
  });
  return changed(error);
}

export async function curationDecide(id: string, status: CurationStatus): Promise<Result> {
  return changed((await call("curadoria_decidir", { p_aula: id, p_status: status })).error);
}
export async function curationLevel(id: string, nivel: LessonLevel): Promise<Result> {
  return changed((await call("curadoria_nivel", { p_aula: id, p_nivel: nivel })).error);
}
export async function curationMove(id: string, delta: -1 | 1): Promise<Result> {
  return changed((await call("curadoria_mover", { p_aula: id, p_delta: delta })).error);
}
export async function curationRecommend(id: string): Promise<Result> {
  return changed((await call("curadoria_recomendar", { p_aula: id })).error);
}

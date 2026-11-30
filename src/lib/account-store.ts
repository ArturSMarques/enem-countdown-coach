import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { authErrorText, canSync, isExistingAccount, type Profile } from "./account";
import { TERMS_VERSION } from "./legal";
import { mergeStates } from "./merge-state";
import { todayISO } from "./planner";
import type { Period } from "./ranking-config";
import { answerBatches, parseRanking, type RankingRow } from "./ranking";
import {
  currentState,
  migrate,
  onAnswers,
  onStateChange,
  replaceState,
  type AnswerEvent,
  type State,
} from "./store";
import { accountsEnabled, siteURL, supabase } from "./supabase";

/**
 * Account state in the browser: session, profile and saving the progress to the account.
 * "student": a student account (has a profile). "no-profile": signed in without a profile yet —
 * a student who came with Google and still has to complete the sign-up, or a guardian who came
 * through the authorization link. Previously named "guardian".
 * link (no profile). Saving runs only for adults or authorized minors (also enforced by the
 * database rules in supabase/migrations/0001_contas.sql).
 */
export type AccountStatus = "off" | "loading" | "signed-out" | "student" | "no-profile";
export type SyncStatus = "idle" | "saving" | "saved" | "blocked" | "error";
export type AccountState = {
  status: AccountStatus;
  session: Session | null;
  profile: Profile | null;
  sync: SyncStatus;
  lastSync: number | null;
  /** Points the server gave to the last answers sent to the ranking. */
  lastPoints: { pontos: number; at: number } | null;
  /** Roles given by an administrator (phase 13) and the name students see. */
  roles: ("admin" | "professor" | "curador")[];
  publicName: string | null;
};

const INITIAL: AccountState = {
  status: accountsEnabled ? "loading" : "off",
  session: null,
  profile: null,
  sync: "idle",
  lastSync: null,
  lastPoints: null,
  roles: [],
  publicName: null,
};
const SERVER: AccountState = { ...INITIAL, status: "off" };
let acc = INITIAL;
const listeners = new Set<() => void>();
const set = (patch: Partial<AccountState>) => {
  acc = { ...acc, ...patch };
  listeners.forEach((l) => l());
};

export function useAccount(): AccountState {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => acc,
    () => SERVER,
  );
}

const PROFILE_FIELDS = "id, apelido, avatar, adulto, responsavel_email, consentimento_em";
const SAVE_DELAY_MS = 4000;
let started = false;
let stopSaving: (() => void) | null = null;
let applying = false;

/** Starts listening to the login state (called once, in the root of the app). */
export function startAccount() {
  const sb = supabase();
  if (!sb || started) return;
  started = true;
  onAnswers((list) => void sendAnswers(list));
  void sb.auth.getSession().then(({ data }) => handleSession(sb, data.session));
  // Supabase recommends not awaiting its own calls inside this callback.
  sb.auth.onAuthStateChange((_event, session) => {
    setTimeout(() => void handleSession(sb, session), 0);
  });
}

async function handleSession(sb: SupabaseClient, session: Session | null) {
  if (!session) {
    stopSaving?.();
    stopSaving = null;
    set({
      status: "signed-out",
      session: null,
      profile: null,
      sync: "idle",
      roles: [],
      publicName: null,
    });
    return;
  }
  set({ session });
  const { data } = await sb
    .from("profiles")
    .select(PROFILE_FIELDS)
    .eq("id", session.user.id)
    .maybeSingle();
  if (!data) {
    set({ status: "no-profile", profile: null, sync: "idle" });
    return;
  }
  set({ status: "student", profile: data as Profile });
  void refreshRoles();
  await syncNow();
}

/**
 * Roles and public name (supabase/migrations/0004_professores.sql). Without that SQL, or offline,
 * the account simply has no roles.
 */
export async function refreshRoles(): Promise<void> {
  const sb = supabase();
  if (!sb || !acc.session) return;
  const { data, error } = await sb.rpc("meus_papeis");
  const row = Array.isArray(data)
    ? (data[0] as { papeis?: unknown; nome_publico?: unknown } | undefined)
    : undefined;
  if (error || !row) return;
  const roles = (Array.isArray(row.papeis) ? row.papeis : []).filter(
    (r): r is AccountState["roles"][number] =>
      r === "admin" || r === "professor" || r === "curador",
  );
  set({ roles, publicName: typeof row.nome_publico === "string" ? row.nome_publico : null });
}

/** Joins this device's progress with the account's and saves the result in both places. */
export async function syncNow(): Promise<void> {
  const sb = supabase();
  const { session, profile } = acc;
  if (!sb || !session || !profile) return;
  if (!canSync(profile)) {
    set({ sync: "blocked" });
    return;
  }
  set({ sync: "saving" });
  const { data, error } = await sb
    .from("progress")
    .select("state")
    .eq("user_id", session.user.id)
    .maybeSingle();
  if (error) {
    set({ sync: "error" });
    return;
  }
  let merged: State = currentState();
  if (data?.state) merged = mergeStates(merged, migrate(data.state, todayISO()));
  applying = true;
  replaceState(merged);
  applying = false;
  await upload(merged);
  if (!stopSaving) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const stop = onStateChange(() => {
      if (applying) return;
      clearTimeout(timer);
      timer = setTimeout(() => void upload(currentState()), SAVE_DELAY_MS);
    });
    stopSaving = () => {
      clearTimeout(timer);
      stop();
    };
  }
}

async function upload(state: State) {
  const sb = supabase();
  const { session, profile } = acc;
  if (!sb || !session || !canSync(profile)) return;
  set({ sync: "saving" });
  const { error } = await sb.from("progress").upsert({
    user_id: session.user.id,
    state,
    atualizado_em: new Date().toISOString(),
  });
  set(error ? { sync: "error" } : { sync: "saved", lastSync: Date.now() });
  if (!error) void uploadSummary(state);
}

/**
 * The study summary that the teacher of the student's classes sees (phase 13). Computed here, on
 * the student's device, from the progress that is already saved in the account. A failure (SQL 0004
 * not applied yet, or offline) is ignored: the progress itself was saved.
 */
async function uploadSummary(state: State) {
  const sb = supabase();
  const { session, profile } = acc;
  if (!sb || !session || !canSync(profile)) return;
  // Loaded only here: the summary needs the topic contents, which pages without them shouldn't
  // download just because the account module is part of every page.
  const { studySummary } = await import("./study-summary");
  await sb.from("resumos").upsert({
    user_id: session.user.id,
    resumo: studySummary(state, todayISO()),
    atualizado_em: new Date().toISOString(),
  });
}

/**
 * Shared ranking (phase 12): sends new answers to the server, which checks the answer key and
 * computes the points (supabase/migrations/0003_ranking.sql). Only for adults or authorized minors.
 * Without internet the answer stays only on the device and gives no ranking points.
 */
async function sendAnswers(list: AnswerEvent[]) {
  const sb = supabase();
  if (!sb || acc.status !== "student" || !canSync(acc.profile)) return;
  for (const batch of answerBatches(list)) {
    const { data, error } = await sb.rpc("registrar_respostas", { p_respostas: batch });
    if (error) return;
    const pontos = Number((data as { pontos?: unknown } | null)?.pontos);
    if (Number.isFinite(pontos)) set({ lastPoints: { pontos, at: Date.now() } });
  }
}

export type MyPoints = {
  semana: number;
  mes: number;
  geral: number;
  aparece: boolean;
  sinalizado: boolean;
};

/** The ranking for a period, or null when it cannot be read (offline, or SQL 0003 not applied). */
export async function fetchRanking(period: Period): Promise<RankingRow[] | null> {
  const sb = supabase();
  if (!sb || !acc.session) return null;
  const { data, error } = await sb.rpc("ranking", { p_periodo: period });
  return error ? null : parseRanking(data);
}

export async function fetchMyPoints(): Promise<MyPoints | null> {
  const sb = supabase();
  if (!sb || !acc.session) return null;
  const { data, error } = await sb.rpc("minha_pontuacao");
  const row = Array.isArray(data)
    ? (data[0] as Partial<Record<keyof MyPoints, unknown>> | undefined)
    : undefined;
  if (error || !row) return null;
  return {
    semana: Number(row.semana) || 0,
    mes: Number(row.mes) || 0,
    geral: Number(row.geral) || 0,
    aparece: row.aparece !== false,
    sinalizado: row.sinalizado === true,
  };
}

export async function setShowInRanking(show: boolean): Promise<Result> {
  const sb = supabase();
  if (!sb || !acc.session) return off;
  const { error } = await sb.rpc("aparecer_no_ranking", { p_aparecer: show });
  return error ? "Não foi possível salvar. Tente de novo." : null;
}

export async function refreshProfile() {
  const sb = supabase();
  if (!sb || !acc.session) return;
  const { data } = await sb
    .from("profiles")
    .select(PROFILE_FIELDS)
    .eq("id", acc.session.user.id)
    .maybeSingle();
  if (data) set({ profile: data as Profile });
}

// ---------- actions used by the screens (each returns an error text or null) ----------

type Result = string | null;
const off = "As contas ainda não estão ativadas neste site.";

export async function signUp(input: {
  apelido: string;
  email: string;
  senha: string;
  adulto: boolean;
  responsavelEmail: string;
  avatar: string;
}): Promise<{ error: Result; needsConfirmation: boolean; exists?: boolean }> {
  const sb = supabase();
  if (!sb) return { error: off, needsConfirmation: false };
  const { data: free } = await sb.rpc("apelido_disponivel", { p_apelido: input.apelido.trim() });
  if (free === false)
    return { error: "Esse apelido já está em uso. Escolha outro.", needsConfirmation: false };
  const { data, error } = await sb.auth.signUp({
    email: input.email.trim(),
    password: input.senha,
    options: {
      emailRedirectTo: siteURL("/perfil"),
      data: {
        apelido: input.apelido.trim(),
        avatar: input.avatar,
        adulto: input.adulto,
        responsavel_email: input.adulto ? null : input.responsavelEmail.trim(),
        termos_versao: TERMS_VERSION,
      },
    },
  });
  if (error) return { error: authErrorText(error.message), needsConfirmation: false };
  // E-mail already registered: nothing was created or sent (see isExistingAccount).
  if (isExistingAccount(data.user)) return { error: null, needsConfirmation: false, exists: true };
  if (!input.adulto) await sendGuardianLink(input.responsavelEmail.trim());
  return { error: null, needsConfirmation: !data.session };
}

/** E-mails the guardian a sign-in link that opens the authorization page. */
export async function sendGuardianLink(email: string): Promise<Result> {
  const sb = supabase();
  if (!sb) return off;
  const { error } = await sb.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: siteURL("/responsavel"), shouldCreateUser: true },
  });
  return error ? authErrorText(error.message) : null;
}

/** "Continuar com o Google": opens Google's page and comes back to the profile. */
export async function signInWithGoogle(): Promise<Result> {
  const sb = supabase();
  if (!sb) return off;
  const { error } = await sb.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: siteURL("/perfil") },
  });
  return error ? "Não foi possível abrir o login do Google. Tente de novo." : null;
}

/**
 * Completes the sign-up of an account that came with Google (nickname, avatar, age and terms),
 * with the same rules as the e-mail sign-up (supabase/migrations/0002_login_google.sql).
 */
export async function completeProfile(input: {
  apelido: string;
  avatar: string;
  adulto: boolean;
  responsavelEmail: string;
}): Promise<Result> {
  const sb = supabase();
  if (!sb || !acc.session) return off;
  const { data: free } = await sb.rpc("apelido_disponivel", { p_apelido: input.apelido.trim() });
  if (free === false) return "Esse apelido já está em uso. Escolha outro.";
  const { error } = await sb.rpc("criar_meu_perfil", {
    p_apelido: input.apelido.trim(),
    p_avatar: input.avatar,
    p_adulto: input.adulto,
    p_responsavel_email: input.adulto ? null : input.responsavelEmail.trim(),
    p_termos_versao: TERMS_VERSION,
  });
  if (error)
    return error.message.includes("diferente") || error.message.includes("responsável")
      ? error.message
      : "Não foi possível salvar. Confira o apelido e tente de novo.";
  if (!input.adulto) await sendGuardianLink(input.responsavelEmail.trim());
  await refreshProfile();
  set({ status: "student" });
  await syncNow();
  return null;
}

export async function signIn(email: string, senha: string): Promise<Result> {
  const sb = supabase();
  if (!sb) return off;
  const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: senha });
  return error ? authErrorText(error.message) : null;
}

export async function signOut() {
  stopSaving?.();
  stopSaving = null;
  await supabase()?.auth.signOut();
}

export async function sendPasswordReset(email: string): Promise<Result> {
  const sb = supabase();
  if (!sb) return off;
  const { error } = await sb.auth.resetPasswordForEmail(email.trim(), {
    redirectTo: siteURL("/nova-senha"),
  });
  return error ? authErrorText(error.message) : null;
}

export async function updatePassword(senha: string): Promise<Result> {
  const sb = supabase();
  if (!sb) return off;
  const { error } = await sb.auth.updateUser({ password: senha });
  return error ? authErrorText(error.message) : null;
}

export async function changeEmail(email: string): Promise<Result> {
  const sb = supabase();
  if (!sb) return off;
  const { error } = await sb.auth.updateUser(
    { email: email.trim() },
    { emailRedirectTo: siteURL("/perfil") },
  );
  return error ? authErrorText(error.message) : null;
}

export async function updateProfile(patch: { apelido?: string; avatar?: string }): Promise<Result> {
  const sb = supabase();
  if (!sb || !acc.session) return off;
  const { error } = await sb.from("profiles").update(patch).eq("id", acc.session.user.id);
  if (error)
    return error.code === "23505"
      ? "Esse apelido já está em uso. Escolha outro."
      : "Não foi possível salvar. Confira e tente de novo.";
  await refreshProfile();
  return null;
}

export async function changeGuardian(email: string): Promise<Result> {
  const sb = supabase();
  if (!sb) return off;
  const { error } = await sb.rpc("trocar_responsavel", { p_email: email.trim() });
  if (error) return error.message.includes("diferente") ? error.message : "E-mail inválido.";
  await refreshProfile();
  return sendGuardianLink(email.trim());
}

/** Deletes the account and everything saved in it on the server. */
export async function deleteAccount(): Promise<Result> {
  const sb = supabase();
  if (!sb) return off;
  const { error } = await sb.rpc("excluir_minha_conta");
  if (error) return "Não foi possível excluir a conta agora. Tente de novo mais tarde.";
  await signOut();
  return null;
}

// ---------- guardian ----------

export type PendingStudent = {
  id: string;
  apelido: string;
  criado_em: string;
  autorizado: boolean;
};

export async function guardianStudents(): Promise<PendingStudent[]> {
  const sb = supabase();
  if (!sb) return [];
  const { data } = await sb.rpc("consentimentos_pendentes");
  return (data as PendingStudent[] | null) ?? [];
}

export async function setAuthorization(aluno: string, autorizar: boolean): Promise<Result> {
  const sb = supabase();
  if (!sb) return off;
  const { data, error } = await sb.rpc(autorizar ? "autorizar_aluno" : "revogar_autorizacao", {
    p_aluno: aluno,
  });
  return error || data === false ? "Não foi possível registrar. Tente de novo." : null;
}

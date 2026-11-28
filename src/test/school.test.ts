import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { candidatesSQL } from "../../scripts/lib/aulas";
import { AREAS, TOPIC_BY_ID } from "@/lib/data";
import { LESSONS, lessonsOf, type Lesson } from "@/lib/lessons";
import { mergeLessons, parseApprovedLessons } from "@/lib/lessons-store";
import { addDays } from "@/lib/planner";
import { QUESTIONS } from "@/lib/questions";
import { CLASS_CODE, normalizeCode, rpcErrorText, TEACHER_SEES } from "@/lib/school";
import { parseSummary, strongWeak, studySummary, type SummarySource } from "@/lib/study-summary";
import type { Attempt } from "@/lib/topic-mastery";
import { fetchVideoInfo } from "@/lib/youtube";

const SQL = readFileSync("supabase/migrations/0004_professores.sql", "utf8");
const TODAY = "2026-11-28";

describe("SQL 0004: acesso", () => {
  it("as tabelas novas ficam fechadas: o app só usa as funções", () => {
    for (const t of ["papeis", "turmas", "turma_alunos", "aulas"])
      expect(SQL).toContain(`revoke all on public.${t} from anon, authenticated;`);
    // O resumo é escrito pelo próprio aluno (com regras por linha) e lido pelo professor só pela função.
    expect(SQL).toContain("revoke all on public.resumos from anon, authenticated;");
    expect(SQL).toContain('create policy "resumo: criar o próprio, se autorizado"');
    expect(SQL).not.toMatch(/grant [^;]*on public\.(papeis|turmas|turma_alunos|aulas) to/);
  });

  it("toda função é fechada para visitantes, menos a lista de aulas aprovadas", () => {
    const fns = [...SQL.matchAll(/create or replace function public\.(\w+)\(/g)].map((m) => m[1]!);
    expect(fns.length).toBeGreaterThan(20);
    for (const fn of fns) {
      const revoke = new RegExp(`revoke all on function public\\.${fn}\\([^)]*\\) from public`);
      expect(SQL, fn).toMatch(revoke);
      if (fn === "aulas_aprovadas") continue;
      expect(SQL, fn).not.toMatch(
        new RegExp(`grant execute on function public\\.${fn}\\([^)]*\\) to anon`),
      );
    }
    expect(SQL).toContain(
      "grant execute on function public.aulas_aprovadas() to anon, authenticated;",
    );
  });

  it("funções internas não são chamáveis pelo app", () => {
    for (const fn of ["novo_codigo_turma_livre()", "nome_do_curador()"])
      expect(SQL).toContain(
        `revoke all on function public.${fn} from public, anon, authenticated;`,
      );
  });

  it("o professor só vê alunos autorizados e os painéis conferem o papel", () => {
    const fn = SQL.slice(SQL.indexOf("function public.alunos_da_turma"));
    expect(fn.slice(0, 1200)).toContain("(p.adulto or p.consentimento_em is not null)");
    expect(fn.slice(0, 1200)).toContain("t.professor_id = auth.uid()");
    const entrar = SQL.slice(SQL.indexOf("function public.entrar_na_turma"));
    expect(entrar.slice(0, 800)).toContain("public.pode_sincronizar()");
    for (const fn of ["admin_buscar", "admin_definir_papel"])
      expect(SQL.slice(SQL.indexOf(`function public.${fn}`)).slice(0, 700)).toContain(
        "public.tem_papel('admin')",
      );
    for (const fn of [
      "curadoria_listar",
      "curadoria_adicionar",
      "curadoria_decidir",
      "curadoria_mover",
    ])
      expect(SQL.slice(SQL.indexOf(`function public.${fn}`)).slice(0, 900)).toContain(
        "public.tem_papel('curador')",
      );
  });

  it("revogar a autorização apaga resumo e tira das turmas", () => {
    const fn = SQL.slice(SQL.indexOf("function public.revogar_autorizacao"));
    expect(fn).toContain("delete from public.resumos where user_id = p_aluno;");
    expect(fn).toContain("delete from public.turma_alunos where aluno_id = p_aluno;");
    expect(fn).toContain("delete from public.respostas where user_id = p_aluno;");
  });
});

describe("códigos de turma", () => {
  it("o app aceita os mesmos códigos que o banco", () => {
    expect(SQL).toContain("check (codigo ~ '^[A-HJKMNP-Z2-9]{6}$')");
    expect(CLASS_CODE.source).toBe("^[A-HJKMNP-Z2-9]{6}$");
    // Todas as letras do gerador passam na regra, e nenhuma letra parecida (0, O, 1, I, L) entra.
    const letters = /letras constant text := '([A-Z0-9]+)'/.exec(SQL)![1]!;
    for (const c of letters) expect(CLASS_CODE.test(c.repeat(6)), c).toBe(true);
    for (const c of "0O1IL") expect(letters).not.toContain(c);
  });

  it("normaliza o que o aluno digita", () => {
    expect(normalizeCode(" ab3 kx9 ")).toBe("AB3KX9");
    expect(CLASS_CODE.test(normalizeCode("ab3kx9"))).toBe(true);
    expect(CLASS_CODE.test("AB3KX0")).toBe(false);
  });

  it("mostra as mensagens das funções e esconde as técnicas", () => {
    expect(rpcErrorText(null)).toBeNull();
    expect(rpcErrorText({ code: "P0001", message: "Código não encontrado." })).toBe(
      "Código não encontrado.",
    );
    expect(rpcErrorText({ code: "PGRST202", message: "x" })).toMatch(/falta rodar o SQL/);
    expect(rpcErrorText({ code: "42501", message: "permission denied for table x" })).not.toMatch(
      /permission/,
    );
  });
});

describe("resumo de estudo para o professor", () => {
  const q = (area: string) =>
    QUESTIONS.find((x) => TOPIC_BY_ID[x.topicId]?.area === area && !x.source)!;
  const at = (id: string, correct: boolean, day: string, choice = 0): Attempt => ({
    questionId: id,
    choice,
    correct,
    day,
  });

  const mat = q("mat");
  const hum = q("hum");
  const source: SummarySource = {
    attempts: [
      ...Array.from({ length: 6 }, (_, i) => at(mat.id, true, addDays(TODAY, -i))),
      ...Array.from({ length: 6 }, (_, i) => at(hum.id, i < 2, addDays(TODAY, -i))),
      at(mat.id, false, addDays(TODAY, -60)),
    ],
    plan: {
      [TODAY]: [
        { id: "b1", minutes: 40, done: true } as never,
        { id: "b2", minutes: 30, done: false } as never,
      ],
      [addDays(TODAY, -3)]: [{ id: "b3", minutes: 25, done: true } as never],
      [addDays(TODAY, -10)]: [{ id: "b4", minutes: 50, done: true } as never],
    },
    studied: [addDays(TODAY, -40)],
  };
  const s = studySummary(source, TODAY);

  it("conta como a tela Desempenho", () => {
    expect(s.dia).toBe(TODAY);
    expect(s.ultimaAtividade).toBe(TODAY);
    expect(s.questoes).toBe(13);
    expect(s.acertos).toBe(8);
    expect(s.questoes30).toBe(12);
    expect(s.acerto30).toBe(67);
    expect(s.minutos7).toBe(65);
    expect(s.sequencia).toBe(6);
    expect(s.dias30).toBe(7); // 6 dias com respostas + o bloco de 10 dias atrás
    expect(s.areas.find((a) => a.area === "mat")!.valor).toBe(100);
    expect(s.areas.find((a) => a.area === "hum")!.valor).toBe(33);
    expect(s.areas.find((a) => a.area === "red")!.valor).toBeNull();
    expect(s.pendencias[0]!.topico).toBe(hum.topicId);
    expect(s.pendencias[0]!.erros).toBe(4);
    expect(strongWeak(s)).toEqual({ forte: "mat", fraca: "hum" });
  });

  it("não leva as respostas uma a uma, o plano nem os links", () => {
    const json = JSON.stringify(s);
    expect(json).not.toContain(mat.id);
    expect(json).not.toContain('"choice"');
    expect(json).not.toContain("b1");
    expect(Object.keys(s).sort()).toEqual(
      [
        "v",
        "dia",
        "ultimaAtividade",
        "sequencia",
        "dias30",
        "minutos7",
        "questoes",
        "acertos",
        "questoes30",
        "acerto30",
        "liga",
        "areas",
        "pendencias",
      ].sort(),
    );
  });

  it("cabe no limite do banco mesmo com muito histórico", () => {
    const big: SummarySource = {
      attempts: QUESTIONS.flatMap((x) =>
        Array.from({ length: 10 }, (_, i) => at(x.id, i % 3 === 0, addDays(TODAY, -i))),
      ),
      plan: {},
      studied: Array.from({ length: 400 }, (_, i) => addDays(TODAY, -i)),
    };
    expect(new TextEncoder().encode(JSON.stringify(studySummary(big, TODAY))).length).toBeLessThan(
      16000,
    );
  });

  it("lê o resumo vindo do servidor com segurança", () => {
    expect(parseSummary(JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(parseSummary(null)).toBeNull();
    expect(parseSummary({ v: 2, dia: TODAY, areas: [] })).toBeNull();
    expect(parseSummary({ v: 1, dia: TODAY, areas: [{ area: "mat", valor: "x" }] })!.areas).toEqual(
      [],
    );
    expect(strongWeak(parseSummary({ v: 1, dia: TODAY, areas: [] })!)).toEqual({
      forte: null,
      fraca: null,
    });
  });

  it("o aviso ao aluno descreve o que o resumo tem", () => {
    expect(TEACHER_SEES.join(" ")).toMatch(/acerto/);
    expect(TEACHER_SEES.join(" ")).toMatch(/pentágono/);
    expect(Object.keys(AREAS)).toContain("mat");
  });
});

describe("aulas do painel de curadoria", () => {
  const row = (over: Record<string, unknown> = {}) => ({
    topico: "mat-porc",
    nivel: "base",
    video_id: "AAAAAAAAAAA",
    titulo: "Porcentagem do zero",
    canal: "Canal A",
    duracao: "18 min",
    selecionada_por: "Prof. Teste",
    selecionada_em: "2026-11-28",
    recomendada: false,
    ordem: 10,
    ...over,
  });

  it("lê as aprovadas e descarta linhas estranhas", () => {
    const list = parseApprovedLessons([
      row(),
      row({ video_id: "curto" }),
      row({ topico: "nao-existe" }),
      row({ nivel: "xyz" }),
      row({ selecionada_por: " " }),
      row({ video_id: "BBBBBBBBBBB", duracao: null, recomendada: true, ordem: 20 }),
      null,
    ]);
    expect(list.map((l) => l.videoId)).toEqual(["AAAAAAAAAAA", "BBBBBBBBBBB"]);
    expect(list[0]).toMatchObject({
      topicId: "mat-porc",
      selecionadaPor: "Prof. Teste",
      ordem: 10,
    });
    expect(list[1]!.duracao).toBeUndefined();
    expect(list[1]!.recomendada).toBe(true);
    expect(parseApprovedLessons({})).toEqual([]);
  });

  it("junta com as aulas embutidas sem repetir", () => {
    const builtIn: Lesson[] = [
      { ...parseApprovedLessons([row()])[0]!, selecionadaPor: "Antigo" },
      { ...parseApprovedLessons([row({ video_id: "CCCCCCCCCCC" })])[0]! },
    ];
    const merged = mergeLessons(builtIn, parseApprovedLessons([row()]));
    expect(merged.map((l) => `${l.videoId}:${l.selecionadaPor}`)).toEqual([
      "CCCCCCCCCCC:Prof. Teste",
      "AAAAAAAAAAA:Prof. Teste",
    ]);
    expect(LESSONS).toEqual([]); // nada a importar do arquivo antigo
  });

  it("respeita a ordem do curador dentro do nível", () => {
    const list = parseApprovedLessons([
      row({ video_id: "AAAAAAAAAAA", ordem: 30 }),
      row({ video_id: "BBBBBBBBBBB", ordem: 10 }),
      row({ video_id: "CCCCCCCCCCC", ordem: 20, nivel: "resolucao" }),
      row({ video_id: "DDDDDDDDDDD", ordem: 40, nivel: "resolucao", recomendada: true }),
    ]);
    expect(lessonsOf("mat-porc", list).map((l) => l.videoId[0])).toEqual(["D", "B", "A", "C"]);
  });

  it("o SQL das candidatas escapa aspas e entra como candidata", () => {
    const sql = candidatesSQL([
      {
        topicId: "mat-porc",
        list: [
          {
            videoId: "AAAAAAAAAAA",
            titulo: "Aula d'água",
            canal: "Canal",
            publicadoEm: "2025-01-01",
            segundos: 1080,
            views: 10,
          },
        ],
      },
    ]);
    expect(sql).toContain(
      "('mat-porc', 'AAAAAAAAAAA', 'Aula d''água', 'Canal', '18 min', 'candidata', 'api')",
    );
    expect(sql).toContain("on conflict (topico, video_id) do nothing;");
    expect(candidatesSQL([])).toMatch(/^-- Nenhuma/);
  });
});

describe("conferir o vídeo colado pelo curador", () => {
  const reply = (status: number, body: unknown = {}) =>
    (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;

  it("pega título e canal do próprio YouTube", async () => {
    const r = await fetchVideoInfo(
      "https://youtu.be/AAAAAAAAAAA?t=30",
      reply(200, { title: "Aula", author_name: "Canal" }),
    );
    expect(r).toEqual({ ok: true, videoId: "AAAAAAAAAAA", titulo: "Aula", canal: "Canal" });
  });

  it("explica cada problema", async () => {
    expect(await fetchVideoInfo("https://example.com/x", reply(200))).toEqual({
      ok: false,
      motivo: "link",
    });
    expect((await fetchVideoInfo("https://youtu.be/AAAAAAAAAAA", reply(401))).ok).toBe(false);
    expect(await fetchVideoInfo("https://youtu.be/AAAAAAAAAAA", reply(401))).toMatchObject({
      motivo: "restrito",
    });
    expect(await fetchVideoInfo("https://youtu.be/AAAAAAAAAAA", reply(404))).toMatchObject({
      motivo: "indisponivel",
    });
    expect(await fetchVideoInfo("https://youtu.be/AAAAAAAAAAA", reply(200, {}))).toMatchObject({
      motivo: "indisponivel",
    });
    const offline = (async () => {
      throw new Error("offline");
    }) as unknown as typeof fetch;
    expect(await fetchVideoInfo("https://youtu.be/AAAAAAAAAAA", offline)).toMatchObject({
      motivo: "rede",
    });
  });
});

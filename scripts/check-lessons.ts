/**
 * Confere se cada aula ainda existe no YouTube, pelo oEmbed público (não precisa de chave): as de
 * src/lib/lessons.ts e as aprovadas no painel /curadoria (lidas do Supabase quando
 * VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY estão no ambiente ou no .env; são valores
 * públicos). Vídeo que sumiu vai para docs/aulas-substituir.md e o comando termina com erro, para
 * ser recusado no painel (ou tirado de LESSONS) e substituído. Roda à mão: `bun run check:lessons`.
 * Fica fora dos testes unitários, que funcionam sem internet.
 */
import { writeFileSync } from "node:fs";
import { LESSONS, lessonURL, type Lesson } from "../src/lib/lessons";
import { parseApprovedLessons } from "../src/lib/lessons-store";
import { oembedVerdict } from "./lib/aulas";

async function approvedLessons(): Promise<Lesson[]> {
  const url = process.env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return [];
  const res = await fetch(`${url}/rest/v1/rpc/aulas_aprovadas`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: "{}",
  });
  if (!res.ok) {
    console.log(`Não foi possível ler as aulas do painel (HTTP ${res.status}).`);
    return [];
  }
  return parseApprovedLessons(await res.json());
}

const ALL = [...LESSONS, ...(await approvedLessons())];
if (!ALL.length) {
  console.log("Nenhuma aula cadastrada ainda (nem em src/lib/lessons.ts, nem no painel).");
  process.exit(0);
}
const removed: string[] = [];
let errors = 0;
for (const l of ALL) {
  const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(lessonURL(l))}`;
  let verdict: "ok" | "removido" | "erro" = "erro";
  try {
    verdict = oembedVerdict((await fetch(url)).status);
  } catch {
    verdict = "erro";
  }
  console.log(`${verdict.padEnd(8)} ${l.topicId} · ${l.titulo}`);
  if (verdict === "removido")
    removed.push(
      `- [ ] \`${l.topicId}\` · ${l.nivel} · **${l.titulo}** (${l.canal}) · ${lessonURL(l)}`,
    );
  if (verdict === "erro") errors++;
}
const today = new Date().toISOString().slice(0, 10);
writeFileSync(
  new URL("../docs/aulas-substituir.md", import.meta.url),
  [
    "# Aulas para substituir",
    "",
    `Verificado em ${today} por \`bun run check:lessons\`.`,
    "",
    removed.length
      ? "Estes vídeos não existem mais (ou ficaram privados). Recusem no painel /curadoria (ou tirem de `LESSONS`) e escolham substitutos:"
      : "Todas as aulas cadastradas continuam disponíveis.",
    "",
    ...removed,
    "",
  ].join("\n"),
);
if (errors)
  console.log(`${errors} aula(s) não puderam ser verificadas (rede). Rode de novo mais tarde.`);
process.exit(removed.length ? 1 : 0);

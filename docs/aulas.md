# Aulas selecionadas pelo professor

O app continua com os links de busca e de canal, e passa a mostrar também **aulas específicas escolhidas pelo professor**, por tópico e por nível: base, intermediário, aprofundamento e resolução de questões.

**Desde a fase 13, as aulas são escolhidas no painel `/curadoria` do próprio site**, por quem tem o papel de curador (o administrador concede em `/admin`). Lá o curador cola o link, o site confere no YouTube se o vídeo existe e traz título e canal; depois ele aprova, recusa, muda o nível, reordena e marca a recomendada. O site guarda quem aprovou e quando. Só as aprovadas aparecem aos alunos (mesmo sem conta), com "Selecionada por" e o nome público do curador. A lista `LESSONS` em `src/lib/lessons.ts` continua valendo como reserva embutida no app (hoje está vazia).

**Regra de ouro:** nenhum ID de vídeo é inventado. O ID só entra quando vem de uma busca real na YouTube Data API ou de um link colado pelo professor.

## 1. Gerar as candidatas (no computador da equipe)

1. Entre em https://console.cloud.google.com com uma conta Google e crie um projeto, por exemplo "reta-enem".
2. Em **APIs e serviços → Biblioteca**, ative a **YouTube Data API v3**.
3. Em **APIs e serviços → Credenciais**, clique em **Criar credenciais → Chave de API**.
   - Depois, em "Restrições de API", deixe a chave liberada só para a YouTube Data API v3.
4. Na pasta do projeto, crie um arquivo `.env` com uma linha: `YOUTUBE_API_KEY=sua-chave`.
   - O `.env` está no `.gitignore`, então **nunca** vai para o GitHub. Não escreva a chave em nenhum outro arquivo.
5. Rode `bun run aulas:candidatas`. Para escolher tópicos, rode por exemplo `bun run aulas:candidatas mat-porc mat-prob`.
   - Sem argumentos, o script busca os tópicos de incidência alta, cerca de 40 buscas.
   - A cota grátis da API dá para rodar duas vezes por dia.
6. O resultado sai em `docs/aulas-candidatas.md` (para ler) e em `supabase/aulas-candidatas.sql`.
7. Para levar as candidatas ao painel: rode `supabase/aulas-candidatas.sql` no SQL Editor do Supabase. Elas entram como **candidatas**, no nível "base", e o curador decide no `/curadoria`. Vídeos que já estão no tópico são ignorados.

## 2. O professor escolhe

No painel `/curadoria` (ou, sem servidor, em `docs/aulas-candidatas.md`), o professor assiste, aprova as escolhidas e define o nível de cada uma. A meta é de 2 a 4 aulas por tópico, com no máximo uma recomendada.

Critérios: didática e correção, alinhamento ao Enem, qualidade de áudio e imagem, material atual e canal reconhecido. As visualizações só ajudam a encontrar candidatas; não decidem qual é a melhor. O site nunca diz "melhor aula", e sim "Selecionada por Prof. Nome".

## 3. Entrar no app

Pelo painel `/curadoria`, a aula aprovada aparece aos alunos na hora (o app guarda uma cópia para funcionar sem internet).

Sem servidor, ainda dá para pôr a aula direto no código: copie o modelo do começo de `src/lib/lessons.ts` no fim da lista `LESSONS`.

- O título e o canal são exatamente os do YouTube.
- Em `selecionadaPor`, use o nome como deve aparecer no site, com o título ("Prof. Nome" ou "Profa. Nome").

Os testes conferem o formato de cada aula.

## 4. Conferir de tempos em tempos

`bun run check:lessons` verifica se cada vídeo ainda existe (não precisa de chave).

- Vídeo que sumiu aparece em `docs/aulas-substituir.md`, e o comando termina com erro.
- Com `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` no `.env` (valores públicos), o comando confere também as aulas aprovadas no painel.
- Recuse esse vídeo no `/curadoria` (ou tire de `LESSONS`) e escolha um substituto.

Esse comando fica fora dos testes unitários, que funcionam sem internet.

## No app

- **Aulas:** as aulas aparecem por nível dentro de cada tópico, com título, canal e "Selecionada por …", sempre abrindo pelo `ExternalResourceLink`, com o "Copiar link".
- **Tela do tópico:** mostra a aula recomendada.
- **Desempenho:** as "Pendências a melhorar" sugerem a aula do tópico.
- **Domínio:** assistir a uma aula **não conta** para o domínio, que vem só das questões.
- **Vídeos:** o app não baixa nem hospeda vídeos; abre sempre o player oficial do YouTube.

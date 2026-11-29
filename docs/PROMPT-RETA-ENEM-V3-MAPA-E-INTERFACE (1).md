# Reta Enem — Prompt v3: mapa de estudo, menu e interface

> Continuação do `docs/PROMPT-RETA-ENEM-V2.md`. As **fases 1 a 14 já foram feitas e estão na `main`**. Este arquivo define as **fases 15 a 21**.
> Vale tudo o que o V2 diz sobre como trabalhar (seção 0) e o que o `AGENTS.md` exige. Onde este texto e o `AGENTS.md` discordarem, vale o `AGENTS.md`.

---

## 0. Como trabalhar (resumo do que continua valendo)

1. Atualize a `main`, leia `AGENTS.md` e `roadmap.md`, rode `test`, `lint` e `build` e anote o resultado como linha de base.
2. Uma fase por vez, em uma branch `claude/faseNN-nome`, com pull request. Nada de force push, rebase ou amend (o Lovable sincroniza a `main`). Mostre o plano antes de codar e **espere a confirmação antes da fase seguinte**.
3. Não quebre nada que funciona. Mudança no formato do estado salvo exige passo em `migrate()` e teste em `src/test/state-migration.test.ts`; e, como o estado inteiro é sincronizado com a conta, **`mergeStates` (`src/lib/merge-state.ts`) precisa tratar qualquer campo novo** (e ter teste).
4. Texto para o aluno em português do Brasil. Nada de chaves ou segredos no código.
5. O build tem que continuar funcionando nos **dois alvos** (Lovable/Cloudflare e Render/Node). O app é instalável: ao mudar rotas ou ícones, atualize `OFFLINE_TABS` em `src/routes/__root.tsx` e aumente `CACHE` em `public/sw.js`.
6. Ao fim de cada fase: o que mudou, arquivos alterados, como testar à mão, resultado dos testes e **capturas de tela** (se houver navegador no ambiente) em 360 px, 768 px e 1280 px de largura, no tema claro e no escuro. Ao fechar a fase, acrescente um item no `AGENTS.md` e marque o `roadmap.md`, como nas fases anteriores.

---

## 1. O problema, nas palavras da equipe

- Quem abre o site cai em uma tela que é basicamente a **contagem regressiva** e o plano de hoje. Ela é a "alma" do site e **continua**, mas **a pessoa fica perdida**: não sabe para onde ir nem o que já fez.
- A navegação atual (`BottomNav`) tem 5 abas: **Hoje, Cronograma, Conteúdos, Questões, Desempenho**. Simulado, Aulas, Ranking, Perfil, Ajustes e Créditos só se alcançam por botões espalhados.
- A equipe quer que a tela inicial vire um **menu e mapa de estudo**: bonito, bem organizado, que mostre **para onde clicar** e **o quanto a pessoa já avançou em cada matéria e conteúdo**. Referências de **estilo e ideia**: Duolingo (trilha com etapas), Brilliant, Khan Academy (domínio por unidade), Knowunity e MindMeister (mapa em árvore).
- A equipe também acha que a **interface do site inteiro** é um dos pontos mais fracos e quer algo mais bonito, mais dinâmico, **sem perder a seriedade** de um site para estudar para o Enem.
- Haverá um **novo favicon**, que a equipe vai entregar.

---

## 2. O que já existe e deve ser reaproveitado (não refaça)

| O quê | Onde |
|---|---|
| Tela de hoje: contagem regressiva, fase do plano, mensagem do dia, metas por área, motivo do plano, progresso de hoje, dias seguidos, liga, "Revisão de hoje", blocos por turno, "Não consegui estudar hoje", checklist da prova, aviso e rodapé legal, botão Entrar/avatar, tema e Ajustes | `src/routes/index.tsx` (hoje a rota `/`) |
| Nível de domínio de **cada tópico**, calculado pelas respostas (Não iniciado, Básico, Desenvolvendo, Avançado, Dominado) e o que falta para subir | `src/lib/topic-mastery.ts` (`topicMastery`, `topicLevels`, `MASTERY_LEVELS`, `BANK_SIZE`), `src/lib/mastery-config.ts`, `src/components/MasteryBadge.tsx` |
| 72 tópicos em 5 áreas (Mat 16, Nat 30, Ling 9, Hum 13, Red 4), agrupados por matéria, com prioridade por incidência | `src/lib/data.ts` (`TOPICS`, `SUBJECTS`, `AREAS`, `AREA_ORDER`), `src/lib/incidence.ts` |
| Cores por área e fontes (Bricolage Grotesque e Figtree), tema claro e escuro, `card-soft` | `src/styles.css` (`--area-mat`, `--area-nat`, `--area-ling`, `--area-hum`, `--area-red`) |
| Peças de interface | `src/components/ui-bits.tsx` (`Chip`, `PageHeader`, `Progress`, `Loading`), `LeagueCard`, `ReviewToday`, `Avatar`, `BlockCard`, `AreaPentagon` e os componentes shadcn em `src/components/ui` (inclui `sidebar`, `sheet`, `drawer`, `tabs`, `progress`) |
| Ícones | `lucide-react` |
| Ligas e XP, revisão espaçada, mini-simulados, ranking, perfil, professores, feedback | `league.ts`, `review.ts`, `/simulado`, `/ranking`, `/perfil`, `/professor` etc. |
| Aulas por tópico | `src/routes/aulas.tsx`, `src/components/LessonList.tsx`, `src/lib/lessons.ts` |
| Preferências de economia de dados e movimento reduzido | `state.dataSaver` e `prefers-reduced-motion` (já respeitados nas animações) |

O progresso do aluno **já é calculável a partir do que existe** (tentativas, plano, dias estudados). A regra de ouro das fases anteriores continua: **o site avalia, o aluno não se autoavalia**.

---

## 3. Decisões que dependem da equipe

Proponha uma opção padrão (marcada com ★) e espere confirmação. Não bloqueie o resto do trabalho por elas, exceto a primeira.

1. **Visual do mapa e do menu** (fase 15): a equipe escolhe entre as opções que você mostrar.
2. **Estrutura de rotas** ★: `/` passa a ser o **mapa e menu (Início)**; o conteúdo de hoje (blocos, revisão, checklist) vai para **`/hoje`**, sem perder nada.
3. **Computador:** ★ barra lateral fixa em telas largas (a interface hoje é uma coluna estreita centrada, `max-w-2xl`, que fica estranha no computador).
4. **"Aulas vistas":** ★ sim, como progresso **separado** do domínio (seção 6).
5. **Nome na tela:** o código usa "Reta Final ENEM" nos títulos e a equipe diz "Reta Enem" (o manifest e o favicon já dizem "Reta Enem"). ★ Não renomear até a equipe decidir; deixe o nome em **um único lugar** do código para facilitar a troca.
6. **Favicon:** a equipe entrega o arquivo (seção 9). Sem ele, pule a fase 20 e deixe registrado.

---

## 4. Direção de interface (vale para o site inteiro)

**Ideia:** aprender deve parecer um **caminho com progresso visível**, como nas trilhas do Duolingo e do Brilliant, com o **domínio por unidade** da Khan Academy. Usamos **a ideia e a organização**, não os elementos de marca: **não copie logos, mascotes, personagens, ilustrações, nomes de recursos nem a identidade visual de nenhum desses sites**. Use a identidade do Reta Enem (verde-azulado `--primary`, cores por área, fontes atuais, ajustando com critério).

**Tom:** divertido e dinâmico **sem perder a seriedade**.
- Pode: anéis e barras de progresso, trilha de etapas, microanimações curtas, comemoração discreta ao subir de nível, chamada clara para a próxima ação, números úteis (dias seguidos, XP, liga).
- Não pode: mascote, vidas ou corações, punição por errar, bloqueio de conteúdo, excesso de emojis, textos infantis, qualquer coisa que distraia do estudo.
- **Nada fica trancado.** A ordem do mapa é uma **recomendação** (por incidência e pelo plano); o aluno abre qualquer tópico quando quiser.

**Regras de qualidade**
- **Celular primeiro** e também bonito no computador (seção 5.3).
- **Acessibilidade de verdade:** o mapa é uma **lista semântica** (`<ol>`/`<ul>`, não um desenho solto), navegável por teclado, com foco visível, `aria-label` descrevendo cada item ("Porcentagem, alta incidência, nível Avançado, revisão pendente") e **nunca só cor** para indicar estado (use também texto ou ícone). Contraste AA nos dois temas.
- **Respeitar** `state.dataSaver` e `prefers-reduced-motion`: sem animações nesses casos (já é regra do projeto).
- **Leve:** SVG e CSS, sem bibliotecas novas pesadas. Informe o tamanho do pacote antes e depois. Estados de carregamento (esqueleto) e vazios bem desenhados.
- **Sem texto-enfeite:** frases curtas e úteis, escritas para serem lidas.
- Nenhuma tela existente pode perder função.

---

## 5. O novo Início: mapa e menu (rota `/`)

### 5.1 O que a tela mostra, de cima para baixo (celular)

1. **Faixa de topo enxuta:** saudação ou data, e à direita tema, conta (Entrar ou avatar) e Ajustes, como hoje. Ao lado, **dias seguidos, XP e liga** em formato compacto.
2. **A contagem regressiva, mantida como destaque, mas menor:** "Faltam N dias para o ENEM 2027", datas, fase do plano e a mensagem do dia (os textos que a equipe aprovou). Ela **deixa de ocupar a tela inteira** e passa a ser o cabeçalho do mapa. Reaproveite a lógica de `index.tsx` (`resolveExam`, `phaseOf`, `planReason`), movendo-a para um componente reutilizável (por exemplo `CountdownCard`) usado também em `/hoje`.
3. **Cartão "Continue de onde parou" (a chamada principal):** o que fazer agora, em uma ação clara. Prioridade: revisão pendente de hoje > próximo bloco não concluído do plano de hoje > tópico recomendado. Mostra "Hoje: X de Y blocos" e um botão grande que leva direto ao item (`/hoje`, ou `/conteudos/$topicId`, ou a revisão).
4. **Mapa de estudo (o coração da tela):** ver 5.2.
5. **Menu de atalhos:** uma grade de destinos com ícone, nome e uma informação viva em cada um. Exemplos: Hoje (blocos restantes), Cronograma (próximo dia com blocos), Conteúdos (tópicos em Avançado ou Dominado), Questões (respondidas hoje), Simulado, Aulas (aulas vistas), Desempenho (pendências), Ranking (posição, se tiver conta), Perfil. **Toda tela do app tem que estar a no máximo 2 toques do Início.**
6. Rodapé como hoje (aviso "não garante nota", Termos, Privacidade, Créditos e fontes).

Tudo o que hoje está em `index.tsx` e **não** cabe no Início (blocos por turno, "Revisão de hoje", "Não consegui estudar hoje", checklist da prova, aviso de termos, modo Semana Final) **vai para `/hoje`**, intacto. O **aviso de Termos** (`acceptedCurrentTerms`) continua aparecendo no Início também, enquanto não for aceito.

### 5.2 O mapa

- **Nível 1, as 5 áreas:** Matemática, Ciências da Natureza, Linguagens, Ciências Humanas e Redação (use `AREA_ORDER`, `AREAS` e as cores `--area-*`). Cada área é um cartão com **anel de progresso**, o texto "X de Y tópicos em Avançado ou Dominado" e uma **barra empilhada por nível de domínio** (estilo Khan: quantos tópicos estão em cada um dos 5 níveis, usando `MASTERY_LEVELS` e as cores de `MasteryBadge`).
- **Nível 2, as matérias** (`SUBJECTS`: por exemplo Física, Química e Biologia dentro de Natureza): ao abrir uma área, cada matéria mostra seu próprio progresso.
- **Nível 3, os tópicos como trilha:** dentro de cada matéria, os tópicos aparecem como **etapas em um caminho** (pode ser em zigue-zague no celular), **ordenados por incidência** (os que mais caem primeiro, `incidence.ts`). Cada etapa mostra o ícone, o nome, o **nível de domínio** (anel com 5 passos), a marca de **alta incidência**, e um sinal de **revisão pendente** quando houver (`review.ts`). A etapa recomendada agora ganha o marcador **"Você está aqui"** ou **"Próximo"**.
- **Tocar em uma etapa** abre um cartão (folha inferior no celular) com: nível atual e **o que falta para subir** (já calculado em `topicMastery`), e botões **Estudar o tópico** (`/conteudos/$topicId`), **Fazer questões**, **Ver aulas** (`/aulas?topic=`) e **Revisar** quando devido.
- **Visão em árvore (opcional, inspirada no MindMeister):** uma alternativa "Ver como mapa mental" para o computador, mostrando área → matéria → tópico como ramos. Faça só se couber sem poluir; senão, registre como sugestão futura.
- **Redação:** não tem questões de múltipla escolha. Enquanto não houver correção de redação, mostre "sem dados" (não 0%) e use os blocos de Redação do plano como progresso.
- **Regra geral de dados:** área ou matéria **sem respostas suficientes** mostra "ainda sem dados", nunca 0% enganoso. Um tópico "Dominado" só existe com o mínimo de questões no banco (regra existente); mostre "faltam questões novas neste tópico" quando for o caso.
- Toda a lógica de progresso fica em um módulo **puro e testado**, por exemplo `src/lib/progress-map.ts` (por área, por matéria, por tópico, contagem por nível, próximo recomendado), reaproveitando `topicMastery`/`topicLevels`. **Não duplique regras** de domínio.

### 5.3 Computador e telas largas
- A interface hoje é uma coluna `max-w-2xl`. Em telas largas (≥ 1024 px), use **barra lateral fixa** (o componente `sidebar` do shadcn já existe) com todos os destinos agrupados (Estudar, Treinar, Acompanhar, Conta) e o conteúdo em até 2 ou 3 colunas; no celular continua a barra inferior.
- No computador o mapa pode mostrar as 5 áreas lado a lado e a trilha da área aberta ao lado.

---

## 6. Aulas vistas (progresso separado do domínio)

A equipe quer ver "o quanto completei de cada aula". Hoje as aulas abrem no YouTube e **não** há registro de que o aluno assistiu.

- Em cada aula (`LessonList`, `/aulas`, página do tópico) adicione **"Marcar como vista"** e **desmarcar**.
- Mostre "X de Y aulas vistas" por tópico, matéria e área, **em separado** do nível de domínio.
- **Assistir a uma aula NÃO conta para domínio** (regra do projeto). Diga isso na interface com uma frase curta.
- Isso é um **campo novo no estado salvo**: versão 4 do estado, passo em `migrate()` com padrão vazio, teste em `state-migration.test.ts`, **união no `mergeStates`** com teste, e entra no "Baixar meus dados". Guarde o **id** da aula; aulas que somem (`check:lessons`) não devem quebrar a contagem.

---

## 7. Menu e navegação (o app inteiro)

- **Celular:** barra inferior com os 4 destinos mais usados **mais "Mais"**. Sugestão ★: **Início, Hoje, Conteúdos, Questões, Mais**. "Mais" abre uma folha (`sheet`/`drawer`) com Cronograma, Desempenho, Simulado, Aulas, Ranking, Perfil, Ajustes e a seção legal (Termos, Privacidade, Créditos). Se outra divisão ficar melhor, justifique no PR.
- **Computador:** barra lateral com os mesmos destinos, agrupados, mais Perfil e Ajustes.
- Estado ativo claro; **distintivos** com informação útil (blocos restantes hoje, revisão pendente), sem poluir.
- Os destinos de professor, curadoria e administração (`/professor`, `/curadoria`, `/admin`) **só aparecem para quem tem o papel**, como hoje.
- Atualize `app-routing.test.tsx`, os links internos que apontam para `/` (por exemplo, ao salvar o plano no onboarding, o destino continua fazendo sentido), `OFFLINE_TABS` e `public/sw.js`. A árvore de rotas gerada (`src/routeTree.gen.ts`) precisa ser regenerada e commitada.

---

## 8. Interface do site inteiro

Depois que o novo Início e a navegação estiverem aprovados, aplique a mesma linguagem visual **a todas as telas**, em lotes:

- **Kit de componentes** (extraia das telas, sem criar um segundo sistema ao lado do atual): anel e barra de progresso, etapa da trilha, cartão de estatística, cartão de atalho, folha de detalhes, estado vazio, esqueleto de carregamento, cabeçalho de página. Variáveis de cor, espaço, raio e sombra continuam centralizadas em `src/styles.css`.
- **Lote A:** Conteúdos (e a página do tópico), Aulas, Questões, Simulado.
- **Lote B:** Cronograma, Desempenho, Ranking, Perfil, Entrar, Onboarding.
- **Lote C (menor prioridade):** Professor, Curadoria, Admin, Termos, Privacidade, Créditos.
- Cada tela: hierarquia clara, bom uso do espaço no celular **e no computador**, transições curtas entre telas, estados vazios e de carregamento, tema claro e escuro, e todo o fluxo funcionando como antes.
- Mantenha o tom sério: gamificação só onde ela **ajuda a estudar**.

---

## 9. Favicon e ícones (quando a equipe entregar o arquivo)

Hoje existe um favicon "RE" (verde com uma barrinha dourada): `public/favicon.svg`, `favicon.ico`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, e o `public/manifest.webmanifest` (com `theme_color`). Eles são referenciados em `src/routes/__root.tsx`.

- **Não desenhe nem invente um ícone.** Use **somente** o arquivo que a equipe entregar (de preferência SVG, ou PNG grande e quadrado).
- Gere/substitua todos os tamanhos acima a partir dele (180, 192, 512, o `.ico` com 16 a 256 px e a versão **maskable** com a área segura de 80%). Se faltar uma ferramenta de imagem no ambiente, diga qual e **peça os arquivos prontos** em vez de improvisar.
- Se a cor principal do ícone mudar, ajuste `theme_color` e `background_color` do manifest e a meta de cor do tema, e confira o contraste.
- **Aumente `CACHE` em `public/sw.js`**: sem isso o app instalado continua mostrando o ícone antigo.
- Confira nas abas do navegador, no "Adicionar à tela inicial" do celular e na tela de instalação do app.

---

## 10. Critérios de aceite

- [ ] O Início mostra a contagem regressiva (menor), a chamada "Continue de onde parou", o **mapa por área, matéria e tópico com progresso** e os atalhos; qualquer tela está a no máximo 2 toques.
- [ ] O progresso vem do que o site avalia (domínio por tópico), usando as funções existentes, com módulo puro e testes; "sem dados" em vez de 0%.
- [ ] Nada fica bloqueado; a ordem é só recomendação.
- [ ] `/hoje` tem tudo o que a tela de hoje tinha, sem perda (blocos, revisão, checklist, aviso de termos, "Não consegui estudar hoje", Semana Final).
- [ ] Navegação nova no celular (barra inferior + "Mais") e no computador (barra lateral), com estado ativo e distintivos; páginas de professor e admin só para quem tem o papel.
- [ ] "Aulas vistas" funciona, fica separado do domínio, sincroniza com a conta e tem migração, `mergeStates` e testes.
- [ ] Interface nova aplicada a todas as telas, nos dois temas, em 360, 768 e 1280 px, sem rolagem horizontal.
- [ ] Mapa acessível por teclado e leitor de tela, sem depender só de cor; respeita `dataSaver` e movimento reduzido.
- [ ] Nenhum elemento de marca do Duolingo, Brilliant, Khan, Knowunity ou MindMeister foi copiado.
- [ ] Favicon e ícones trocados a partir do arquivo da equipe (ou fase adiada e registrada), com `CACHE` do `sw.js` aumentado.
- [ ] `test`, `lint` e `build` passam nos dois alvos; PWA e uso offline das abas principais continuam funcionando (inclua as rotas novas).
- [ ] `AGENTS.md` e `roadmap.md` atualizados.

---

## 11. Fases (uma por vez, um PR por fase)

15. **Proposta visual, sem código de produto.** Faça **2 opções** de Início (mapa e menu), cada uma em **celular e computador**, como uma página HTML estática em `docs/propostas/` (e, se possível, capturas). Use os dados reais do app como exemplo. A equipe escolhe uma (decisão 1). Aproveite para propor o nome das áreas do menu e a divisão da barra inferior.
16. **Estrutura e navegação.** Rotas `/` (Início, ainda simples) e `/hoje`; `CountdownCard` extraído; nova barra inferior + "Mais" e barra lateral no computador; atualização de testes, `OFFLINE_TABS`, `sw.js` e árvore de rotas. Nada perde função.
17. **Mapa de estudo.** `progress-map.ts` com testes; áreas, matérias, trilha de tópicos, "Continue de onde parou", cartão de detalhes e atalhos com informação viva.
18. **Aulas vistas.** Seção 6, com estado versão 4.
19. **Interface das demais telas** (seção 8), nos lotes A, B e C, **um PR por lote**.
20. **Favicon e ícones** (seção 9), quando o arquivo chegar.
21. **Fechamento.** Acessibilidade (teclado, leitor de tela, contraste), desempenho (tamanho do pacote, carregamento), revisão dos textos, teste das telas nos dois temas e tamanhos, e atualização de `AGENTS.md` e `roadmap.md`.

Ao fim de cada fase, descreva o que foi feito, os arquivos alterados, como testar, as capturas de tela e o que ficou pendente de decisão da equipe.

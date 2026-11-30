# PROMPT RETA ENEM — V4: CORES VIVAS E ACABAMENTO DA INTERFACE

> Este é o quarto prompt da série (V2 = fases 1–14, V3 = fases 15–21). Ele **soma** ao que já existe. Não refaz nem desfaz nada das fases 1–19. Numeração: **fases 22 a 27**.
> Leia também: `AGENTS.md`, `roadmap.md`, `docs/PROMPT-RETA-ENEM-V3-MAPA-E-INTERFACE.md` e `docs/propostas/README.md`.

---

## 0. Como trabalhar (igual às fases anteriores)

1. Uma fase por vez. Antes de cada uma, diga em 3 linhas o que vai fazer e quais arquivos vai tocar.
2. Uma branch por fase: `claude/faseNN-nome` + Pull Request. Só faça merge quando `bun run test`, `bun run lint` e `bun run build` passarem (e o build `RENDER=true` também).
3. **Nunca reescreva o histórico já publicado** (Lovable sincroniza com o GitHub).
4. Sem segredos no código. Sem instalar pacotes novos sem motivo forte (esta conta pode estar sem rede para `npm`/`pip`; se faltar algo, use o que já está instalado e avise).
5. Ao fim de cada fase: atualize `AGENTS.md` (o que mudou e por quê) e marque no `roadmap.md`.
6. **Não faça commit de capturas de tela de outros sites** (o repositório é público e há direitos autorais). Capturas do próprio app, sem dados pessoais, podem ir em `docs/propostas/`.

## 1. O problema

A equipe achou as cores atuais **"muito mortas"**. Diagnóstico feito no código (`src/styles.css`):

- cor primária com croma baixo (`oklch(0.5 0.1 180)`, um verde-azulado apagado);
- áreas com croma 0.09–0.15 (parecem desbotadas, sobretudo no tema claro);
- fundo bege quente (`oklch(0.975 0.008 85)`) com cartões quase da mesma cor: pouca separação entre as camadas;
- tema escuro com fundo cinza-esverdeado (`oklch(0.19 0.02 240)`), sem cor de destaque forte;
- tiles do Início com a mesma cor chapada, sem profundidade.

**Meta:** um visual mais vivo, alegre e energético **sem perder o tom sério** de estudo para o ENEM, e com acessibilidade AA.

## 2. O que NÃO muda (regras do projeto, continuam valendo)

- Nenhuma lógica, rota, estado, dado ou texto de regra é alterado. Esta etapa é **só visual** (tokens, estilos, pequenos componentes de apresentação).
- Nada de mascote, corações, "vidas" ou punição. Tom sério.
- **Não copiar a identidade de nenhuma referência:** nada de logo, mascote, ilustração, texto, tipografia proprietária ou o verde/roxo/azul exatos de marca. Usamos só *princípios* (ver seção 4).
- Acessibilidade: contraste AA, foco visível, informação nunca só por cor (ícone/texto junto), `prefers-reduced-motion` e `dataSaver` desligam animações e gradientes animados.
- Tema claro continua o padrão; o escuro continua opcional e precisa ficar tão bom quanto o claro.
- Fontes continuam Bricolage Grotesque (títulos) e Figtree (texto), salvo a equipe decidir outra coisa na fase 22.

## 3. Reaproveite o que existe (não recrie)

| Coisa | Onde está | O que fazer |
|---|---|---|
| Tokens de cor claro/escuro | `src/styles.css` (`:root`, `.dark`, `@theme inline`) | **Trocar valores aqui.** Quase tudo muda só nesse arquivo |
| Cores por área (`area-mat/nat/ling/hum/red`) | `src/styles.css` | Novos valores + variantes de texto (`-ink`) |
| Tiles do Início (`--tile-*`) | `src/styles.css`, `src/routes/index.tsx` | Novas cores + leve degradê e borda inferior |
| Nível de domínio | `src/components/MasteryBadge.tsx`, `src/lib/mastery-config.ts` | Rampa de 5 níveis mais legível |
| Ligas | `src/lib/league-config.ts` | Cor própria por liga (hoje depende dos tokens) |
| Gráficos | `src/components/ui/chart.tsx`, `chart-1..5` | Seguem as áreas |
| Cores fixas fora dos tokens | `src/lib/figures.ts` (53), `src/lib/avatars.ts` (11), `src/lib/error-page.ts` (8), `public/offline.html` (9), `src/components/map-bits.tsx` (2), `src/lib/questions-enem.ts` e `questions-depth.ts` (SVG de figuras), `public/favicon.svg`, `public/manifest.webmanifest`, meta `theme-color` em `src/routes/__root.tsx`, `ExternalResourceLink.tsx` (`amber-500`) | Revisar um por um (fase 26) |
| Botões "de apertar" (borda inferior) | `.card-soft`, tiles (`boxShadow: 0 5px 0 color-mix(...)`) | Padronizar em utilitário único |

## 4. Direção visual (inspirações, sem copiar)

Use **o princípio**, não o produto:

- **Brilliant:** superfícies limpas, muito branco, uma cor forte de destaque, tipografia grande e confiante.
- **Duolingo:** cores saturadas e alegres, botões com "borda inferior" (efeito 3D de apertar), feedback claro de acerto/erro. *Sem* mascote, vidas ou tom infantil.
- **Khan Academy:** clareza, hierarquia por área do conhecimento, cor por matéria.
- **Knowunity / MindMeister:** cartões coloridos, ícones grandes, mapa/trilha visual.
- **Headspace / Calm:** degradês suaves, cantos bem arredondados, sensação de calma e foco.
- **Linear / Raycast:** modo escuro de verdade (azul-marinho profundo + acento saturado), bordas finas, brilho sutil.
- **Stripe:** degradês elegantes, tipografia bem espaçada, detalhes de 1 px.
- **Notion / Apple:** neutros limpos, muito espaço, poucas sombras, tudo alinhado.
- Galerias para consulta (só olhar): Awwwards, Mobbin.

Princípios práticos a aplicar:

1. **Croma mais alto** nas cores de destaque (0.14–0.22 em vez de 0.09–0.15), mantendo luminosidade que passe AA.
2. **Neutros mais frios e limpos** no tema claro (matiz ~200–250, croma ≤ 0.01) para as cores vivas "saltarem".
3. **Camadas bem separadas:** fundo levemente tingido, cartões brancos, borda de 1 px visível.
4. **Escuro azul-marinho profundo** (matiz ~262) com acentos claros e saturados.
5. **Profundidade discreta:** degradê suave nos tiles e nos cabeçalhos, borda inferior nos botões. Nada de sombras pesadas.
6. **Uma cor de destaque secundária** (dourado, ligado à barra do favicon) para conquistas, sequência e metas.

## 5. Paletas candidatas (já com contraste calculado)

Os valores abaixo foram calculados com a fórmula WCAG 2.x a partir de oklch → sRGB. **Refaça o cálculo no seu ambiente** (script em `scripts/contrast.mjs`, criado na fase 22) antes de aplicar. Valores marcados "fora de gama" caem um pouco fora do sRGB e são recortados; o hex indicado já é o resultado recortado, e é com ele que se mede o contraste.

### Proposta A — "Verde-vivo" (continua a identidade do favicon `#007565`)

Mantém o verde-azulado como cor da marca, só que mais vivo, e acrescenta o dourado do favicon como destaque.

**Tema claro**

| Token | oklch | ~hex | Contraste |
|---|---|---|---|
| `background` | `oklch(0.985 0.006 200)` | `#f7fbfb` | — |
| `card` | `oklch(1 0 0)` | `#ffffff` | — |
| `foreground` | `oklch(0.22 0.04 255)` | `#0d1b2d` | 16,6:1 no fundo |
| `muted-foreground` | `oklch(0.46 0.03 255)` | — | 6,8:1 |
| `primary` | `oklch(0.52 0.14 178)` | `#008169` | texto branco 4,8:1 |
| `primary-press` | `oklch(0.42 0.12 178)` | `#00614d` | 7,2:1 |
| `gold` (conquistas) | `oklch(0.78 0.16 85)` | `#e6ad00` | só como preenchimento; texto sobre ele em `foreground` |
| `area-mat` | `oklch(0.52 0.2 262)` | `#1f5ed9` | 5,5:1 |
| `area-nat` | `oklch(0.55 0.16 150)` | `#008a39` | 4,3:1 (preenchimento; para texto use a variante `-ink` mais escura) |
| `area-ling` | `oklch(0.6 0.2 38)` | `#dd4300` | 4,1:1 (idem) |
| `area-hum` | `oklch(0.62 0.15 80)` | `#b47900` | 3,5:1 (idem) |
| `area-red` | `oklch(0.56 0.22 15)` | `#d60b49` | 5,0:1 |
| `destructive` | `oklch(0.55 0.22 25)` | `#d40924` | 5,2:1 |

**Tiles com texto branco** (todos ≥ 4,5:1): pri `oklch(0.5 0.14 178)` · mat `oklch(0.5 0.2 262)` · nat `oklch(0.5 0.15 150)` · ling `oklch(0.58 0.2 38)` · hum `oklch(0.55 0.14 80)` · red `oklch(0.52 0.21 15)`.

**Tema escuro** (fundo `oklch(0.17 0.035 262)` = `#070f1f`, card `oklch(0.215 0.04 262)` = `#0f192c`; como o card quase não se separa do fundo, **use borda de 1 px** `oklch(0.3 0.04 262)`):
primary `oklch(0.78 0.15 178)` (10,3:1) · gold `oklch(0.85 0.16 90)` (12,1:1) · mat `oklch(0.74 0.16 262)` (8,0:1) · nat `oklch(0.8 0.18 150)` (11,0:1) · ling `oklch(0.78 0.17 45)` (8,5:1) · hum `oklch(0.85 0.15 85)` (12,0:1) · red `oklch(0.74 0.18 12)` (7,4:1) · foreground `oklch(0.96 0.01 250)` (17,1:1) · muted-foreground `oklch(0.74 0.03 255)` (8,3:1). Texto escuro sobre `primary` do escuro: 10:1.

### Proposta B — "Índigo-vivo" (mais ousada, muda a cor da marca)

Mesma estrutura da A, mas com `primary` `oklch(0.5 0.2 275)` (`#484dd2`, texto branco 6,4:1), acento secundário `oklch(0.62 0.2 320)` (só preenchimento, 3,9:1) e o dourado como conquista. Escuro: primary `oklch(0.76 0.14 275)`. **Só escolha a B se a equipe decidir trocar a cor do favicon junto**, porque o "RE" verde com barra dourada deixaria de combinar.

### Cores de estado (as duas propostas)

`success` `oklch(0.55 0.16 150)` (4,3:1 como preenchimento; texto use `-ink`) · `warning` `oklch(0.6 0.15 70)` · `destructive` como acima. Sempre com ícone e texto junto.

### Rampa de domínio (5 níveis, ordem fixa, nunca só cor)

Não iniciado (cinza frio) → Iniciante (azul claro) → Intermediário (turquesa) → Avançado (verde vivo) → Dominado (dourado, com ícone de estrela). Cada nível: fundo suave (`/15`), texto na variante `-ink` e **ícone próprio**.

## 6. Decisões da equipe (★ = padrão se ninguém responder)

1. **Paleta:** ★ A (verde-vivo, combina com o favicon) · B (índigo-vivo).
2. **Tema escuro:** ★ azul-marinho profundo (acima) · manter cinza-esverdeado atual, só mais vivo.
3. **Degradês:** ★ sutis nos tiles e no cabeçalho do Início · nenhum (tudo chapado).
4. **Botões com borda inferior (efeito de apertar):** ★ em todos os botões primários e tiles · só nos tiles.
5. **Favicon novo:** a equipe vai entregar. Se a cor principal dele for diferente de `#007565`, **a paleta se ajusta a ele** (mantenha as luminosidades e os contrastes; troque só o matiz).

Se uma decisão ficar sem resposta, siga o ★ e registre no `AGENTS.md`.

---

## 7. Fases

### Fase 22 — Proposta visual (sem mexer no app)
- Criar `scripts/contrast.mjs` (oklch → sRGB → contraste WCAG; lê uma lista de pares e falha se algum estiver abaixo de 4,5:1 para texto ou 3:1 para elementos gráficos).
- Gerar `docs/propostas/cores.html`: página estática que mostra as **duas paletas** (claro e escuro): amostras, tiles, botões, cartão de questão, emblemas de domínio, ligas, gráfico e pentágono, com a razão de contraste de cada par. Nenhum arquivo do app muda.
- Atualizar `docs/propostas/README.md` com a seção "Fase 22: cores".
- **Parar e aguardar a escolha da equipe** (decisões da seção 6). PR separado.

### Fase 23 — Tokens e base (a troca de cores em si)
- Trocar os valores em `src/styles.css` (claro e escuro) pela paleta escolhida. Criar variantes `-ink` (texto) das áreas e dos estados, e `gold`.
- Ajustar `border`, `border-strong`, `input` e `ring` para a nova separação de camadas.
- Criar utilitário único para botão/cartão "de apertar" (borda inferior) e usá-lo no que já usa `box-shadow` à mão.
- Atualizar `theme-color` em `src/routes/__root.tsx` e `theme_color`/`background_color` em `public/manifest.webmanifest`.
- **Subir o `CACHE` em `public/sw.js`.**
- Teste: o script de contraste roda como teste Vitest (`src/test/contrast.test.ts`) lendo os tokens e **quebra o build** se algum par ficar abaixo do mínimo.

### Fase 24 — Aplicação nas telas (lotes, só apresentação)
- **Lote A:** Início (cabeçalho do contador, tiles com degradê sutil, "Continue de onde parou", mapa de estudo) e `/hoje`.
- **Lote B:** Conteúdos, página de tópico, Aulas, Questões, Simulado (alternativas, acerto/erro, barra de progresso).
- **Lote C:** Desempenho (pentágono, gráficos), Ranking, Perfil, Cronograma, Onboarding, telas de conta/termos.
- Trocar o `amber-500` de `ExternalResourceLink.tsx` por token (`warning`).
- Para cada lote: PR, e **capturas antes/depois** do próprio app (celular 360 px e computador 1280 px; claro e escuro) em `docs/propostas/` **sem dados pessoais**.

### Fase 25 — Domínio, ligas, conquistas e feedback
- Rampa de domínio (seção 5) em `MasteryBadge.tsx`, no mapa e no pentágono, com ícone por nível.
- Cor e ícone por liga em `league-config.ts` (sem mascote), conquistas com `gold`.
- Feedback de resposta: acerto = verde + ícone de check + texto; erro = vermelho + ícone + texto. Micro-animação curta (≤ 200 ms), desligada em `prefers-reduced-motion` e `dataSaver`.
- Confete de `/hoje` continua, com as cores novas, e também respeita `dataSaver`/reduced-motion (se ainda não respeitar, corrigir).

### Fase 26 — Cores fora dos tokens
- Revisar `figures.ts`, `avatars.ts`, `error-page.ts`, `offline.html`, `map-bits.tsx` e os SVG de figuras das questões.
- **Figuras das questões não podem mudar de significado** (cores de gráfico/legenda de uma questão fazem parte do enunciado). Só ajuste fundo/tinta se continuar legível e se o gabarito não depender da cor; na dúvida, não mexa e registre.
- Avatares: nova paleta de fundos, mesmas figuras. Garantir que o branco sobre o fundo passe 4,5:1.
- `offline.html` e página de erro: não usam o CSS do app, então copiar os valores novos à mão e comentar de onde vêm.
- Favicon: se a equipe já entregou o novo, aplicar (todos os tamanhos, `sw.js` `CACHE`). Se não, **não inventar**: manter o atual e deixar nota no `AGENTS.md`.

### Fase 27 — Fechamento
- Conferir contraste de **todas** as telas nos dois temas (script + olhar nas capturas), foco visível, uso só-por-cor, `dataSaver` e `prefers-reduced-motion`.
- Rodar `bun run test`, `lint`, `build` (normal e `RENDER=true`) e `check:lessons`.
- Atualizar `AGENTS.md` (nova paleta, tokens `-ink`, `gold`, utilitário de botão, regra "nunca cor fixa fora de `styles.css`") e `roadmap.md`.
- Lista final: o que mudou, o que ficou de fora e o que depende da equipe (favicon).

---

## 8. Critérios de aceite

- [ ] Nenhuma mudança de lógica, rota, estado ou dado. `src/test/state-migration.test.ts` e demais testes continuam passando sem alteração.
- [ ] Todos os pares texto/fundo ≥ 4,5:1 e elementos gráficos ≥ 3:1, nos dois temas, **medidos pelo script** (não a olho).
- [ ] Nada depende só de cor: acerto/erro, níveis de domínio e ligas têm ícone ou texto.
- [ ] Tema escuro com cartões separados do fundo por borda.
- [ ] `grep` por `#`, `rgb(`, `oklch(` e classes de paleta do Tailwind (`amber-500` etc.) fora de `src/styles.css` só retorna os casos justificados e comentados (figuras de questões, offline.html, página de erro).
- [ ] `sw.js` `CACHE` subido; `theme-color` e manifesto atualizados.
- [ ] Nenhum logo, mascote, ilustração, texto ou captura de site de referência no repositório.
- [ ] Animações desligam com `prefers-reduced-motion` e `dataSaver`.
- [ ] Build normal e `RENDER=true` passam.

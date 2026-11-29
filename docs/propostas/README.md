# Propostas visuais

## Fase 15: novo Início (mapa e menu)

`inicio.html` mostra as duas opções do novo Início, **A · Trilha** e **B · Cartões**:
- em celular (360 px), tablet (768 px) e computador (1280 px);
- nos temas claro e escuro;
- com um aluno com histórico e com um aluno novo ("Por onde você quer começar?").

Para ver, baixe o arquivo e abra no navegador. O GitHub mostra só o código. A página não muda nada no app: é só a proposta para a equipe escolher (decisão 1 do `docs/PROMPT-RETA-ENEM-V3-MAPA-E-INTERFACE.md`).

**Dados:** os tópicos, as matérias, a incidência, a data do ENEM 2027, as ligas e os níveis de domínio vêm de `src/lib`. O aluno de exemplo tem um histórico de respostas criado para a demonstração. O nível de cada tópico foi calculado com as funções reais (`topicMastery`, `reviewsDue`, `pendingTopics`, `leagueOf`).

**Identidade:** cores, fontes e o ícone "RE" são os do próprio app. Os ícones são do `lucide`, que o app já usa. As referências externas (Khan Academy, Duolingo, Knowunity, Brilliant) inspiraram só a organização. Nenhum logo, mascote, ilustração, cor de marca ou texto delas foi usado, e as capturas de tela dessas referências não estão no repositório.

**Decisão da equipe:** opção **B · Cartões**, com o tema claro como padrão (o escuro continua opcional) e pensada para celular, tablet e computador. No computador, a navegação é a barra em pílula no topo. A fase 16 já segue essa escolha.

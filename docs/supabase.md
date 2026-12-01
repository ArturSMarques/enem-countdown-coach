# Contas no Supabase: configuração

As contas são **opcionais**: sem elas, o Reta Enem continua funcionando com tudo no aparelho. Com elas, o progresso fica guardado no Supabase e vai junto para outros aparelhos. As decisões da equipe foram: Supabase (decisão 1) e cadastro aberto com confirmação do responsável por e-mail (decisão 2).

O código está em:
- `src/lib/supabase.ts` e `src/lib/account-store.ts`: login e salvamento do progresso;
- `src/routes/entrar.tsx`, `perfil.tsx`, `responsavel.tsx` e `nova-senha.tsx`: as telas;
- `supabase/migrations/0001_contas.sql`: o banco e as regras de acesso.

## 1. Criar as tabelas e as regras (uma vez)

1. No Supabase, abram o projeto e cliquem em **SQL Editor → New query**.
2. Colem **todo** o conteúdo de `supabase/migrations/0001_contas.sql` e cliquem em **Run**.
3. Deve aparecer **"Success. No rows returned"**.

Pode rodar de novo sem problema.

O SQL cria:
- `profiles`: apelido, avatar, se a pessoa é maior de idade, e-mail do responsável e autorização;
- `progress`: uma cópia do progresso.

E garante que:
- cada pessoa só vê os próprios dados;
- o aluno não consegue se autorizar sozinho;
- o progresso de menor de idade só vai para o servidor depois da autorização;
- excluir a conta apaga tudo.

## 2. Endereços do site

Em **Authentication → URL Configuration**:
- **Site URL:** o endereço oficial do site, o mesmo serviço do Render ligado à `main` (ex.: `https://retaenem.com.br`).
- **Redirect URLs:** acrescentem o endereço oficial com `/**` no fim e o da prévia (ex.: `https://enem-countdown-coach-preview-14.onrender.com/**`).

Os links dos e-mails só voltam para endereços desta lista.

## 3. E-mails: leiam antes de testar

O envio grátis do Supabase, pela documentação oficial ("Custom SMTP"):
- **só entrega para endereços da equipe do projeto** (*Organization → Team*);
- tem limite de **2 e-mails por hora**;
- **não é feito para uso real**.

Na prática:
- **Testar o cadastro com e-mails da equipe:** convidem os e-mails de quem vai testar em *Organization settings → Team*.
- **Contas de colegas fora da equipe**, enquanto não houver um provedor de e-mail: desliguem a confirmação de e-mail em *Authentication → Sign In / Providers → Email → Confirm email*. Assim o aluno entra logo depois de criar a conta, mas não fica comprovado que o e-mail é dele.
- **Menores de idade:** o link de autorização vai para o e-mail do responsável. Com o envio grátis, ele **só chega se o responsável estiver na equipe**. Para uso real com menores, configurem um provedor de e-mail em *Authentication → Emails → SMTP Settings*, por exemplo o Resend, com o domínio `retaenem.com.br`.

## 3.1 Provedor de e-mail com o Resend (para funcionar com qualquer e-mail)

> **Feito.** O domínio `retaenem.com.br` está verificado no Resend (registros `resend._domainkey`, `send`, `rsend` e `_dmarc` no Registro.br), o Supabase envia por `smtp.resend.com` com o remetente `nao-responda@retaenem.com.br`, e a confirmação de e-mail está ligada. Os passos abaixo ficam como referência.

Com um provedor, os e-mails chegam para qualquer endereço (Gmail, Outlook…), inclusive o link dos responsáveis. O código do app não muda. Os limites do plano grátis do Resend mudam com o tempo: confiram no site.

**No Resend:**
1. Criem a conta em https://resend.com. Dá para entrar com o GitHub.
2. Em **Domains → Add Domain**, digitem `retaenem.com.br`.
3. O Resend mostra alguns registros de DNS (do tipo TXT e MX). Abram o painel onde o domínio foi registrado (por exemplo, o Registro.br) e criem esses registros exatamente como aparecem.
4. Voltem ao Resend e cliquem em **Verify**. A verificação pode levar de alguns minutos a algumas horas.
5. Em **API Keys → Create API Key**, criem uma chave com permissão **Sending access** e copiem. Essa chave é **secreta**: ela só vai no painel do Supabase (passo abaixo). Nunca no chat, no código ou no GitHub.

**No Supabase:**
1. Abram **Authentication → Emails → SMTP Settings** e liguem **Enable custom SMTP**.
2. Preencham os campos. Os dados do servidor aparecem na própria página de SMTP do Resend; se forem diferentes destes, vale o que estiver lá.
   - **Sender email:** `nao-responda@retaenem.com.br`
   - **Sender name:** `Reta Enem`
   - **Host:** `smtp.resend.com`
   - **Port:** `465`
   - **Username:** `resend`
   - **Password:** a API key do Resend
3. Cliquem em **Save**.
4. Em **Authentication → Rate Limits**, confiram o limite de e-mails por hora e ajustem se precisarem de mais.
5. Liguem de novo **Confirm email**, caso tenha sido desligado para os testes.

**Para testar:** criem uma conta com um Gmail que **não** esteja na equipe. O e-mail de confirmação deve chegar; se não aparecer, olhem a caixa de spam.

## 4. Textos dos e-mails, em português

Em **Authentication → Emails → Templates**, troquem o assunto e o corpo de cada e-mail. Mantenham `{{ .ConfirmationURL }}` exatamente assim.

**Confirm signup**
- **Assunto:** `Confirme sua conta no Reta Enem`
- **Corpo:**
  ```html
  <p>Olá! Você criou uma conta no Reta Enem.</p>
  <p><a href="{{ .ConfirmationURL }}">Confirmar meu e-mail</a></p>
  <p>Se não foi você, ignore este e-mail.</p>
  ```

**Magic link.** Usado só para o **responsável** autorizar:
- **Assunto:** `Autorização para a conta de estudos no Reta Enem`
- **Corpo:**
  ```html
  <p>Olá! Um estudante menor de idade criou uma conta no Reta Enem, um app gratuito de estudos para o ENEM, e indicou este e-mail como responsável.</p>
  <p><a href="{{ .ConfirmationURL }}">Ver o pedido e autorizar</a></p>
  <p>Com a autorização, o progresso fica salvo na conta, o estudante participa do ranking (só com o apelido) e pode entrar numa turma de professor, que vê apenas um resumo do estudo. O app não pede nome, telefone nem escola do estudante. Você pode retirar a autorização quando quiser. Se não reconhece este pedido, ignore este e-mail.</p>
  ```

**Reset password**
- **Assunto:** `Nova senha no Reta Enem`
- **Corpo:**
  ```html
  <p>Recebemos um pedido para criar uma senha nova.</p>
  <p><a href="{{ .ConfirmationURL }}">Criar senha nova</a></p>
  <p>Se não foi você, ignore este e-mail.</p>
  ```

**Change email address**
- **Assunto:** `Confirme seu novo e-mail no Reta Enem`
- **Corpo:**
  ```html
  <p><a href="{{ .ConfirmationURL }}">Confirmar o novo e-mail</a></p>
  ```

## 5. Ligar as contas no site (Render)

No serviço do Render ligado à `main`, abram **Environment → Add Environment Variable** e criem:

| Nome | Valor |
|---|---|
| `VITE_SUPABASE_URL` | a *Project URL* (`https://ywxojviayappbetedkcp.supabase.co`) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | a *publishable key* (`sb_publishable_...`) |

Depois, cliquem em **Manual Deploy → Deploy latest commit**. As variáveis entram no momento do build.

Sem essas variáveis, o site funciona como antes, sem a opção de conta.

**Nunca** coloquem a chave **secret** (`sb_secret_...` ou `service_role`) no Render, no código ou no chat. O app não precisa dela.

## 5.1 Entrar com o Google (opcional)

Quem entra com o Google não precisa do e-mail de confirmação: o Google já garante que o endereço é da pessoa. No primeiro acesso, o app pede o apelido, o avatar, a idade, o e-mail do responsável (para menores) e o aceite dos termos.

**No SQL Editor**, rodem também `supabase/migrations/0002_login_google.sql`. Ele cria a função que completa o cadastro.

**No Google Cloud** (console.cloud.google.com):
1. Criem um projeto `Reta Enem`.
2. Na tela de consentimento OAuth (*Branding*), preencham:
   - **Tipo:** Externo.
   - **Nome:** `Reta Enem`.
   - **Domínio autorizado:** `retaenem.com.br`. Se aceitar, também `ywxojviayappbetedkcp.supabase.co`; o `supabase.co` puro não é aceito.
   - **Links:** a página inicial, `/privacidade` e `/termos`.
   - **Permissões:** só `email`, `profile` e `openid`.
   - Para liberar para todos, cliquem em **Publicar app**. Em modo de teste, só entram os *Test users*.
3. Em **Credenciais → Criar credenciais → ID do cliente OAuth → Aplicativo da Web**, preencham:
   - **Origens JavaScript:** `https://retaenem.com.br`, `https://www.retaenem.com.br` e o endereço da prévia.
   - **URI de redirecionamento:** `https://ywxojviayappbetedkcp.supabase.co/auth/v1/callback`.
4. Copiem o **ID do cliente** e a **chave secreta**. A chave secreta só aparece uma vez: se perderem, abram o cliente e usem **Adicionar chave secreta**.

**No Supabase:** em **Authentication → Sign In / Providers → Google**, liguem a opção e colem o **Client ID** e o **Client Secret**. A chave secreta vai só nesse campo.

## 5.2 Ranking (fase 12)

1. No **SQL Editor**, rodem `supabase/migrations/0003_ranking.sql` (New query → colar → Run).
2. Em seguida, rodem `supabase/gabarito.sql`: é o gabarito das questões, que o servidor usa para conferir as respostas. Ninguém consegue ler essa tabela pelo app.
3. **Sempre que questões entrarem no banco** (ou uma questão nova for marcada como `revisada: true`): rodem `bun run gabarito` e rodem de novo o `supabase/gabarito.sql` no Supabase. Um teste (`src/test/ranking.test.ts`) avisa se o arquivo ficou desatualizado. Questão que não está no gabarito do servidor funciona normalmente no app, só não pontua no ranking.

**Para a equipe acompanhar (Table Editor):**

- `suspeitas`: casos anotados automaticamente (`muitas_rapidas`: 10 ou mais respostas em menos de 3 s na mesma hora; `limite_atingido`: passou de um limite; `acertos_demais`: 30 ou mais respostas na hora com 95% ou mais de acerto). Ninguém é punido automaticamente: são só pistas. Depois de olhar, marquem `revisada = true`.
- `respostas`: cada resposta com o ponto ganho e, quando valeu 0, o `motivo` (`rapida`, `sem_tempo`, `repetida`, `limite_minuto`, `limite_hora`, `limite_dia`).
- Para **tirar alguém do ranking** por trapaça, em `profiles` marquem `sinalizado = true` (e `false` para devolver). O aluno vê "conta em revisão" e continua usando o app normalmente.
- Apelido impróprio: troquem o `apelido` em `profiles`.

As regras (3 s, 24 h, 30 por minuto, 600 pontos por hora, 2.000 por dia) estão em `src/lib/ranking-config.ts` e no próprio SQL. Para mudar, alterem os dois e rodem o 0003 de novo.

## 5.3 Professores, turmas e curadoria (fase 13)

1. No **SQL Editor**, rodem `supabase/migrations/0004_professores.sql`.
2. **Primeiro administrador:** a pessoa cria a conta normalmente no site (maior de 18 anos). Depois, no SQL Editor, rodem trocando o apelido:

   ```sql
   insert into public.papeis (user_id, papel)
   select id, 'admin' from public.profiles where lower(apelido) = lower('APELIDO_DA_PESSOA')
   on conflict do nothing;
   ```

3. Esse administrador entra no site, abre **Perfil → Administração** (`/admin`), procura as contas pelo apelido e marca **Professor** e/ou **Curador de aulas**. Só contas de maiores de 18 anos recebem papéis. Ninguém consegue se dar um papel pelo app.
4. Professores e curadores definem o **nome público** no painel ("Prof. Ana Souza"). É ele que os alunos veem na turma e no selo das aulas.
5. **Turmas:** em `/professor`, o professor cria a turma e passa o código de 6 caracteres. O aluno entra em **Perfil → Turmas**, vê o que o professor vai ver e confirma. O professor vê um resumo por aluno (último estudo, dias, minutos, questões, acerto, áreas e pendências), nunca as respostas uma a uma nem o e-mail.
6. **Aulas:** em `/curadoria`, o curador cola links, aprova, recusa, reordena e marca a recomendada. Para trazer as candidatas da API, rodem `supabase/aulas-candidatas.sql` (gerado por `bun run aulas:candidatas`, ver `docs/aulas.md`).

No Table Editor: `papeis` (quem tem qual papel e quem concedeu), `turmas` e `turma_alunos`, `resumos` (o resumo que o aluno envia) e `aulas` (com quem aprovou e quando).

## 5.4 Feedback e lembretes por e-mail (fase 14)

**Feedback** ("Reportar erro" e "Dar sugestão"):
1. No **SQL Editor**, rodem `supabase/migrations/0005_feedback_lembretes.sql`.
2. As mensagens aparecem para os administradores em **/admin → Feedback**. Lá dá para marcar como resolvida e escrever uma nota.

**Lembretes** (o aluno liga no Perfil, escolhe horário e dias):
1. No Resend, criem uma **segunda chave** em **API Keys → Create API Key**, com o nome `lembretes`, a permissão **Sending access** e o domínio `retaenem.com.br`. Usem uma chave separada da do SMTP: assim dá para trocar uma sem mexer na outra.
2. Guardem essa chave no **Vault** do Supabase (o cofre de segredos), com o nome exato `resend_lembretes`.
   - Pela tela: procurem **Vault** no menu do projeto (fica em *Integrations → Vault*), cliquem em **Add new secret**, ponham o nome `resend_lembretes` e colem a chave.
   - Se não acharem a tela, no SQL Editor rodem `select vault.create_secret('COLE_A_CHAVE_AQUI', 'resend_lembretes');` e depois **apaguem essa consulta** da lista de consultas salvas.
   - A chave nunca vai para o código, o GitHub ou o chat.
3. No SQL Editor, rodem `supabase/lembretes-agendar.sql`. Ele liga as extensões `pg_cron` e `pg_net` e agenda o envio a cada 15 minutos.
4. Testem: no site, em **Perfil → Lembretes por e-mail**, liguem, cliquem em **Salvar** e depois em **Enviar um teste agora**.

Como funciona:
- O lembrete sai uma vez por dia, no horário escolhido (06:00 a 22:45, horário de Brasília), só nos dias marcados, e **não sai se o plano do dia já estiver concluído**.
- Cada rodada envia no máximo 50 lembretes. Os limites de envio do plano grátis do Resend mudam com o tempo: confiram no site do Resend se a turma crescer.
- Todo e-mail tem o link `retaenem.com.br/descadastrar?t=…`, que desliga os lembretes com um clique, sem entrar na conta.
- Para conferir os envios: `select * from cron.job_run_details order by start_time desc limit 10;` e `select id, status_code, content from net._http_response order by id desc limit 10;`. Para parar tudo: `select cron.unschedule('reta-enem-lembretes');`.

## 5.5 Contato nos lembretes (0006)

1. No **SQL Editor**, rodem `supabase/migrations/0006_contato.sql`. Ele só troca o texto do lembrete: o rodapé passa a mostrar `contato@retaenem.com.br`. Pode rodar de novo sem problema.
2. Testem em **Perfil → Lembretes por e-mail → Enviar um teste agora**: o e-mail deve terminar com "Dúvidas: contato@retaenem.com.br".
3. O endereço `contato@` só recebe: as mensagens são repassadas pelo ImprovMX para o Gmail da equipe (registros MX `mx1`/`mx2.improvmx.com.` no Registro.br). **Não apaguem** os registros do Resend (`resend._domainkey`, `send`, `_dmarc`) ao mexer no DNS.

## 5.6 Manter o site acordado (Render grátis)

No plano grátis, o Render "adormece" o site depois de 15 minutos sem visitas, e a primeira visita seguinte demora. O Supabase pode visitar o site sozinho para evitar isso.

1. **Antes**, apaguem no Render os previews antigos: o plano grátis dá ~750 horas por mês para a conta toda, e cada serviço gasta horas desse total.
2. No **SQL Editor**, rodem `supabase/manter-acordado.sql`. Ele visita `https://retaenem.com.br/robots.txt` (26 bytes) a cada 10 minutos, **das 6h às 23h50 de Brasília**. Isso dá ~570 h por mês e sobra para os previews. De madrugada o site pode dormir.
3. Conferir: `select * from cron.job where jobname = 'reta-enem-manter-acordado';` e, depois de uns minutos, `select id, status_code, created from net._http_response order by id desc limit 10;` (as visitas aparecem com `status_code` 200).
4. Parar: `select cron.unschedule('reta-enem-manter-acordado');`
5. 24 horas por dia: no arquivo, troquem o horário por `'*/10 * * * *'` e rodem de novo. Isso usa ~744 h por mês, quase todas as horas grátis, e os previews do Render ficam sem horas.

## 6. Conferir

- `bun run test` cobre, sem internet: as regras do cadastro, a junção do progresso do aparelho com o da conta, os avatares e as conquistas.
- As regras de acesso do SQL foram testadas num PostgreSQL local que imita o Supabase, em 19 cenários: quem vê o quê, autorização, revogação e exclusão.
- A fase 14 (0005) foi testada do mesmo jeito, em 44 cenários: feedback com e sem conta (limites por hora, tamanho, tipos), só o admin lê e resolve; lembretes só para quem salva o progresso, horário e dias válidos, teste limitado a 1 a cada 10 minutos, envio pelo Resend com a chave do Vault, uma vez por dia, sem envio quando o plano do dia já foi concluído, link de parar sem conta, e apagamento ao revogar ou excluir a conta.
- A fase 13 (0004) foi testada do mesmo jeito, em 67 cenários: papéis só pelo admin e só para adultos, admin não tira o próprio papel, turma exige nome público, código válido, menor sem autorização não entra, professor de outra turma e aluno comum não veem resumos, revogação tira das turmas e apaga o resumo, curadoria (aprovar exige nome, uma recomendada por tópico, ordem, recusar some para os alunos) e visitantes leem só as aulas aprovadas.
- O ranking (0003) foi testado do mesmo jeito, em 42 cenários: pontos calculados pelo servidor, 0 ponto para resposta rápida, sem tempo, repetida ou acima dos limites, lote grande recusado, menor sem autorização bloqueado, gabarito e suspeitas fechados, conta sinalizada e quem escolheu não aparecer fora do ranking, semana/mês/geral e apagamento ao revogar ou excluir a conta.

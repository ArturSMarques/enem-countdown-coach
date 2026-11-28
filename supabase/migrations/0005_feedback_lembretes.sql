-- Reta Enem — fase 14: feedback no site e lembretes de estudo por e-mail.
-- Rode depois do 0001 a 0004 (SQL Editor → New query → colar → Run). Pode rodar de novo.
-- Para os lembretes saírem de fato, depois rodem supabase/lembretes-agendar.sql (docs/supabase.md, 5.4).
--
-- Regras principais
-- * Feedback: qualquer pessoa envia (com ou sem conta). Sem conta, nada identifica quem enviou; com
--   conta, fica o vínculo com a conta para a equipe poder entender o contexto. Limites por hora e
--   tamanho máximo do texto evitam spam. Só administradores leem e marcam como resolvido.
-- * Lembretes: só para contas que já salvam o progresso (adulto ou menor autorizado). O aluno escolhe
--   o horário (06:00 a 22:45, de 15 em 15 minutos) e os dias. Todo e-mail traz um link para parar os
--   lembretes, que funciona sem entrar na conta. A chave do Resend fica no Vault do Supabase.
-- Os números abaixo estão também em src/lib/feedback.ts e src/lib/reminders.ts (um teste confere).

-- ---------------------------------------------------------------------------
-- Feedback
-- ---------------------------------------------------------------------------
create table if not exists public.feedback (
  id bigint generated always as identity primary key,
  user_id uuid references auth.users (id) on delete set null,
  tipo text not null check (tipo in ('gabarito', 'enunciado', 'explicacao', 'sugestao', 'outro')),
  questao text check (questao is null or questao ~ '^[a-z0-9-]{1,60}$'),
  pagina text check (pagina is null or char_length(pagina) <= 200),
  texto text not null check (char_length(texto) between 3 and 1000),
  criado_em timestamptz not null default now(),
  resolvido boolean not null default false,
  resolvido_por uuid references auth.users (id) on delete set null,
  resolvido_em timestamptz,
  nota text check (nota is null or char_length(nota) <= 500)
);
create index if not exists feedback_abertos on public.feedback (resolvido, criado_em desc);
create index if not exists feedback_usuario on public.feedback (user_id, criado_em desc);
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;

create or replace function public.enviar_feedback(
  p_tipo text, p_questao text, p_pagina text, p_texto text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_por_conta_hora constant int := 10;
  max_sem_conta_hora constant int := 60;
  texto text := trim(coalesce(p_texto, ''));
  uid uuid := auth.uid();
begin
  if char_length(texto) < 3 then
    raise exception 'Escreva um pouco mais (pelo menos 3 letras).';
  end if;
  if char_length(texto) > 1000 then
    raise exception 'O texto pode ter até 1000 caracteres.';
  end if;
  if uid is not null then
    if (select count(*) from public.feedback
        where user_id = uid and criado_em > now() - interval '1 hour') >= max_por_conta_hora then
      raise exception 'Você já enviou muitas mensagens agora. Tente de novo mais tarde.';
    end if;
  else
    -- Sem conta não há como saber quem é: o limite vale para todos os envios sem conta juntos.
    perform pg_advisory_xact_lock(hashtextextended('feedback:anon', 0));
    if (select count(*) from public.feedback
        where user_id is null and criado_em > now() - interval '1 hour') >= max_sem_conta_hora then
      raise exception 'Muitas mensagens no momento. Tente de novo mais tarde.';
    end if;
  end if;
  insert into public.feedback (user_id, tipo, questao, pagina, texto)
  values (
    uid,
    p_tipo,
    nullif(trim(coalesce(p_questao, '')), ''),
    left(nullif(trim(coalesce(p_pagina, '')), ''), 200),
    texto
  );
  return true;
end;
$$;

-- Equipe: lista (abertos ou resolvidos) e marcar como resolvido.
create or replace function public.admin_feedback(p_resolvidos boolean)
returns table (
  id bigint, tipo text, questao text, pagina text, texto text, criado_em timestamptz,
  apelido text, resolvido boolean, resolvido_em timestamptz, nota text
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.tem_papel('admin') then
    raise exception 'Só administradores.';
  end if;
  return query
    select f.id, f.tipo, f.questao, f.pagina, f.texto, f.criado_em, p.apelido,
           f.resolvido, f.resolvido_em, f.nota
    from public.feedback f
    left join public.profiles p on p.id = f.user_id
    where f.resolvido = coalesce(p_resolvidos, false)
    order by f.criado_em desc
    limit 200;
end;
$$;

create or replace function public.admin_resolver_feedback(p_id bigint, p_resolvido boolean, p_nota text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tem_papel('admin') then
    raise exception 'Só administradores.';
  end if;
  update public.feedback
  set resolvido = coalesce(p_resolvido, true),
      resolvido_por = case when coalesce(p_resolvido, true) then auth.uid() end,
      resolvido_em = case when coalesce(p_resolvido, true) then now() end,
      nota = left(nullif(trim(coalesce(p_nota, '')), ''), 500)
  where id = p_id;
  return found;
end;
$$;

-- ---------------------------------------------------------------------------
-- Lembretes de estudo
-- ---------------------------------------------------------------------------
create table if not exists public.lembretes (
  user_id uuid primary key references auth.users (id) on delete cascade,
  ativo boolean not null default true,
  hora time not null check (
    hora between time '06:00' and time '22:45'
    and extract(minute from hora)::int % 15 = 0
    and extract(second from hora) = 0
  ),
  dias smallint[] not null check (
    cardinality(dias) between 1 and 7 and dias <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]
  ),
  token uuid not null unique default gen_random_uuid(),
  ultimo_envio date,
  ultimo_teste timestamptz,
  atualizado_em timestamptz not null default now()
);
alter table public.lembretes enable row level security;
revoke all on public.lembretes from anon, authenticated;

-- Endereço do site nos e-mails (link do app e link para parar os lembretes).
create or replace function public.lembrete_site()
returns text
language sql
immutable
set search_path = ''
as $$ select 'https://retaenem.com.br' $$;

create or replace function public.meu_lembrete()
returns table (ativo boolean, hora text, dias smallint[])
language sql
stable
security definer
set search_path = ''
as $$
  select l.ativo, to_char(l.hora, 'HH24:MI'), l.dias
  from public.lembretes l where l.user_id = auth.uid();
$$;

create or replace function public.salvar_lembrete(p_ativo boolean, p_hora text, p_dias smallint[])
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  h time;
begin
  if auth.uid() is null then
    raise exception 'É preciso entrar na conta.';
  end if;
  if not public.pode_sincronizar() then
    raise exception 'Os lembretes ficam disponíveis depois que o responsável autorizar a conta.';
  end if;
  begin
    h := p_hora::time;
  exception when others then
    raise exception 'Horário inválido.';
  end;
  if h < time '06:00' or h > time '22:45' or extract(minute from h)::int % 15 <> 0 then
    raise exception 'Escolha um horário entre 06:00 e 22:45, de 15 em 15 minutos.';
  end if;
  if p_dias is null or cardinality(p_dias) = 0 then
    raise exception 'Escolha pelo menos um dia.';
  end if;
  insert into public.lembretes (user_id, ativo, hora, dias)
  values (auth.uid(), coalesce(p_ativo, true), h, (select array_agg(distinct d order by d) from unnest(p_dias) d))
  on conflict (user_id) do update
    set ativo = excluded.ativo, hora = excluded.hora, dias = excluded.dias, atualizado_em = now();
  return true;
end;
$$;

-- Link do e-mail: para os lembretes sem precisar entrar na conta.
create or replace function public.parar_lembretes(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.lembretes set ativo = false, atualizado_em = now() where token = p_token;
  return found;
end;
$$;

-- Texto do lembrete (puro: recebe o que precisa; testado no PostgreSQL local).
create or replace function public.lembrete_conteudo(
  p_apelido text, p_blocos int, p_minutos int, p_dias_prova int, p_token uuid
)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  site text := public.lembrete_site();
  sair text := site || '/descadastrar?t=' || p_token::text;
  plano text;
  prova text := '';
  ola text := 'Oi, ' || coalesce(nullif(p_apelido, ''), 'estudante') || '!';
begin
  plano := case
    when coalesce(p_blocos, 0) > 0 then
      'Seu plano de hoje tem ' || p_blocos || case when p_blocos = 1 then ' bloco' else ' blocos' end
      || ' (' || p_minutos || ' min).'
    else 'Que tal 15 minutos de questões hoje?' end;
  if p_dias_prova is not null and p_dias_prova > 0 then
    prova := ' Faltam ' || p_dias_prova || case when p_dias_prova = 1 then ' dia' else ' dias' end
      || ' para o ENEM.';
  end if;
  return jsonb_build_object(
    'subject', 'Hora de estudar no Reta Enem',
    'text', ola || E'\n\n' || plano || prova || E'\n\nAbrir o app: ' || site
      || E'\n\nNão quer mais receber? ' || sair,
    'html', '<p>' || replace(replace(ola, '&', '&amp;'), '<', '&lt;') || '</p><p>' || plano || prova
      || '</p><p><a href="' || site || '">Abrir o Reta Enem</a></p>'
      || '<p style="color:#777;font-size:12px">Você recebe este lembrete porque o ligou no seu perfil. '
      || '<a href="' || sair || '">Parar os lembretes</a></p>',
    'sair', sair
  );
end;
$$;

-- Envia um lembrete (fila do pg_net; o Resend entrega). Interna: não é chamada pelo app.
create or replace function public.enviar_um_lembrete(p_user uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  chave text;
  email text;
  apelido text;
  st jsonb;
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  blocos int := 0;
  minutos int := 0;
  dias_prova int;
  tok uuid;
  c jsonb;
begin
  select decrypted_secret into chave from vault.decrypted_secrets where name = 'resend_lembretes' limit 1;
  if chave is null then
    raise exception 'Falta a chave resend_lembretes no Vault (docs/supabase.md, 5.4).';
  end if;
  select u.email, p.apelido, l.token into email, apelido, tok
  from auth.users u
  join public.profiles p on p.id = u.id
  join public.lembretes l on l.user_id = u.id
  where u.id = p_user and (p.adulto or p.consentimento_em is not null);
  if email is null then
    return false;
  end if;
  select pr.state into st from public.progress pr where pr.user_id = p_user;
  if st is not null and jsonb_typeof(st -> 'plan' -> hoje::text) = 'array' then
    select count(*), coalesce(sum(case when jsonb_typeof(b -> 'minutes') = 'number' then (b ->> 'minutes')::numeric::int else 0 end), 0)
      into blocos, minutos
    from jsonb_array_elements(st -> 'plan' -> hoje::text) b
    where coalesce(b ->> 'done', 'false') <> 'true';
  end if;
  if st is not null and (st -> 'config' ->> 'examDate') ~ '^\d{4}-\d{2}-\d{2}$' then
    dias_prova := (st -> 'config' ->> 'examDate')::date - hoje;
  end if;
  c := public.lembrete_conteudo(apelido, blocos, minutos, dias_prova, tok);
  perform net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || chave, 'Content-Type', 'application/json'),
    body := jsonb_build_object(
      'from', 'Reta Enem <lembretes@retaenem.com.br>',
      'to', jsonb_build_array(email),
      'subject', c ->> 'subject',
      'text', c ->> 'text',
      'html', c ->> 'html',
      'headers', jsonb_build_object('List-Unsubscribe', '<' || (c ->> 'sair') || '>')
    )
  );
  return true;
end;
$$;

-- Chamada pelo agendamento a cada 15 minutos (supabase/lembretes-agendar.sql).
-- Envia para quem marcou este horário (ou até 1 hora antes, se uma rodada falhou), uma vez por dia,
-- e não envia se o plano de hoje já está todo concluído.
create or replace function public.enviar_lembretes()
returns int
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_por_rodada constant int := 50;
  agora timestamp := now() at time zone 'America/Sao_Paulo';
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  r record;
  enviados int := 0;
  st jsonb;
begin
  for r in
    select l.user_id
    from public.lembretes l
    join public.profiles p on p.id = l.user_id
    where l.ativo
      and (p.adulto or p.consentimento_em is not null)
      and extract(dow from agora)::smallint = any (l.dias)
      and l.hora <= agora::time
      and l.hora > (agora - interval '1 hour')::time
      and (l.ultimo_envio is null or l.ultimo_envio < hoje)
    order by l.hora
    limit max_por_rodada
  loop
    update public.lembretes set ultimo_envio = hoje where user_id = r.user_id;
    select pr.state into st from public.progress pr where pr.user_id = r.user_id;
    -- Plano de hoje já concluído: não precisa lembrar.
    if st is not null
       and jsonb_typeof(st -> 'plan' -> hoje::text) = 'array'
       and jsonb_array_length(st -> 'plan' -> hoje::text) > 0
       and not exists (
         select 1 from jsonb_array_elements(st -> 'plan' -> hoje::text) b
         where coalesce(b ->> 'done', 'false') <> 'true'
       ) then
      continue;
    end if;
    if public.enviar_um_lembrete(r.user_id) then
      enviados := enviados + 1;
    end if;
  end loop;
  return enviados;
end;
$$;

-- "Enviar um teste agora", no Perfil (no máximo um a cada 10 minutos).
create or replace function public.testar_meu_lembrete()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.lembretes where user_id = auth.uid()) then
    raise exception 'Salve o lembrete antes de testar.';
  end if;
  if exists (select 1 from public.lembretes
             where user_id = auth.uid() and ultimo_teste > now() - interval '10 minutes') then
    raise exception 'Você acabou de pedir um teste. Espere alguns minutos.';
  end if;
  update public.lembretes set ultimo_teste = now() where user_id = auth.uid();
  return public.enviar_um_lembrete(auth.uid());
end;
$$;

-- Retirar a autorização do responsável (0001/0003/0004) agora também desliga os lembretes.
create or replace function public.revogar_autorizacao(p_aluno uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
  set consentimento_em = null, consentimento_por = null
  where id = p_aluno
    and not adulto
    and lower(responsavel_email) = lower(auth.jwt() ->> 'email');
  if found then
    delete from public.progress where user_id = p_aluno;
    delete from public.respostas where user_id = p_aluno;
    delete from public.suspeitas where user_id = p_aluno;
    delete from public.resumos where user_id = p_aluno;
    delete from public.turma_alunos where aluno_id = p_aluno;
    delete from public.lembretes where user_id = p_aluno;
    return true;
  end if;
  return false;
end;
$$;

-- ---------------------------------------------------------------------------
-- Permissões das funções
-- ---------------------------------------------------------------------------
revoke all on function public.enviar_feedback(text, text, text, text) from public;
revoke all on function public.admin_feedback(boolean) from public, anon;
revoke all on function public.admin_resolver_feedback(bigint, boolean, text) from public, anon;
revoke all on function public.lembrete_site() from public, anon, authenticated;
revoke all on function public.meu_lembrete() from public, anon;
revoke all on function public.salvar_lembrete(boolean, text, smallint[]) from public, anon;
revoke all on function public.parar_lembretes(uuid) from public;
revoke all on function public.lembrete_conteudo(text, int, int, int, uuid) from public, anon, authenticated;
revoke all on function public.enviar_um_lembrete(uuid) from public, anon, authenticated;
revoke all on function public.enviar_lembretes() from public, anon, authenticated;
revoke all on function public.testar_meu_lembrete() from public, anon;
revoke all on function public.revogar_autorizacao(uuid) from public, anon;

grant execute on function public.enviar_feedback(text, text, text, text) to anon, authenticated;
grant execute on function public.admin_feedback(boolean) to authenticated;
grant execute on function public.admin_resolver_feedback(bigint, boolean, text) to authenticated;
grant execute on function public.meu_lembrete() to authenticated;
grant execute on function public.salvar_lembrete(boolean, text, smallint[]) to authenticated;
grant execute on function public.parar_lembretes(uuid) to anon, authenticated;
grant execute on function public.testar_meu_lembrete() to authenticated;
grant execute on function public.revogar_autorizacao(uuid) to authenticated;

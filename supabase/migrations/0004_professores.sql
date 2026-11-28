-- Reta Enem — fase 13: professores, turmas e curadoria de aulas.
-- Rode depois do 0001, 0002 e 0003 (SQL Editor → New query → colar → Run). Pode rodar de novo.
--
-- Regras principais
-- * Papéis: admin, professor e curador. O primeiro admin é definido pela equipe com um comando
--   (docs/supabase.md, seção 5.3); depois o admin concede e retira papéis pela tela /admin.
--   Só contas de adultos recebem papéis.
-- * Turmas: o professor cria a turma e recebe um código. O aluno entra pelo código, depois de ver
--   que o professor terá acesso ao seu desempenho. Só entra quem já salva o progresso na conta
--   (adulto ou menor autorizado pelo responsável).
-- * O professor vê só um RESUMO de estudo de cada aluno da própria turma (tabela resumos), calculado
--   no aparelho do aluno com as mesmas contas do Desempenho. Nunca vê as respostas uma a uma, o
--   plano, os links, as metas nem o e-mail.
-- * Aulas: o curador cola um link, aprova, recusa, reordena e marca a recomendada. Os alunos (com ou
--   sem conta) veem só as aprovadas, com o nome de quem aprovou.
-- * Todas as tabelas novas ficam fechadas: o app só usa as funções abaixo.

-- ---------------------------------------------------------------------------
-- Papéis e nome público (o nome que aparece para os alunos: "Prof. Fulano")
-- ---------------------------------------------------------------------------
create table if not exists public.papeis (
  user_id uuid not null references auth.users (id) on delete cascade,
  papel text not null check (papel in ('admin', 'professor', 'curador')),
  concedido_por uuid references auth.users (id) on delete set null,
  concedido_em timestamptz not null default now(),
  primary key (user_id, papel)
);
alter table public.papeis enable row level security;
revoke all on public.papeis from anon, authenticated;

alter table public.profiles add column if not exists nome_publico text
  check (nome_publico is null or char_length(nome_publico) between 3 and 60);

create or replace function public.tem_papel(p_papel text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.papeis where user_id = auth.uid() and papel = p_papel);
$$;

-- Os próprios papéis e o nome público (o app usa para mostrar os painéis certos).
create or replace function public.meus_papeis()
returns table (papeis text[], nome_publico text)
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(array(select papel from public.papeis where user_id = auth.uid() order by papel), '{}'),
         (select p.nome_publico from public.profiles p where p.id = auth.uid());
$$;

create or replace function public.definir_nome_publico(p_nome text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  nome text := regexp_replace(trim(coalesce(p_nome, '')), '\s+', ' ', 'g');
begin
  if not exists (select 1 from public.papeis where user_id = auth.uid()) then
    raise exception 'Só professores, curadores e administradores têm nome público.';
  end if;
  if char_length(nome) < 3 or char_length(nome) > 60 then
    raise exception 'O nome precisa ter de 3 a 60 caracteres.';
  end if;
  update public.profiles set nome_publico = nome where id = auth.uid();
  return found;
end;
$$;

-- Admin: procurar contas pelo apelido (vazio = quem já tem algum papel).
create or replace function public.admin_buscar(p_termo text)
returns table (user_id uuid, apelido text, avatar text, adulto boolean, papeis text[], nome_publico text)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  termo text := trim(coalesce(p_termo, ''));
begin
  if not public.tem_papel('admin') then
    raise exception 'Só administradores.';
  end if;
  return query
    select p.id, p.apelido, p.avatar, p.adulto,
           coalesce(array(select r.papel from public.papeis r where r.user_id = p.id order by r.papel), '{}'),
           p.nome_publico
    from public.profiles p
    where (termo = '' and exists (select 1 from public.papeis r where r.user_id = p.id))
       or (termo <> '' and strpos(lower(p.apelido), lower(termo)) > 0)
    order by lower(p.apelido)
    limit 30;
end;
$$;

create or replace function public.admin_definir_papel(p_usuario uuid, p_papel text, p_ativo boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tem_papel('admin') then
    raise exception 'Só administradores.';
  end if;
  if p_papel not in ('admin', 'professor', 'curador') then
    raise exception 'Papel inválido.';
  end if;
  if coalesce(p_ativo, false) then
    if not exists (select 1 from public.profiles where id = p_usuario and adulto) then
      raise exception 'Só contas de maiores de 18 anos podem receber esse papel.';
    end if;
    insert into public.papeis (user_id, papel, concedido_por)
    values (p_usuario, p_papel, auth.uid())
    on conflict (user_id, papel) do nothing;
  else
    if p_papel = 'admin' and p_usuario = auth.uid() then
      raise exception 'Você não pode retirar o seu próprio papel de administrador.';
    end if;
    delete from public.papeis where user_id = p_usuario and papel = p_papel;
  end if;
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Resumo de estudo (calculado no aparelho do aluno; só o professor da turma lê, pelas funções)
-- ---------------------------------------------------------------------------
create table if not exists public.resumos (
  user_id uuid primary key references auth.users (id) on delete cascade,
  resumo jsonb not null check (jsonb_typeof(resumo) = 'object' and octet_length(resumo::text) < 16000),
  atualizado_em timestamptz not null default now()
);
alter table public.resumos enable row level security;

drop policy if exists "resumo: ler o próprio" on public.resumos;
create policy "resumo: ler o próprio" on public.resumos
  for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "resumo: criar o próprio, se autorizado" on public.resumos;
create policy "resumo: criar o próprio, se autorizado" on public.resumos
  for insert to authenticated
  with check ((select auth.uid()) = user_id and (select public.pode_sincronizar()));
drop policy if exists "resumo: alterar o próprio, se autorizado" on public.resumos;
create policy "resumo: alterar o próprio, se autorizado" on public.resumos
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id and (select public.pode_sincronizar()));
drop policy if exists "resumo: apagar o próprio" on public.resumos;
create policy "resumo: apagar o próprio" on public.resumos
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.resumos from anon, authenticated;
grant select, insert, update, delete on public.resumos to authenticated;

-- ---------------------------------------------------------------------------
-- Turmas
-- ---------------------------------------------------------------------------
create table if not exists public.turmas (
  id uuid primary key default gen_random_uuid(),
  professor_id uuid not null references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 60),
  codigo text not null unique check (codigo ~ '^[A-HJKMNP-Z2-9]{6}$'),
  criada_em timestamptz not null default now()
);
create index if not exists turmas_professor on public.turmas (professor_id);

create table if not exists public.turma_alunos (
  turma_id uuid not null references public.turmas (id) on delete cascade,
  aluno_id uuid not null references auth.users (id) on delete cascade,
  entrou_em timestamptz not null default now(),
  primary key (turma_id, aluno_id)
);
create index if not exists turma_alunos_aluno on public.turma_alunos (aluno_id);

alter table public.turmas enable row level security;
alter table public.turma_alunos enable row level security;
revoke all on public.turmas from anon, authenticated;
revoke all on public.turma_alunos from anon, authenticated;

-- Código de 6 caracteres, sem os que se confundem (0/O, 1/I/L).
create or replace function public.novo_codigo_turma_livre()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  letras constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  c text;
begin
  loop
    select string_agg(substr(letras, 1 + floor(random() * length(letras))::int, 1), '')
      into c from generate_series(1, 6);
    exit when not exists (select 1 from public.turmas where codigo = c);
  end loop;
  return c;
end;
$$;

-- Professor: criar, listar, renomear, trocar o código, excluir.
create or replace function public.criar_turma(p_nome text)
returns table (id uuid, codigo text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_turmas constant int := 20;
  nome text := trim(coalesce(p_nome, ''));
begin
  if not public.tem_papel('professor') then
    raise exception 'Só professores criam turmas.';
  end if;
  if (select p.nome_publico from public.profiles p where p.id = auth.uid()) is null then
    raise exception 'Defina antes o seu nome público (é ele que os alunos veem).';
  end if;
  if char_length(nome) < 2 or char_length(nome) > 60 then
    raise exception 'O nome da turma precisa ter de 2 a 60 caracteres.';
  end if;
  if (select count(*) from public.turmas t where t.professor_id = auth.uid()) >= max_turmas then
    raise exception 'Limite de turmas atingido. Exclua uma turma antiga.';
  end if;
  return query
    insert into public.turmas (professor_id, nome, codigo)
    values (auth.uid(), nome, public.novo_codigo_turma_livre())
    returning turmas.id, turmas.codigo;
end;
$$;

create or replace function public.turmas_do_professor()
returns table (id uuid, nome text, codigo text, alunos bigint, criada_em timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.tem_papel('professor') then
    raise exception 'Só professores.';
  end if;
  return query
    select t.id, t.nome, t.codigo,
           (select count(*) from public.turma_alunos a where a.turma_id = t.id),
           t.criada_em
    from public.turmas t
    where t.professor_id = auth.uid()
    order by t.criada_em desc;
end;
$$;

create or replace function public.renomear_turma(p_turma uuid, p_nome text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_nome text := trim(coalesce(p_nome, ''));
begin
  if not public.tem_papel('professor') then
    raise exception 'Só professores.';
  end if;
  if char_length(v_nome) < 2 or char_length(v_nome) > 60 then
    raise exception 'O nome da turma precisa ter de 2 a 60 caracteres.';
  end if;
  update public.turmas set nome = v_nome
  where id = p_turma and professor_id = auth.uid();
  return found;
end;
$$;

create or replace function public.trocar_codigo_turma(p_turma uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  c text;
begin
  if not public.tem_papel('professor') then
    raise exception 'Só professores.';
  end if;
  update public.turmas set codigo = public.novo_codigo_turma_livre()
  where id = p_turma and professor_id = auth.uid()
  returning codigo into c;
  return c;
end;
$$;

create or replace function public.excluir_turma(p_turma uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tem_papel('professor') then
    raise exception 'Só professores.';
  end if;
  delete from public.turmas where id = p_turma and professor_id = auth.uid();
  return found;
end;
$$;

-- O resumo de cada aluno da turma (só para o professor dono da turma).
create or replace function public.alunos_da_turma(p_turma uuid)
returns table (aluno_id uuid, apelido text, avatar text, entrou_em timestamptz, resumo jsonb, resumo_em timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.tem_papel('professor')
     or not exists (select 1 from public.turmas t where t.id = p_turma and t.professor_id = auth.uid()) then
    raise exception 'Turma não encontrada.';
  end if;
  return query
    select a.aluno_id, p.apelido, p.avatar, a.entrou_em, r.resumo, r.atualizado_em
    from public.turma_alunos a
    join public.profiles p on p.id = a.aluno_id
    left join public.resumos r on r.user_id = a.aluno_id
    where a.turma_id = p_turma
      and (p.adulto or p.consentimento_em is not null)
    order by lower(p.apelido);
end;
$$;

create or replace function public.remover_aluno(p_turma uuid, p_aluno uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.turmas t where t.id = p_turma and t.professor_id = auth.uid()) then
    raise exception 'Turma não encontrada.';
  end if;
  delete from public.turma_alunos where turma_id = p_turma and aluno_id = p_aluno;
  return found;
end;
$$;

-- Aluno: ver a turma antes de entrar, entrar, listar as próprias e sair.
create or replace function public.ver_turma(p_codigo text)
returns table (nome text, professor text)
language sql
stable
security definer
set search_path = ''
as $$
  select t.nome, coalesce(p.nome_publico, 'Professor(a)')
  from public.turmas t
  join public.profiles p on p.id = t.professor_id
  where t.codigo = upper(trim(coalesce(p_codigo, '')));
$$;

create or replace function public.entrar_na_turma(p_codigo text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  max_turmas_aluno constant int := 10;
  t public.turmas%rowtype;
begin
  if auth.uid() is null then
    raise exception 'É preciso entrar na conta.';
  end if;
  if not public.pode_sincronizar() then
    raise exception 'Antes de entrar numa turma, o seu responsável precisa autorizar a conta.';
  end if;
  select * into t from public.turmas where codigo = upper(trim(coalesce(p_codigo, '')));
  if not found then
    raise exception 'Código não encontrado. Confira com o professor.';
  end if;
  if t.professor_id = auth.uid() then
    raise exception 'Essa turma é sua.';
  end if;
  if (select count(*) from public.turma_alunos where aluno_id = auth.uid()) >= max_turmas_aluno then
    raise exception 'Você já está no número máximo de turmas.';
  end if;
  insert into public.turma_alunos (turma_id, aluno_id) values (t.id, auth.uid())
  on conflict do nothing;
  return true;
end;
$$;

create or replace function public.turmas_do_aluno()
returns table (id uuid, nome text, professor text, entrou_em timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select t.id, t.nome, coalesce(p.nome_publico, 'Professor(a)'), a.entrou_em
  from public.turma_alunos a
  join public.turmas t on t.id = a.turma_id
  join public.profiles p on p.id = t.professor_id
  where a.aluno_id = auth.uid()
  order by a.entrou_em;
$$;

create or replace function public.sair_da_turma(p_turma uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.turma_alunos where turma_id = p_turma and aluno_id = auth.uid();
  return found;
end;
$$;

-- ---------------------------------------------------------------------------
-- Aulas selecionadas (curadoria)
-- ---------------------------------------------------------------------------
create table if not exists public.aulas (
  id uuid primary key default gen_random_uuid(),
  topico text not null check (topico ~ '^[a-z]+-[a-z0-9-]+$'),
  nivel text not null default 'base' check (nivel in ('base', 'intermediario', 'aprofundamento', 'resolucao')),
  video_id text not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
  titulo text not null check (char_length(titulo) between 1 and 200),
  canal text not null check (char_length(canal) between 1 and 120),
  duracao text check (duracao is null or char_length(duracao) <= 20),
  status text not null default 'candidata' check (status in ('candidata', 'aprovada', 'recusada')),
  ordem int not null default 0,
  recomendada boolean not null default false,
  origem text not null default 'link' check (origem in ('api', 'link')),
  sugerida_por uuid references auth.users (id) on delete set null,
  criada_em timestamptz not null default now(),
  aprovada_por uuid references auth.users (id) on delete set null,
  aprovada_por_nome text,
  aprovada_em timestamptz,
  unique (topico, video_id),
  check (not recomendada or status = 'aprovada'),
  check (status <> 'aprovada' or (aprovada_por_nome is not null and aprovada_em is not null))
);
create unique index if not exists aulas_uma_recomendada on public.aulas (topico) where recomendada;
alter table public.aulas enable row level security;
revoke all on public.aulas from anon, authenticated;

-- Para todos (com ou sem conta): só as aprovadas.
create or replace function public.aulas_aprovadas()
returns table (
  topico text, nivel text, video_id text, titulo text, canal text, duracao text,
  selecionada_por text, selecionada_em date, recomendada boolean, ordem int
)
language sql
stable
security definer
set search_path = ''
as $$
  select a.topico, a.nivel, a.video_id, a.titulo, a.canal, a.duracao,
         a.aprovada_por_nome, (a.aprovada_em at time zone 'America/Sao_Paulo')::date,
         a.recomendada, a.ordem
  from public.aulas a
  where a.status = 'aprovada'
  order by a.topico, a.ordem, a.criada_em;
$$;

create or replace function public.curadoria_listar(p_topico text)
returns table (
  id uuid, topico text, nivel text, video_id text, titulo text, canal text, duracao text,
  status text, ordem int, recomendada boolean, origem text, aprovada_por_nome text, aprovada_em timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.tem_papel('curador') then
    raise exception 'Só curadores.';
  end if;
  return query
    select a.id, a.topico, a.nivel, a.video_id, a.titulo, a.canal, a.duracao, a.status, a.ordem,
           a.recomendada, a.origem, a.aprovada_por_nome, a.aprovada_em
    from public.aulas a
    where p_topico is null or a.topico = p_topico
    order by a.topico, (a.status = 'recusada'), a.ordem, a.criada_em;
end;
$$;

-- Nome de quem aprova (o selo "Selecionada por ...").
create or replace function public.nome_do_curador()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  nome text;
begin
  select p.nome_publico into nome from public.profiles p where p.id = auth.uid();
  if nome is null then
    raise exception 'Defina antes o seu nome público (é ele que aparece no selo da aula).';
  end if;
  return nome;
end;
$$;

create or replace function public.curadoria_adicionar(
  p_topico text, p_nivel text, p_video text, p_titulo text, p_canal text, p_duracao text, p_aprovar boolean
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  novo uuid;
  aprovar boolean := coalesce(p_aprovar, false);
  nome text;
begin
  if not public.tem_papel('curador') then
    raise exception 'Só curadores.';
  end if;
  if exists (select 1 from public.aulas where topico = p_topico and video_id = p_video) then
    raise exception 'Essa aula já está neste tópico.';
  end if;
  if aprovar then
    nome := public.nome_do_curador();
  end if;
  insert into public.aulas (
    topico, nivel, video_id, titulo, canal, duracao, status, ordem, origem, sugerida_por,
    aprovada_por, aprovada_por_nome, aprovada_em
  )
  values (
    p_topico, coalesce(nullif(p_nivel, ''), 'base'), p_video, trim(p_titulo), trim(p_canal),
    nullif(trim(coalesce(p_duracao, '')), ''),
    case when aprovar then 'aprovada' else 'candidata' end,
    coalesce((select max(ordem) + 10 from public.aulas where topico = p_topico), 10),
    'link', auth.uid(),
    case when aprovar then auth.uid() end, nome, case when aprovar then now() end
  )
  returning id into novo;
  return novo;
end;
$$;

-- Aprovar, recusar ou voltar para candidata. Registra quem aprovou e quando.
create or replace function public.curadoria_decidir(p_aula uuid, p_status text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  nome text;
begin
  if not public.tem_papel('curador') then
    raise exception 'Só curadores.';
  end if;
  if p_status not in ('aprovada', 'recusada', 'candidata') then
    raise exception 'Situação inválida.';
  end if;
  if p_status = 'aprovada' then
    nome := public.nome_do_curador();
    update public.aulas
    set status = 'aprovada', aprovada_por = auth.uid(), aprovada_por_nome = nome, aprovada_em = now()
    where id = p_aula;
  else
    update public.aulas
    set status = p_status, recomendada = false,
        aprovada_por = null, aprovada_por_nome = null, aprovada_em = null
    where id = p_aula;
  end if;
  return found;
end;
$$;

create or replace function public.curadoria_nivel(p_aula uuid, p_nivel text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.tem_papel('curador') then
    raise exception 'Só curadores.';
  end if;
  update public.aulas set nivel = p_nivel where id = p_aula;
  return found;
end;
$$;

-- Sobe (p_delta < 0) ou desce (p_delta > 0) uma posição dentro do tópico.
create or replace function public.curadoria_mover(p_aula uuid, p_delta int)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  t text;
  o int;
  vizinho uuid;
  o_vizinho int;
begin
  if not public.tem_papel('curador') then
    raise exception 'Só curadores.';
  end if;
  select topico into t from public.aulas where id = p_aula;
  if t is null then
    return false;
  end if;
  update public.aulas a set ordem = r.n * 10
  from (select id, row_number() over (order by ordem, criada_em, id) as n
        from public.aulas where topico = t) r
  where a.id = r.id;
  select ordem into o from public.aulas where id = p_aula;
  select id, ordem into vizinho, o_vizinho from public.aulas
  where topico = t and ordem = o + 10 * sign(coalesce(p_delta, 0))::int and id <> p_aula;
  if vizinho is null then
    return false;
  end if;
  update public.aulas set ordem = o_vizinho where id = p_aula;
  update public.aulas set ordem = o where id = vizinho;
  return true;
end;
$$;

-- Marca a aula recomendada do tópico (no máximo uma); de novo na mesma aula, desmarca.
create or replace function public.curadoria_recomendar(p_aula uuid)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  t text;
  ja boolean;
begin
  if not public.tem_papel('curador') then
    raise exception 'Só curadores.';
  end if;
  select topico, recomendada into t, ja from public.aulas where id = p_aula and status = 'aprovada';
  if t is null then
    raise exception 'Só uma aula aprovada pode ser a recomendada.';
  end if;
  update public.aulas set recomendada = false where topico = t and recomendada;
  if not ja then
    update public.aulas set recomendada = true where id = p_aula;
  end if;
  return true;
end;
$$;

-- ---------------------------------------------------------------------------
-- Retirar a autorização do responsável (do 0001/0003) agora também tira o aluno das turmas e apaga
-- o resumo, além do progresso e das respostas do ranking.
-- ---------------------------------------------------------------------------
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
    return true;
  end if;
  return false;
end;
$$;

-- ---------------------------------------------------------------------------
-- Permissões das funções
-- ---------------------------------------------------------------------------
revoke all on function public.tem_papel(text) from public, anon;
revoke all on function public.meus_papeis() from public, anon;
revoke all on function public.definir_nome_publico(text) from public, anon;
revoke all on function public.admin_buscar(text) from public, anon;
revoke all on function public.admin_definir_papel(uuid, text, boolean) from public, anon;
revoke all on function public.novo_codigo_turma_livre() from public, anon, authenticated;
revoke all on function public.criar_turma(text) from public, anon;
revoke all on function public.turmas_do_professor() from public, anon;
revoke all on function public.renomear_turma(uuid, text) from public, anon;
revoke all on function public.trocar_codigo_turma(uuid) from public, anon;
revoke all on function public.excluir_turma(uuid) from public, anon;
revoke all on function public.alunos_da_turma(uuid) from public, anon;
revoke all on function public.remover_aluno(uuid, uuid) from public, anon;
revoke all on function public.ver_turma(text) from public, anon;
revoke all on function public.entrar_na_turma(text) from public, anon;
revoke all on function public.turmas_do_aluno() from public, anon;
revoke all on function public.sair_da_turma(uuid) from public, anon;
revoke all on function public.aulas_aprovadas() from public;
revoke all on function public.curadoria_listar(text) from public, anon;
revoke all on function public.nome_do_curador() from public, anon, authenticated;
revoke all on function public.curadoria_adicionar(text, text, text, text, text, text, boolean) from public, anon;
revoke all on function public.curadoria_decidir(uuid, text) from public, anon;
revoke all on function public.curadoria_nivel(uuid, text) from public, anon;
revoke all on function public.curadoria_mover(uuid, int) from public, anon;
revoke all on function public.curadoria_recomendar(uuid) from public, anon;
revoke all on function public.revogar_autorizacao(uuid) from public, anon;

grant execute on function public.tem_papel(text) to authenticated;
grant execute on function public.meus_papeis() to authenticated;
grant execute on function public.definir_nome_publico(text) to authenticated;
grant execute on function public.admin_buscar(text) to authenticated;
grant execute on function public.admin_definir_papel(uuid, text, boolean) to authenticated;
grant execute on function public.criar_turma(text) to authenticated;
grant execute on function public.turmas_do_professor() to authenticated;
grant execute on function public.renomear_turma(uuid, text) to authenticated;
grant execute on function public.trocar_codigo_turma(uuid) to authenticated;
grant execute on function public.excluir_turma(uuid) to authenticated;
grant execute on function public.alunos_da_turma(uuid) to authenticated;
grant execute on function public.remover_aluno(uuid, uuid) to authenticated;
grant execute on function public.ver_turma(text) to authenticated;
grant execute on function public.entrar_na_turma(text) to authenticated;
grant execute on function public.turmas_do_aluno() to authenticated;
grant execute on function public.sair_da_turma(uuid) to authenticated;
grant execute on function public.aulas_aprovadas() to anon, authenticated;
grant execute on function public.curadoria_listar(text) to authenticated;
grant execute on function public.curadoria_adicionar(text, text, text, text, text, text, boolean) to authenticated;
grant execute on function public.curadoria_decidir(uuid, text) to authenticated;
grant execute on function public.curadoria_nivel(uuid, text) to authenticated;
grant execute on function public.curadoria_mover(uuid, int) to authenticated;
grant execute on function public.curadoria_recomendar(uuid) to authenticated;
grant execute on function public.revogar_autorizacao(uuid) to authenticated;

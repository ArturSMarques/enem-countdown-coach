-- Reta Enem · contato oficial nos lembretes por e-mail.
-- Rodar uma vez no SQL Editor do Supabase, depois do 0005. Só troca o texto do lembrete: o
-- rodapé passa a mostrar o e-mail de contato (o mesmo de CONTACT_EMAIL em src/lib/legal.ts).
-- As permissões da função continuam as do 0005 (create or replace mantém os grants).

create or replace function public.lembrete_contato()
returns text
language sql
immutable
set search_path = ''
as $$ select 'contato@retaenem.com.br' $$;

revoke all on function public.lembrete_contato() from public, anon, authenticated;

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
  contato text := public.lembrete_contato();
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
      || E'\n\nNão quer mais receber? ' || sair
      || E'\nDúvidas: ' || contato,
    'html', '<p>' || replace(replace(ola, '&', '&amp;'), '<', '&lt;') || '</p><p>' || plano || prova
      || '</p><p><a href="' || site || '">Abrir o Reta Enem</a></p>'
      || '<p style="color:#777;font-size:12px">Você recebe este lembrete porque o ligou no seu perfil. '
      || '<a href="' || sair || '">Parar os lembretes</a>. Dúvidas: '
      || '<a href="mailto:' || contato || '">' || contato || '</a></p>',
    'sair', sair
  );
end;
$$;

revoke all on function public.lembrete_conteudo(text, int, int, int, uuid) from public, anon, authenticated;

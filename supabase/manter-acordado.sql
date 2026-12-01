-- Reta Enem — mantém o site acordado no plano grátis do Render.
-- No plano grátis, o Render "adormece" o site depois de 15 minutos sem visitas, e a primeira
-- visita seguinte demora. Este agendamento visita um arquivo pequeno do site a cada 10 minutos.
-- Rode UMA vez no SQL Editor (docs/supabase.md, 5.6). Pode rodar de novo: o agendamento é
-- substituído, não duplicado.
--
-- Horário: das 6h às 23h50 de Brasília (UTC-3), quando os alunos estudam e os lembretes saem.
-- O pg_cron do Supabase usa UTC, então 06:00–23:59 em Brasília é 09:00–02:59 UTC.
-- Assim o site fica acordado ~570 h por mês, dentro das ~750 h grátis do Render para a conta
-- toda (sobra para os previews). Para 24 horas, troque o horário por '*/10 * * * *' (~744 h:
-- aí os previews do Render ficam sem horas).

create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.schedule(
  'reta-enem-manter-acordado',
  '*/10 0-2,9-23 * * *',
  $$select net.http_get(
      url := 'https://retaenem.com.br/robots.txt',
      timeout_milliseconds := 60000
    )$$
);

-- Para conferir: select * from cron.job where jobname = 'reta-enem-manter-acordado';
-- Últimas visitas: select id, status_code, created from net._http_response order by id desc limit 10;
-- Para parar:     select cron.unschedule('reta-enem-manter-acordado');

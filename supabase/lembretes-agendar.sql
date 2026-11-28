-- Reta Enem — liga o envio automático dos lembretes (fase 14).
-- Rode UMA vez, depois do 0005 e depois de guardar a chave do Resend no Vault com o nome
-- resend_lembretes (docs/supabase.md, 5.4). Pode rodar de novo: o agendamento é substituído.

-- Extensões do próprio Supabase: tarefas agendadas e chamadas HTTP a partir do banco.
create extension if not exists pg_cron;
create extension if not exists pg_net;

-- A cada 15 minutos, envia os lembretes do horário (America/Sao_Paulo).
select cron.schedule('reta-enem-lembretes', '*/15 * * * *', 'select public.enviar_lembretes()');

-- Para conferir: select * from cron.job;  e  select * from cron.job_run_details order by start_time desc limit 10;
-- Respostas do Resend: select id, status_code, content from net._http_response order by id desc limit 10;
-- Para parar tudo: select cron.unschedule('reta-enem-lembretes');

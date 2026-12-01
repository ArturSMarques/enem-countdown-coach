# Migrar do Render (grátis) para a Cloudflare

**Por quê:** no plano grátis do Render o site "dorme" depois de uns 15 minutos sem acesso e a primeira visita seguinte demora. Na Cloudflare (Workers) ele não dorme e roda em servidores no Brasil.

**O que já está pronto no projeto:** o build padrão (`bun run build`, sem `RENDER=true`) gera o Worker em `.output/server/`, com o `wrangler.json` (arquivo de configuração da Cloudflare). Testado localmente com o `wrangler dev`: todas as páginas, os ícones, o manifest e o 404 funcionam, em 4 a 7 ms por página com o servidor aquecido (o plano grátis permite cerca de 10 ms de processamento por acesso; o teste definitivo é na própria Cloudflare, na etapa 1).

**Regra de ouro:** o Render fica no ar até a etapa 4. O site só troca de lugar quando o endereço de teste estiver aprovado.

---

## Etapa 1: publicar num endereço de teste (`workers.dev`)

1. Criem uma conta grátis em **dash.cloudflare.com**.
2. **Workers & Pages → Create → Import a repository**, conectem o GitHub e escolham `ArturSMarques/enem-countdown-coach`, ramo `main`.
3. Configuração do build:
   - **Nome do Worker (Project name):** `reta-enem`
   - **Build command:** `bun run build`
   - **Deploy command:** `npx wrangler deploy --config .output/server/wrangler.json --name reta-enem`
   - **Build variables** (as mesmas do Render; são públicas): `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY`.
   - **Não** criem a variável `RENDER`: sem ela o build sai no formato da Cloudflare.
   - Se a Cloudflare avisar que o nome do Worker é diferente do nome no arquivo de configuração, usem o mesmo nome nos dois lugares (o `--name reta-enem` acima já resolve).
4. Ao terminar, a Cloudflare mostra o endereço de teste, algo como `https://reta-enem.<sua-conta>.workers.dev`.
5. No **Supabase → Authentication → URL Configuration → Redirect URLs**, acrescentem esse endereço com `/**` no fim. Sem isso, o login com Google e os links de e-mail não voltam para o endereço de teste. Não mudem o **Site URL**.

### Testar no endereço de teste
- Início, Hoje, Conteúdos, Questões, Simulado, Desempenho e Termos abrem; o 404 aparece numa página que não existe.
- Entrar com e-mail, entrar com o Google e criar conta.
- Responder questões com a conta e ver o ranking.
- Instalar o app no celular e abrir sem internet.
- Na Cloudflare, em **Workers → reta-enem → Observability/Metrics**, olhem o **CPU time** e se há erros "Exceeded CPU". Se aparecerem, o plano Workers Paid (cerca de US$ 5/mês) resolve; confiram o preço atual.

---

## Etapa 2: levar o DNS do `retaenem.com.br` para a Cloudflare

Para usar o domínio próprio no Worker, o DNS do domínio passa a ser gerenciado pela Cloudflare. **Cuidado com o e-mail.**

1. Antes de tudo, tirem um print da zona DNS atual no **Registro.br** (todas as linhas).
2. Na Cloudflare: **Add a domain → `retaenem.com.br` → plano Free**. Ela copia os registros existentes.
3. Confiram, comparando com o print, que estes registros vieram **todos**:
   - `A` do domínio para o Render (`216.24.57.1`), que continua por enquanto;
   - `MX` do domínio: `10 mx1.improvmx.com.` e `20 mx2.improvmx.com.` (contato@);
   - os do Resend: `resend._domainkey` (TXT), os do subdomínio `send` (MX e TXT) e o `_dmarc` (TXT).
   Os registros de e-mail (MX e TXT) ficam **sem a nuvem laranja** (DNS only), que é o padrão para eles.
4. No **Registro.br**, troquem os **servidores DNS** do domínio pelos dois que a Cloudflare mostrar.
5. Esperem a Cloudflare dizer que o domínio está **ativo** (de minutos a algumas horas).
6. Testem o e-mail: mandem uma mensagem para `contato@retaenem.com.br` de outro endereço e usem **Perfil → Lembretes → Enviar um teste agora**.

Nesta etapa o site continua no Render; só o DNS mudou de lugar.

---

## Etapa 3: apontar o domínio para o Worker

1. Na Cloudflare: **Workers → reta-enem → Settings → Domains & Routes → Add → Custom domain**: `retaenem.com.br` e `www.retaenem.com.br`.
2. Se a Cloudflare avisar que já existe um registro `A` para o Render, apaguem esse registro antigo e confirmem.
3. Abram `https://retaenem.com.br` numa aba anônima e repitam os testes da etapa 1.
4. O **Site URL** do Supabase continua `https://retaenem.com.br`: nada muda nos e-mails e no login.

---

## Etapa 4: desligar o Render

Depois de uns dias sem problemas no domínio, suspendam ou apaguem o serviço `reta-final-enem` no Render (e os previews antigos). O `render.yaml` e o build `RENDER=true` podem ficar no projeto como plano B.

---

## Bônus da Cloudflare
- **Email Routing (grátis):** pode substituir o ImprovMX para o `contato@`. Só façam isso depois da etapa 3 e com calma, porque mexe nos registros MX.
- **Previews:** cada versão nova ganha um endereço próprio, sem o limite de 25 serviços do Render.

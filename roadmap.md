# YouTube opening
- [x] Audit every YouTube entry point and report findings.
- [x] Centralize URL validation and open links as plain https links (no intent:// or youtube:// launch, which broke mobile).
- [x] Diagnose "www.youtube.com está bloqueado" (ERR_BLOCKED_BY_RESPONSE): YouTube refuses to load inside a frame; happens when the site runs inside an iframe (editor preview, masked domain). Documented in README.
- [x] Safe exit: "Copiar link" next to lesson links and a clear message on /aulas (extra warning when the site is framed).
- [x] retaenem.com.br now points to the official Render service (A record), so the site is no longer framed by a masked forward.
- [ ] Lovable: republish only if the team still uses the Lovable site (its published build is from early October).
- [x] Test URL formats and real browser clicks (desktop, Android and iPhone emulation); a check on a physical phone is still recommended.

# Questions
- [x] Daily questions page (/questoes) with an ENEM-style bank, explanations and automatic performance records.
- [ ] Grow the bank over time (src/lib/questions.ts).

# Personalized plan (phase 2)
- [x] Onboarding: new title, automatic or chosen edition (no manual date), 1–4+ h, morning/afternoon/evening shifts, difficulty 1–10, goals per area.
- [x] State version 3 with migration and tests (manual date, 1,5 h, "ambos", difficulty 1–5, overall goal).
- [x] Planner: no shift under 25 min (fewer shifts, rotating), goals adjust area time within 0.8×–1.3×, one-sentence explanation.
- [ ] Course weights from official sources for the approved course list (docs/pesos-pendentes.md).

# Computed mastery (phase 3)
- [x] Attempts history (state version 3) filled from the old answers.
- [x] Mastery levels computed from answers (stricter initial values chosen by the team), with what is missing to go up; manual marks removed from the screen and no longer read by the planner.
- [ ] No topic has 8 questions yet, so "Dominado" is not reachable: grow the bank (phase 4).

# Question bank (phase 4)
- [x] Optional source/uso/revisada fields, integrity tests, "Créditos e fontes" page.
- [x] Real questions: structure only (origin + official link, statement only when released). None added until the team checks each institution's terms of use.
- [x] Batch 1 for review: 23 math questions (razão, probabilidade, geometria plana, funções, estatística), bringing those topics to 10 each.
- [ ] Review batch 1 (students check, teacher approves) — docs/revisao-questoes-novas.md.
- [ ] Next batches: other high-incidence topics (Linguagens, Humanas, Natureza), then the rest, up to 10 per topic.

# Performance (phase 5)
- [x] Pentagon by area (weighted hit rate, 30 days, minimum 5 answers; Redação "sem dados" until essay correction).
- [x] "Pendências a melhorar" with tip, trap and shortcuts, replacing "Pontos fracos".
- [x] Error type for every wrong alternative of the 60 in-depth questions (teacher may review src/lib/error-types.ts).
- [ ] Error types for the other questions (they need `porQue` first).

# Leagues and XP (phase 6)
- [x] XP from answers, blocks and streaks; five leagues ("moderado"); gentle drop after 21 days away.
- [x] Question difficulty ceiling by league; time per question shown from Intermediário; real released questions first from Avançado.
- [x] Shared ranking (phase 12): see "Ranking" below.

# Selected lessons (phase 7)
- [x] Lessons data by topic and level, shown in Aulas, on the topic page and in "Pendências a melhorar".
- [x] Candidates script (YouTube Data API, key only in env) and check:lessons (oEmbed) with docs/aulas.md.
- [ ] Team creates the API key and runs `bun run aulas:candidatas`; the teacher picks 2–4 lessons per topic, starting with high-incidence topics.

# Study (phase 8)
- [x] Adaptive spaced review from answers, "Revisão de hoje" on the home page and review on the topic page.
- [x] Explanation after every answer (also in the mini-simulado correction, including blanks).
- [x] Mini-simulados by area with timer, exam mode and correction; results feed pentagon, mastery, XP and plan.
- [ ] Full ENEM mock (2 days × 90 questions) once the bank grows.
- [ ] AI essay correction (decision 6) after privacy/terms (phase 10) and parental consent (decision 2).

# Home, schedule, visual polish and PWA (phase 9)
- [x] Home: goals as chips, minutes of the day, league and review side by side on wide screens, minutes per shift.
- [x] Schedule: today highlighted, total time and done count per day, shift labels; move/redistribute/reprioritize unchanged.
- [x] Visible keyboard focus, reduced motion, "Economia de dados" in Ajustes.
- [x] PWA: manifest, icons, service worker; main tabs open offline; offline page for screens never opened.
- [ ] Topic pages (/conteudos/<tópico>) are cached only after being opened once.

# Terms and privacy (phase 10)
- [x] Visible disclaimer (no score guarantee), /termos and /privacidade in plain language, acceptance on the first plan and notice for existing users.
- [x] LGPD on the device: download all data (JSON) and delete all data from Ajustes.
- [x] Parental consent (decision 2): open sign-up with the guardian authorizing by an e-mailed link (phase 11).
- [x] Contact e-mail: contato@retaenem.com.br (forwarded to the team Gmail), on Termos, Privacidade, the footer and the reminder e-mails.
- [ ] Validate the guardian authorization and the classes with the school or the advisor; legal review of the texts — docs/privacidade-pendencias.md.

# Accounts (phase 11)
- [x] Optional accounts with Supabase (nickname, e-mail, password), forgot password, sign out, delete account.
- [x] Minors: guardian e-mail and authorization link; nothing goes to the server before it.
- [x] First login imports the device's progress (merge without duplicates); automatic saving afterwards.
- [x] Ten original avatars, profile with summary, pentagon, pending topics and achievements.
- [x] Team ran the SQL (0001, 0002) and set the Render variables (docs/supabase.md).
- [x] Custom SMTP: Resend with retaenem.com.br verified (DKIM, SPF, DMARC); confirmation e-mail reached an outside Gmail.
- [ ] Manual check: the guardian authorization link and the new-password link arrive and work.

# Ranking (phase 12)
- [x] Points computed by the server (registrar_respostas) from its own copy of the answer key; nothing the browser says about points is accepted.
- [x] Anti-cheat: 0 points for answers under 3 s, without time, repeated within 24 h or above 30/min, 600/h, 2,000/day; suspicious cases logged for the team; flagged accounts out of the ranking.
- [x] /ranking: week, month and all-time; nickname, avatar, points; top 3 and own place highlighted; opt-out; minors only after authorization.
- [x] Terms version 4 (ranking section); revoking authorization also deletes ranking answers.
- [x] Team ran 0003_ranking.sql and gabarito.sql on Supabase.
- [ ] Every time questions enter the bank: `bun run gabarito` and run supabase/gabarito.sql again.
- [ ] Optional later: ranking by class (turmas, phase 13).

# Teachers, classes and lesson curation (phase 13)
- [x] Roles (admin, professor, curador) granted by an admin at /admin; first admin by one SQL line; adults only.
- [x] Classes: teacher creates with a 6-character code; student joins from Perfil after seeing what the teacher sees; leave anytime; minors only after authorization.
- [x] Teacher panel (/professor): per-student summary computed on the student's device (last study, days, minutes, questions, hit rate, areas, pending topics); never the answers one by one.
- [x] Curation panel (/curadoria): paste a link (checked via YouTube oEmbed), approve/refuse, level, order, recommended; who approved and when; students see approved lessons (cached offline).
- [x] Terms version 5; revoking authorization also removes the student from classes and deletes the summary.
- [x] Team ran 0004_professores.sql and set the first admin (docs/supabase.md, 5.3).
- [ ] Optional later: ranking by class; export class summary.

# Feedback and reminders (phase 14)
- [x] "Reportar erro" on every question (after the answer) and "Dar sugestão" on every screen; open to everyone with server-side limits; team list at /admin → Feedback.
- [x] E-mail reminders: student picks time and days in Perfil; daily plan in the message; skipped when the day is done; one-click stop link; test e-mail; sent by pg_cron + pg_net + Resend (key in Vault).
- [x] Terms version 6.
- [x] Team ran 0005, saved the Resend key in Vault as `resend_lembretes` and ran supabase/lembretes-agendar.sql (docs/supabase.md, 5.4).
- [ ] Manual check: "Enviar um teste agora" arrives and the automatic reminder arrives at the chosen time; mark the test feedback message as solved in /admin → Feedback.
- [ ] Team runs supabase/migrations/0006_contato.sql (contact e-mail in the reminder footer; docs/supabase.md, 5.5).
- [ ] AI essay correction: postponed (decision 6: provider, budget, parental consent).

# New home: map and interface (v3, phases 15–21: docs/PROMPT-RETA-ENEM-V3-MAPA-E-INTERFACE.md)
- [x] Phase 15: two visual proposals for the new home (A · Trilha, B · Cartões) in docs/propostas/inicio.html (360/768/1280 px, light and dark, new student, "Recomendado para você", button style, proposed menu).
- [x] Team chose option B · Cartões, light theme as default, phone + tablet + desktop (decision 1).
- [x] Phase 16: routes / (Início) and /hoje, shared pieces (CountdownCard, TopBar, TermsNotice, ProgressStrip), navigation from src/lib/nav.ts (floating pill bar + "Mais" on phone/tablet, pill bar at the top on desktop), 3D buttons, light default theme, app name in src/lib/brand.ts.
- [x] Phase 17: study map (src/lib/progress-map.ts, tested): progress by area, subject and topic (counts per mastery level, "ainda sem dados" instead of 0%, essay by essay blocks done), "Continue de onde parou" (review > next block > recommended topic), map with area/subject pills and topic grid ("Próximo", review, high incidence), topic sheet (level, what is missing, Estudar/Questões/Aulas/Revisar), "Recomendado para você" (Ativo/Anterior), live shortcuts, "Por onde você quer começar?" for new students, two columns on desktop.
- [ ] Future suggestion: mind-map view (area → subject → topic as branches) on desktop; left out of phase 17 to keep the home clean.
- [x] Phase 18: lessons watched (state version 4: `lessonsWatched`, migrate + merge + tests): "Marcar como vista" on every lesson, "X de Y aulas vistas" per topic, area, map card, topic sheet and home tile, always apart from mastery.
- [x] Phase 19, batch A: kit in src/components/ui-bits.tsx (PageHeader, PillTabs, StatCard, EmptyState, skeleton Loading; AreaCard, LevelRing, LevelBar shared from map-bits) applied to Conteúdos, topic page (two columns on desktop), Aulas, Questões (pressable alternatives) and Simulado (option cards, fixed timer bar, result in cards).
- [x] Phase 19, batch B: Cronograma (period pills, day progress, two columns on desktop), Desempenho (summary cards, two columns, empty note for manual records), Ranking (period pills, podium for the top 3, empty states), Perfil (header with avatar and league, stat cards, two columns), Entrar (centered card, Entrar/Criar conta pills) and Onboarding (numbered questions, 3D buttons); shared buttons and fields of school-bits now use the kit.
- [x] Phase 19, batch C: Professor (class totals, two columns, students table in a card), Curadoria (area pills, picker and "Sugerir" on the left, lessons on the right), Admin (section and status pills, messages and accounts as cards), Termos and Privacidade (table of contents "Nesta página", sticky on desktop; text unchanged, so TERMS_VERSION stays 6) and Créditos (totals in cards, boards side by side); RoleGate notices as EmptyState.
- [x] Phase 20: icon from the team's file (docs/icone/): square cropped, upscaled 4× with Real-ESRGAN, rounded corners transparent; favicon.ico, icon-192/512, maskable (inside the 80% safe zone) and apple-touch-icon regenerated; the old favicon.svg removed (the menu and the offline page use icon-192.png); CACHE v4 in sw.js.
- [ ] Ask whoever made the icon for the large original (SVG or PNG ≥ 1024 px): the file received has only ~125 px of icon, so the upscale has limits.
- [x] Phase 21: closing review. Accessibility: axe-core with no violations on all 23 routes (with and without account, light and dark, 360 and 1280 px) and with the "Mais" sheet, feedback dialog, topic sheet and an answered question open; `<main>` landmark (MainColumn); darker text tokens for area colors in the light theme (`--area-*-ink`, `text-area-*-ink`), destructive and success; text on colored cards at ≥ 90% opacity; recommendations tab panel fixed; sheets return focus to the button that opened them (ui/sheet.tsx); "Fechar" instead of "Close". Performance: pages that don't use topic contents no longer download them (summary format in src/lib/summary-format.ts, studySummary loaded only on upload): /hoje 817 → 697 KB of JS, /questoes 829 → 672 KB, /termos 823 → 668 KB compared with before v3; Início 851 → 871 KB (study map). Remaining screens in the kit (/hoje, /responsavel, /descadastrar, /nova-senha, 404, "Revisão de hoje", terms notice, exercise and feedback buttons); "ENEM" spelling in Créditos.

# Hosting
- [ ] Delete old Render previews: the account hit the 25-service limit, so PR previews can't be created.
- [ ] Move hosting from Render (free, sleeps) to Cloudflare Workers in 4 stages: test address, DNS to Cloudflare (keep e-mail records), custom domain on the Worker, then turn Render off — docs/cloudflare.md. The default build already emits the Worker (.output/server/wrangler.json); tested locally with wrangler dev.

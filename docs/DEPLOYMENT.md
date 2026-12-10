# Deploy

Tudo no plano gratuito (Supabase Free + Vercel Hobby). Nenhuma etapa exige cartão.

## 1. Supabase (projeto exclusivo `vero-lab`)

1. Use **somente** a conta/organização exclusiva do VERO LAB. Crie o projeto `vero-lab` (Free).
2. Aplique as migrations de `supabase/migrations/` em ordem (SQL Editor, `supabase db push` ou o conector MCP).
3. *Project Settings → API Keys*: copie a URL e a **publishable key** (`sb_publishable_…`).
4. *Authentication → URL Configuration*:
   - Site URL: `https://<seu-domínio>`
   - Redirect URLs: `https://<seu-domínio>/auth/callback`, `https://<seu-domínio>/auth/confirm`,
     `http://localhost:3000/auth/callback`, `http://localhost:3000/auth/confirm`
5. *Authentication → Email Templates → Magic Link*: inclua o código `{{ .Token }}` e o link
   `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email` (necessário para o login por código
   em navegadores internos).

## 2. Google OAuth

1. Google Cloud Console (conta do proprietário) → novo projeto → *APIs & Services → OAuth consent screen*
   (External, nome "VERO LAB", e-mail de suporte, domínio).
2. *Credentials → Create OAuth client ID → Web application*. Authorized redirect URI:
   `https://<ref-do-projeto>.supabase.co/auth/v1/callback`.
3. No Supabase: *Authentication → Providers → Google* → cole Client ID e Client Secret (o segredo fica
   só no Supabase).

## 3. Vercel

1. Importe o repositório `itallovero/verolab` (framework Next.js detectado).
2. Variáveis de ambiente (Production e Preview):
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`.
   **Não** configure chave secreta nem credenciais da conta de automação.
3. Deploy. Depois atualize a Site URL do Supabase com o domínio final.

## 4. Depois do primeiro deploy

1. Entre com a conta Google MASTER e conceda o papel (ver `ADMINISTRATION.md`).
2. Importe o EXP-0001 (`npm run admin -- import content/experiments/EXP-0001.json`) ou crie pelo painel.
3. Revise em `/experimentos/ai-racing-game-challenge?previa=1`, publique e só então — com autorização
   explícita — agende a votação.

## Checklist de verificação

- [ ] `/` carrega com estados vazios corretos
- [ ] Login Google e por e-mail/código funcionam (inclusive pelo navegador do Instagram)
- [ ] `/admin` redireciona sem login e mostra "sem acesso" para conta sem papel
- [ ] Cabeçalhos de segurança presentes (`curl -I`)
- [ ] `robots.txt`, `sitemap.xml` e imagem Open Graph respondem

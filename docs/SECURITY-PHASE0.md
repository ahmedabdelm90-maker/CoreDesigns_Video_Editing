# NASAQ — Phase 0 security findings & credential rotation

## Findings (verified)
| Check | Result |
|---|---|
| Tracked files, all 47 commits: OpenAI/Supabase/GitHub/AWS key patterns, JWTs, `sb_secret_`, PEM, `service_role=<value>` | **0 matches** (names only were inspected, no values printed) |
| `.env.local` | git-ignored; only the two public `VITE_SUPABASE_*` names |
| Git remote | no token embedded |
| Session transcript of this project (outside Git): JWT-shaped strings (anon/service_role), `sbp_` tokens, `sb_secret_`, `ghp_` | **0** |
| Session transcript: OpenAI-style key | **1 distinct key, pasted by the owner at the start of the project** → owner confirmed it was revoked and replaced |
| Test-user password | shared in chat (test account only) |

## Does any Supabase service-role credential need rotation?
**No evidence it was ever exposed** (not in Git, not in the transcript, not in any file I produced; Edge Functions read it from the platform-injected `SUPABASE_SERVICE_ROLE_KEY`, never from our code or secrets). Rotation is therefore **not required**. Rotate only if you ever pasted it somewhere (chat, a ticket, Lovable, a screenshot).
The *publishable/anon* key is public by design (it ships in the browser bundle) and needs no rotation; RLS is what protects data.

## Safe rotation procedure (if ever needed) — never paste any value in a chat
1. **Service-role / secret API key:** Dashboard → *Project Settings* → *API Keys* → create a new secret key (or *JWT Keys* → rotate). Edge Functions read `SUPABASE_SERVICE_ROLE_KEY` from the platform; **verify in the dashboard note on that page whether functions pick the new key up automatically — if not, redeploy them** — and only then disable the old key. Check `/ai` and `/knowledge` still work.
   - If the *legacy JWT secret* is rotated, every user session and the anon/service legacy keys change: update `VITE_SUPABASE_ANON_KEY` in Netlify and rebuild; users sign in again.
2. **OpenAI key:** create new key → Dashboard → *Edge Functions* → *Secrets* → update `OPENAI_API_KEY` → test → revoke old key at OpenAI. (Done by the owner already.)
3. **Access tokens (PAT):** Account → *Access Tokens* → delete. Create one only for a deploy and delete it right after. (Done already for `claude-deploy`.)
4. **Database password:** *Project Settings* → *Database* → *Reset database password* (needed after sharing a connection string). Update any local `DB_URL`.
5. **Test user:** delete its library files at `/knowledge` first, then remove the user in *Authentication → Users*.

## Secrets inventory (names only; values live only in Supabase Edge Function Secrets)
`OPENAI_API_KEY`, `AI_PROVIDER`, `AI_MODEL`, `ALLOWED_ORIGIN`, `ANTHROPIC_API_KEY` (optional), `OPENAI_BASE_URL` (optional), `EMAIL_PROVIDER`, `EMAIL_API_KEY`, `EMAIL_FROM`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN` (the last five belong to functions that are written but not deployed). `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` are injected by the platform.
Staging must have its **own** values — never copy production secrets.

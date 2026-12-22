# Archived SQL (never applied, never to be applied)

`0001_client_portal.OBSOLETE.sql` was an early draft of the client-portal schema. It is kept for reference only and was removed from `supabase/migrations/` in Phase 0 because:

- it assumes tables that no migration creates (`clients`, `client_contacts`, `content_items`, a pre-existing `organizations`) — on any real database it fails at its first statement, so it cannot have been applied anywhere;
- it assumes `profiles(user_id, org_id, role)`, but the real `profiles` (0003) is `profiles(id, …)`;
- it uses a different authorization model from 0006/0007 (organizations + organization_members + `has_org_role`).

The portal will be redesigned on top of 0006/0007 in a later phase (see `docs/DB-CONVENTIONS.md`); the ideas worth keeping (hashed single-use invitation tokens, deny-by-default section visibility, approvals bound to a content-version hash, idempotent delivery keys) are already documented in `CLAUDE.md`.

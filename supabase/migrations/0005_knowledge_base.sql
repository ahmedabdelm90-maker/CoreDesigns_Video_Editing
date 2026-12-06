-- STRATEGY OS / SMART TOOLS — Knowledge library (RAG). Private per user (RLS). Run once in the SQL Editor. Does not delete or alter existing data.
create extension if not exists vector with schema extensions;

create table if not exists kb_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,                                  -- shown in citations (book / summary name)
  kind text not null default 'book' check (kind in ('book','summary','other')),
  file_name text, mime text, size_bytes bigint, storage_path text, language text, page_count int,
  status text not null default 'processing' check (status in ('processing','ready','failed')),
  error text, chunk_count int not null default 0, embedding_tokens int not null default 0, embedding_model text,
  last_batch int not null default -1,                   -- idempotent batch upload
  content_hash text,                                    -- SHA-256 of the file: prevents uploading the same file twice
  created_at timestamptz not null default now(),
  unique (user_id, content_hash));
create index if not exists kb_documents_user on kb_documents (user_id, created_at desc);

create table if not exists kb_chunks (
  id uuid primary key default gen_random_uuid(),
  document_id uuid not null references kb_documents(id) on delete cascade,   -- deleting a file deletes its chunks
  user_id uuid not null references auth.users(id) on delete cascade,
  ord int not null, content text not null, page_from int, page_to int, section text, token_count int,
  embedding extensions.vector(1536) not null);
create index if not exists kb_chunks_embedding on kb_chunks using hnsw (embedding extensions.vector_cosine_ops);
create index if not exists kb_chunks_doc on kb_chunks (user_id, document_id, ord);

alter table kb_documents enable row level security;
alter table kb_chunks enable row level security;
create policy kbd_select_own on kb_documents for select using (user_id = auth.uid());
create policy kbd_delete_own on kb_documents for delete using (user_id = auth.uid());
create policy kbc_select_own on kb_chunks for select using (user_id = auth.uid());
-- inserts/updates happen only from the Edge Function (service_role).

-- Similarity search. Called ONLY by the Edge Functions with the verified user id.
create or replace function kb_match_chunks(q extensions.vector(1536), p_user uuid, p_docs uuid[], p_k int)
returns table (id uuid, document_id uuid, title text, content text, page_from int, page_to int, section text, similarity float)
language sql stable set search_path = public, extensions as $$
  select c.id, c.document_id, d.title, c.content, c.page_from, c.page_to, c.section, (1 - (c.embedding <=> q))::float
  from kb_chunks c join kb_documents d on d.id = c.document_id
  where c.user_id = p_user and d.status = 'ready' and (p_docs is null or c.document_id = any(p_docs))
  order by c.embedding <=> q limit least(coalesce(p_k, 6), 20) $$;
revoke execute on function kb_match_chunks(extensions.vector, uuid, uuid[], int) from public, anon, authenticated;
grant execute on function kb_match_chunks(extensions.vector, uuid, uuid[], int) to service_role;

-- Chat/usage columns
alter table ai_conversations add column if not exists source_mode text not null default 'client' check (source_mode in ('client','kb','kb_client'));
alter table ai_usage_log add column if not exists embedding_tokens int, add column if not exists kb_chunks_used int;

-- Grants (new tables are not auto-granted on this project — same fix as 0004)
grant select, insert, update, delete on public.kb_documents, public.kb_chunks to service_role;
grant select on public.kb_documents, public.kb_chunks to authenticated;
grant delete on public.kb_documents to authenticated;
grant execute on function public.kb_match_chunks(extensions.vector, uuid, uuid[], int) to service_role;

-- Private storage bucket for the original files; each user can only touch the folder named with their own user id.
insert into storage.buckets (id, name, public, file_size_limit) values ('kb-files', 'kb-files', false, 20971520) on conflict (id) do nothing;
create policy kbf_select_own on storage.objects for select to authenticated using (bucket_id = 'kb-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy kbf_insert_own on storage.objects for insert to authenticated with check (bucket_id = 'kb-files' and (storage.foldername(name))[1] = auth.uid()::text);
create policy kbf_delete_own on storage.objects for delete to authenticated using (bucket_id = 'kb-files' and (storage.foldername(name))[1] = auth.uid()::text);

-- Model prices (USD per 1M tokens) from OpenAI's pricing pages, checked 2026-12-06. Editable configuration; change them if OpenAI changes prices.
insert into ai_model_pricing (provider, model, input_per_mtok, output_per_mtok) values
  ('openai', 'gpt-5.4-mini', 0.75, 4.50),
  ('openai', 'gpt-5.4-nano', 0.20, 1.25),
  ('openai', 'text-embedding-3-small', 0.02, 0)   -- embeddings have no output tokens
on conflict (provider, model) do update set input_per_mtok = excluded.input_per_mtok, output_per_mtok = excluded.output_per_mtok, updated_at = now();

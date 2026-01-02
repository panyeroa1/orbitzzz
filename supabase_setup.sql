-- Enable UUID extension
create extension if not exists "pgcrypto";

-- Table: transcriptions (for meeting logs)
create table if not exists public.transcriptions (
  id uuid primary key default gen_random_uuid(),
  meeting_id text not null,
  chunk_index integer not null,
  text_original text not null,
  source_language text,
  speaker_label text,
  created_at timestamptz not null default now()
);

-- Index for transcriptions
create index if not exists idx_transcriptions_meeting_created
  on public.transcriptions (meeting_id, created_at);

create unique index if not exists idx_transcriptions_meeting_chunk
  on public.transcriptions (meeting_id, chunk_index);

-- RLS for transcriptions
alter table public.transcriptions enable row level security;

create policy "Allow anon insert transcriptions"
  on public.transcriptions for insert
  with check (true);

create policy "Allow anon select transcriptions"
  on public.transcriptions for select
  using (true);


-- Table: eburon_tts_current (for live transcription/translation)
create table if not exists public.eburon_tts_current (
  id uuid primary key default gen_random_uuid(),
  client_id text not null,
  source_text text not null,
  source_lang_code text null,
  translated_text text null,
  updated_at timestamp with time zone not null default now(),
  constraint eburon_tts_current_client_id_key unique (client_id)
);

-- Index for live tts
create index if not exists idx_eburon_tts_client
  on public.eburon_tts_current (client_id);

-- RLS for eburon_tts_current
alter table public.eburon_tts_current enable row level security;

create policy "Allow anon insert eburon_tts"
  on public.eburon_tts_current for insert
  with check (true);

create policy "Allow anon update eburon_tts"
  on public.eburon_tts_current for update
  using (true);

create policy "Allow anon select eburon_tts"
  on public.eburon_tts_current for select
  using (true);

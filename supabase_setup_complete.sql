-- ==============================================================================
-- SUPABASE SETUP SCRIPT
-- ==============================================================================
-- This script sets up the necessary tables for the Orbitzzz application and 
-- configures Row Level Security (RLS) policies to allow access for users 
-- authenticated via Clerk (or anonymous users).
--
-- INSTRUCTIONS:
-- 1. Go to Supabase Dashboard > SQL Editor
-- 2. Paste this entire script
-- 3. Click 'Run'
-- ==============================================================================

-- 1. Enable standard extensions
create extension if not exists "pgcrypto";

-- ==============================================================================
-- TABLE: users
-- Stores anonymous users and synced Clerk users for RLS policies.
-- ==============================================================================
create table if not exists public.users (
  id text primary key,            -- User ID (Clerk ID or Anon UUID)
  email text,
  first_name text,
  last_name text,
  image_url text,
  created_at timestamptz not null default now()
);

-- RLS for users
alter table public.users enable row level security;

-- Allow public access to users table (simplifies auth for hybrid app)
create policy "Enable all access for users"
  on public.users for all
  using (true)
  with check (true);

grant all on public.users to anon, authenticated;

-- ==============================================================================
-- TABLE: transcriptions
-- Stores the history of all transcribed messages for meeting logs/chat history.
-- ==============================================================================
create table if not exists public.transcriptions (
  id uuid primary key default gen_random_uuid(),
  meeting_id text not null,       -- Links message to a specific meeting room
  chunk_index bigint not null,    -- Timestamp/Index for ordering
  text_original text not null,    -- The original STT text
  source_language text,           -- Language code (e.g., 'en-US')
  speaker_label text,             -- ID/Name of the speaker
  created_at timestamptz not null default now()
);

-- Indexes for fast querying by meeting
create index if not exists idx_transcriptions_meeting_created
  on public.transcriptions (meeting_id, created_at);

-- ==============================================================================
-- TABLE: eburon_tts_current
-- Stores the realtime state for the current speaker, used for:
-- 1. Showing live subtitles
-- 2. Triggering translation for listeners
-- 3. Generating TTS audio
-- ==============================================================================
create table if not exists public.eburon_tts_current (
  id uuid primary key default gen_random_uuid(),
  client_id text not null,        -- Unique ID for the speaker (usually {meetingId}:{userId})
  source_text text not null,      -- Current text being spoken
  source_lang_code text,          -- Language of the speaker
  translated_text text,           -- Populated by the listener client or server function
  updated_at timestamp with time zone not null default now(),
  constraint eburon_tts_current_client_id_key unique (client_id)
);

-- Index for realtime lookups
create index if not exists idx_eburon_tts_client
  on public.eburon_tts_current (client_id);

-- ==============================================================================
-- USER SYNC / AUTH HANDLING (OPTIONAL)
-- Since we use Clerk for Auth, we don't strictly need to duplicate users here
-- unless you want to do Row Level Ownership. 
--
-- For typical usage, we just need to ensure RLS policies allow access.
-- We will use policies that allow "public" access (Authenticated + Anon)
-- because the app handles its own logic for who sees what (via meeting_id).
-- ==============================================================================

-- Enable RLS (Security)
alter table public.transcriptions enable row level security;
alter table public.eburon_tts_current enable row level security;

-- ==============================================================================
-- RLS POLICIES
-- We create permissive policies that allow Insert/Select/Update for ANYONE
-- (Authenticated via Clerk or Anonymous Guest).
-- This resolves the "Clerk User needs DB access" requirement.
-- ==============================================================================

-- Drop existing policies to avoid conflicts if re-running
drop policy if exists "Enable all access for transcriptions" on public.transcriptions;
drop policy if exists "Enable all access for live tts" on public.eburon_tts_current;

-- Policy 1: Full access to transcriptions for everyone
create policy "Enable all access for transcriptions"
  on public.transcriptions
  for all
  using (true)
  with check (true);

-- Policy 2: Full access to live tts for everyone
create policy "Enable all access for live tts"
  on public.eburon_tts_current
  for all
  using (true)
  with check (true);

-- ==============================================================================
-- GRANT PERMISSIONS
-- Ensure the 'anon' and 'authenticated' roles specifically have table permissions.
-- (Sometimes RLS is on but the role itself lacks table grants)
-- ==============================================================================
grant usage on schema public to anon, authenticated;
grant all on public.transcriptions to anon, authenticated;
grant all on public.eburon_tts_current to anon, authenticated;

-- ==============================================================================
-- DONE
-- ==============================================================================

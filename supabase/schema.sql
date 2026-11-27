-- ====================================================================
-- LegalLens: Complete Supabase Schema Definition
-- Includes: Authentication triggers, Contract Vault, Clause Analysis,
--           Vector Embedding support (pgvector), and Storage RLS policies.
-- ====================================================================

-- 1. Enable Required Extensions
create extension if not exists "uuid-ossp";
create extension if not exists "vector";

-- 2. User Profiles Table (Linked to Supabase Auth)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  organization text,
  plan text default 'free',
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.profiles enable row level security;

create policy "Users can view their own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id);

-- Trigger to automatically create a profile record when a new user signs up
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url'
  );
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- 3. Contracts Table (LegalLens Contract Vault)
create table if not exists public.contracts (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete cascade not null,
  filename text not null,
  storage_path text,
  file_url text,
  overall_score numeric default 0,
  risk_label text default 'Unknown',
  high_risk_count integer default 0,
  warning_count integer default 0,
  traps_count integer default 0,
  analysis_data jsonb default '{}'::jsonb,
  analyzed_at timestamp with time zone default timezone('utc'::text, now()) not null,
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.contracts enable row level security;

create policy "Users can view their own contracts"
  on public.contracts for select
  using (auth.uid() = user_id);

create policy "Users can insert their own contracts"
  on public.contracts for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own contracts"
  on public.contracts for update
  using (auth.uid() = user_id);

create policy "Users can delete their own contracts"
  on public.contracts for delete
  using (auth.uid() = user_id);

-- 4. Extracted Clauses Table with pgvector Semantic Search
create table if not exists public.clauses (
  id uuid primary key default uuid_generate_v4(),
  contract_id uuid references public.contracts(id) on delete cascade not null,
  user_id uuid references auth.users(id) on delete cascade not null,
  clause_index integer not null,
  text text not null,
  risk_level text, -- 'high-risk', 'warning', 'safe'
  risk_category text, -- 'auto_renewal', 'termination', 'liability', 'penalty', 'lock_in'
  probe_scores jsonb default '{}'::jsonb,
  embedding vector(384), -- 384-dimensional vector for all-MiniLM-L6-v2
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

alter table public.clauses enable row level security;

create policy "Users can view clauses of their own contracts"
  on public.clauses for select
  using (auth.uid() = user_id);

create policy "Users can insert clauses for their own contracts"
  on public.clauses for insert
  with check (auth.uid() = user_id);

create policy "Users can delete clauses of their own contracts"
  on public.clauses for delete
  using (auth.uid() = user_id);

-- Create HNSW index for fast semantic similarity search over embeddings
create index if not exists clauses_embedding_idx
  on public.clauses
  using hnsw (embedding vector_cosine_ops);

-- Semantic search function using pgvector
create or replace function search_clauses (
  query_embedding vector(384),
  match_threshold float default 0.3,
  match_count int default 10,
  filter_user_id uuid default null
)
returns table (
  id uuid,
  contract_id uuid,
  text text,
  risk_level text,
  risk_category text,
  probe_scores jsonb,
  similarity float
)
language plpgsql
as $$
begin
  return query
  select
    c.id,
    c.contract_id,
    c.text,
    c.risk_level,
    c.risk_category,
    c.probe_scores,
    1 - (c.embedding <=> query_embedding) as similarity
  from public.clauses c
  where (filter_user_id is null or c.user_id = filter_user_id)
    and (1 - (c.embedding <=> query_embedding)) > match_threshold
  order by c.embedding <=> query_embedding
  limit match_count;
end;
$$;

-- 5. Storage Bucket Setup for Contract Files (PDF/DOCX)
-- Insert 'contracts' bucket if it doesn't exist
insert into storage.buckets (id, name, public)
values ('contracts', 'contracts', false)
on conflict (id) do nothing;

-- Storage RLS Policies:
-- Allow authenticated users to view their own uploaded files
create policy "Users can view their own contract files"
  on storage.objects for select
  using (
    bucket_id = 'contracts'
    and (auth.uid()::text = (storage.foldername(name))[1])
  );

-- Allow authenticated users to upload their own contract files
create policy "Users can upload their own contract files"
  on storage.objects for insert
  with check (
    bucket_id = 'contracts'
    and (auth.uid()::text = (storage.foldername(name))[1])
  );

-- Allow authenticated users to delete their own contract files
create policy "Users can delete their own contract files"
  on storage.objects for delete
  using (
    bucket_id = 'contracts'
    and (auth.uid()::text = (storage.foldername(name))[1])
  );

-- HijauLab schema. Run in the Supabase SQL editor (in order: 0001, 0002).
-- RLS is enabled on every table.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text check (char_length(name) <= 80),
  role text check (role in ('founder', 'validator', 'both')),
  is_admin boolean not null default false,
  state text,
  interests text[] not null default '{}',
  skills text check (char_length(skills) <= 300),
  points int not null default 0,
  onboarded boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.waste_streams (
  id serial primary key,
  slug text unique not null,
  name_en text not null,
  name_ms text not null,
  icon text not null default '♻️',
  active boolean not null default true
);

create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  stream_id int references public.waste_streams (id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  concept text not null default '' check (char_length(concept) <= 1500),
  customer text not null default '' check (char_length(customer) <= 500),
  revenue_model text not null default '' check (char_length(revenue_model) <= 500),
  impact text not null default '' check (char_length(impact) <= 500),
  status text not null default 'saved' check (status in ('saved', 'shortlisted', 'archived')),
  rank int not null default 0,
  source text not null default 'manual' check (source in ('ai', 'manual', 'remix')),
  created_at timestamptz not null default now()
);
create index ideas_owner_idx on public.ideas (owner_id, created_at desc);

create table public.concepts (
  id uuid primary key default gen_random_uuid(),
  idea_id uuid references public.ideas (id) on delete set null,
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  stream_id int references public.waste_streams (id) on delete set null,
  title text not null check (char_length(title) between 1 and 120),
  image_url text,
  problem text not null default '' check (char_length(problem) <= 800),
  solution text not null default '' check (char_length(solution) <= 800),
  price_min numeric(10, 2) not null default 0 check (price_min >= 0),
  price_max numeric(10, 2) not null default 0,
  impact text not null default '' check (char_length(impact) <= 500),
  canvas jsonb,
  published boolean not null default false,
  hidden boolean not null default false,
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  check (price_max >= price_min)
);
create index concepts_feed_idx on public.concepts (published, hidden, created_at desc);

create table public.votes (
  id uuid primary key default gen_random_uuid(),
  concept_id uuid not null references public.concepts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  would_buy boolean not null,
  created_at timestamptz not null default now(),
  unique (concept_id, user_id)
);

create table public.survey_answers (
  id uuid primary key default gen_random_uuid(),
  vote_id uuid not null unique references public.votes (id) on delete cascade,
  price_willing numeric(10, 2) check (price_willing >= 0),
  frequency text check (frequency in ('once', 'monthly', 'weekly', 'daily')),
  reason text check (char_length(reason) <= 500),
  created_at timestamptz not null default now()
);

create table public.interests (
  id uuid primary key default gen_random_uuid(),
  concept_id uuid not null references public.concepts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  email text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at timestamptz not null default now(),
  unique (concept_id, email)
);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  concept_id uuid not null references public.concepts (id) on delete cascade,
  demand_score numeric(5, 1) not null,
  vote_count int not null,
  median_price numeric(10, 2),
  verdict text not null check (verdict in ('go', 'pivot', 'stop')),
  summary text not null,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  concept_id uuid not null references public.concepts (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

-- Counts AI calls for per-user rate limiting.
create table public.ai_usage (
  id bigserial primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('generate', 'remix', 'report')),
  created_at timestamptz not null default now()
);
create index ai_usage_user_idx on public.ai_usage (user_id, kind, created_at desc);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.is_admin()
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and is_admin);
$$;

-- Create a profile row for every new auth user.
create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles (id, name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 80));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Validator points (G1): 10 per vote, 5 per survey answered.
create or replace function public.award_vote_points()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.profiles set points = points + 10 where id = new.user_id;
  return new;
end;
$$;

create trigger on_vote_points
  after insert on public.votes
  for each row execute function public.award_vote_points();

create or replace function public.award_survey_points()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.profiles p set points = points + 5
  from public.votes v where v.id = new.vote_id and p.id = v.user_id;
  return new;
end;
$$;

create trigger on_survey_points
  after insert on public.survey_answers
  for each row execute function public.award_survey_points();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.waste_streams enable row level security;
alter table public.ideas enable row level security;
alter table public.concepts enable row level security;
alter table public.votes enable row level security;
alter table public.survey_answers enable row level security;
alter table public.interests enable row level security;
alter table public.reports enable row level security;
alter table public.comments enable row level security;
alter table public.ai_usage enable row level security;

-- profiles: everyone signed in can read; users edit only their own row and
-- only the columns granted below (never is_admin or points).
create policy "profiles read" on public.profiles
  for select to authenticated using (true);
create policy "profiles update own" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (name, role, state, interests, skills, onboarded) on public.profiles to authenticated;

-- waste_streams: public read, admin write.
create policy "streams read" on public.waste_streams
  for select to anon, authenticated using (true);
create policy "streams admin insert" on public.waste_streams
  for insert to authenticated with check (public.is_admin());
create policy "streams admin update" on public.waste_streams
  for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- ideas: owner only.
create policy "ideas owner" on public.ideas
  for all to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());

-- concepts: published + not hidden is public; owner and admin see everything.
-- Owners cannot set hidden/featured (column grants); admins do it server-side.
create policy "concepts read" on public.concepts
  for select to anon, authenticated
  using ((published and not hidden) or owner_id = auth.uid() or public.is_admin());
create policy "concepts insert own" on public.concepts
  for insert to authenticated with check (owner_id = auth.uid());
create policy "concepts update own" on public.concepts
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "concepts delete own" on public.concepts
  for delete to authenticated using (owner_id = auth.uid());
revoke insert, update on public.concepts from anon, authenticated;
grant insert (idea_id, owner_id, stream_id, title, image_url, problem, solution, price_min, price_max, impact, canvas, published)
  on public.concepts to authenticated;
grant update (stream_id, title, image_url, problem, solution, price_min, price_max, impact, canvas, published)
  on public.concepts to authenticated;

-- votes: one per user per card (unique), never on your own card.
-- Only the voter can read a vote row; founders get anonymous aggregates via concept_stats().
create policy "votes insert own" on public.votes
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.concepts c
      where c.id = concept_id and c.published and not c.hidden and c.owner_id <> auth.uid()
    )
  );
create policy "votes read own" on public.votes
  for select to authenticated using (user_id = auth.uid());

-- survey_answers: only the voter can write/read their answer.
create policy "survey insert own" on public.survey_answers
  for insert to authenticated
  with check (exists (select 1 from public.votes v where v.id = vote_id and v.user_id = auth.uid()));
create policy "survey read own" on public.survey_answers
  for select to authenticated
  using (exists (select 1 from public.votes v where v.id = vote_id and v.user_id = auth.uid()));

-- interests: anyone signed in can pre-register; the concept owner reads the list.
create policy "interests insert" on public.interests
  for insert to authenticated with check (user_id = auth.uid());
create policy "interests read" on public.interests
  for select to authenticated
  using (
    user_id = auth.uid()
    or exists (select 1 from public.concepts c where c.id = concept_id and c.owner_id = auth.uid())
  );

-- reports: concept owner only.
create policy "reports owner read" on public.reports
  for select to authenticated
  using (exists (select 1 from public.concepts c where c.id = concept_id and c.owner_id = auth.uid()));
create policy "reports owner insert" on public.reports
  for insert to authenticated
  with check (exists (select 1 from public.concepts c where c.id = concept_id and c.owner_id = auth.uid()));

-- comments: visible unless hidden; write your own; admins hide server-side.
create policy "comments read" on public.comments
  for select to anon, authenticated
  using (not hidden or user_id = auth.uid() or public.is_admin());
create policy "comments insert own" on public.comments
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (select 1 from public.concepts c where c.id = concept_id and c.published and not c.hidden)
  );
create policy "comments delete own" on public.comments
  for delete to authenticated using (user_id = auth.uid());
revoke update on public.comments from anon, authenticated;

-- ai_usage: own rows only.
create policy "ai_usage own" on public.ai_usage
  for select to authenticated using (user_id = auth.uid());
create policy "ai_usage insert own" on public.ai_usage
  for insert to authenticated with check (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Aggregates (anonymous: never return voter identity)
-- ---------------------------------------------------------------------------

create or replace function public.concept_stats(p_concept uuid)
returns json
language plpgsql stable security definer set search_path = public
as $$
declare
  result json;
begin
  if not exists (
    select 1 from public.concepts
    where id = p_concept and (owner_id = auth.uid() or public.is_admin())
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  with v as (
    select * from public.votes where concept_id = p_concept
  ), s as (
    select sa.* from public.survey_answers sa join v on v.id = sa.vote_id
  )
  select json_build_object(
    'total_votes', (select count(*) from v),
    'yes_votes', (select count(*) from v where would_buy),
    'demand_score', coalesce((select round(100.0 * count(*) filter (where would_buy) / nullif(count(*), 0), 1) from v), 0),
    'median_price', (select percentile_cont(0.5) within group (order by price_willing) from s where price_willing is not null),
    'prices', coalesce((select json_agg(price_willing order by price_willing) from s where price_willing is not null), '[]'::json),
    'frequency', (
      select json_build_object(
        'once', count(*) filter (where frequency = 'once'),
        'monthly', count(*) filter (where frequency = 'monthly'),
        'weekly', count(*) filter (where frequency = 'weekly'),
        'daily', count(*) filter (where frequency = 'daily'))
      from s),
    'states', coalesce((
      select json_agg(x order by x.votes desc) from (
        select coalesce(p.state, 'Unknown') as state, count(*) as votes, count(*) filter (where v.would_buy) as yes
        from v left join public.profiles p on p.id = v.user_id
        group by 1) x), '[]'::json),
    'reasons', coalesce((
      select json_agg(r.reason) from (
        select reason from s where coalesce(reason, '') <> '' order by created_at desc limit 50) r), '[]'::json),
    'interest_count', (select count(*) from public.interests where concept_id = p_concept)
  ) into result;

  return result;
end;
$$;

create or replace function public.my_concept_summaries()
returns table (concept_id uuid, total_votes bigint, yes_votes bigint)
language sql stable security definer set search_path = public
as $$
  select c.id, count(v.id), count(v.id) filter (where v.would_buy)
  from public.concepts c
  left join public.votes v on v.concept_id = c.id
  where c.owner_id = auth.uid()
  group by c.id;
$$;

revoke execute on function public.concept_stats(uuid) from public, anon;
grant execute on function public.concept_stats(uuid) to authenticated;
revoke execute on function public.my_concept_summaries() from public, anon;
grant execute on function public.my_concept_summaries() to authenticated;

-- ---------------------------------------------------------------------------
-- Storage: concept cover images (public read, 2 MB, own folder upload)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('concept-images', 'concept-images', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "concept images read" on storage.objects
  for select using (bucket_id = 'concept-images');
create policy "concept images upload own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'concept-images' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "concept images delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'concept-images' and (storage.foldername(name))[1] = auth.uid()::text);

-- When a card was published, for the "What's new" page. created_at is when the
-- card was first saved, which can be days before it goes public.
-- Safe to re-run. The app falls back to created_at until this runs.
alter table public.concepts add column if not exists published_at timestamptz;

update public.concepts set published_at = created_at
where published and published_at is null;

create or replace function public.set_published_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.published and (tg_op = 'INSERT' or not old.published) then
    new.published_at := now();
  end if;
  return new;
end;
$$;

drop trigger if exists concepts_published_at on public.concepts;
create trigger concepts_published_at
before insert or update of published on public.concepts
for each row execute function public.set_published_at();

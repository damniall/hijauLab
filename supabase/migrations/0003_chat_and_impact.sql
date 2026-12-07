-- 0003: AI assistant rate limiting + would-buy frequency for the impact estimate.
-- Safe to run more than once.

-- 1. Allow the "chat" kind in the AI usage log (Tanya HijauLab assistant).
alter table public.ai_usage drop constraint if exists ai_usage_kind_check;
alter table public.ai_usage
  add constraint ai_usage_kind_check check (kind in ('generate', 'remix', 'report', 'chat'));

-- 2. concept_stats(): add frequency_yes (purchase frequency of "would buy" voters
--    only), used for the impact estimate. Everything else is unchanged.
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
    select sa.*, v.would_buy from public.survey_answers sa join v on v.id = sa.vote_id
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
    'frequency_yes', (
      select json_build_object(
        'once', count(*) filter (where frequency = 'once'),
        'monthly', count(*) filter (where frequency = 'monthly'),
        'weekly', count(*) filter (where frequency = 'weekly'),
        'daily', count(*) filter (where frequency = 'daily'))
      from s where would_buy),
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

revoke execute on function public.concept_stats(uuid) from public, anon;
grant execute on function public.concept_stats(uuid) to authenticated;

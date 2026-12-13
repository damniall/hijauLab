-- Concept cards in two languages: the owner's text stays in the main columns,
-- and an AI translation into the other language is stored here, e.g.
-- {"en": {"title": "...", "problem": "...", "solution": "...", "impact": "...", "canvas": {...}}}.
-- Voters see the version that matches their BM/EN setting. Safe to re-run.
alter table public.concepts
  add column if not exists translations jsonb not null default '{}'::jsonb;

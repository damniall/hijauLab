-- Owners may write the stored translation of their own cards (0004 added the
-- column, but concepts only allows updates to the columns granted in 0001).
-- Row access is still limited by the "concepts update own" policy. Safe to re-run.
grant update (translations) on public.concepts to authenticated;

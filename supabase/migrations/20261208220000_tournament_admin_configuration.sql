-- Restore tournament configuration fields used by the admin editor.
-- Existing tournaments receive the historical UI defaults; no scores, entries,
-- prize balances, or reward records are changed.
alter table public.tournaments
  add column if not exists map text not null default 'open',
  add column if not exists size integer not null default 9,
  add column if not exists players integer not null default 2;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'tournaments_size_range_check' and conrelid = 'public.tournaments'::regclass) then
    alter table public.tournaments add constraint tournaments_size_range_check check (size between 7 and 13);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'tournaments_players_range_check' and conrelid = 'public.tournaments'::regclass) then
    alter table public.tournaments add constraint tournaments_players_range_check check (players between 2 and 6);
  end if;
end $$;

-- Keep tournament administration least-privilege at the table boundary.
revoke all on table public.tournaments from anon;
revoke all on table public.tournaments from authenticated;
grant select on table public.tournaments to anon;
grant select, insert, update, delete on table public.tournaments to authenticated;

-- Players may self-register only with identity fields; scoring/group fields are
-- writable only through the admin RLS policy.
revoke all on table public.tournament_entries from anon;
revoke references, trigger, truncate on table public.tournament_entries from authenticated;
revoke insert on table public.tournament_entries from authenticated;
grant select, update, delete on table public.tournament_entries to authenticated;
grant insert (tournament_id, user_email, display_name) on table public.tournament_entries to authenticated;

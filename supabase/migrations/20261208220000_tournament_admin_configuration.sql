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

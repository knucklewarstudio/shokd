-- Shokd account identity foundation.
-- Existing profiles remain valid with a NULL username until players claim one.
-- New registrations should pass username in Supabase Auth user metadata.

alter table public.profiles
  add column username text;

alter table public.profiles
  add constraint profiles_username_format_check
  check (
    username is null
    or (
      length(username) between 3 and 20
      and username ~ '^[A-Za-z0-9_]+$'
    )
  );

create unique index profiles_username_ci_unique
  on public.profiles (lower(username))
  where username is not null;

-- A signed-in player may claim/change only their own public username.
-- The unique index makes case-insensitive collisions impossible.
revoke update on public.profiles from authenticated;
grant update (display_name, username, default_mode, default_difficulty)
  on public.profiles to authenticated;

-- Preserve usernames on email changes and existing profile updates. New Auth
-- users may supply a username; invalid values fail registration rather than
-- silently creating an unusable profile.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_username text;
begin
  requested_username := nullif(btrim(new.raw_user_meta_data ->> 'username'), '');

  if requested_username is not null and (
    length(requested_username) < 3
    or length(requested_username) > 20
    or requested_username !~ '^[A-Za-z0-9_]+$'
  ) then
    raise exception 'Username must be 3-20 characters using letters, numbers, and underscores'
      using errcode = '22023';
  end if;

  insert into public.profiles (id, email, display_name, username)
  values (
    new.id,
    lower(new.email),
    coalesce(
      nullif(new.raw_user_meta_data ->> 'display_name', ''),
      nullif(new.raw_user_meta_data ->> 'full_name', '')
    ),
    requested_username
  )
  on conflict (id) do update
    set email = excluded.email;

  return new;
end;
$$;

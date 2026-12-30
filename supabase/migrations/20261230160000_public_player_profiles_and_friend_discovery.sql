create extension if not exists pg_trgm with schema extensions;

create or replace function public.search_public_players(p_query text)
returns table(user_id uuid, username text)
language sql stable security definer set search_path = ''
as $$
  with input as (select lower(btrim(coalesce(p_query, ''))) as q),
  candidates as (
    select u.id as user_id, split_part(u.email, '@', 1) as username,
      lower(split_part(u.email, '@', 1)) as username_lower, input.q
    from auth.users u cross join input
    where auth.uid() is not null
      and length(input.q) between 2 and 20
      and input.q ~ '^[a-z0-9_]+$'
      and u.id <> (select auth.uid())
      and lower(u.email) like '%@accounts.therook.app'
      and split_part(u.email, '@', 1) ~ '^[A-Za-z0-9_]{3,20}$'
      and (
        lower(split_part(u.email, '@', 1)) like input.q || '%'
        or lower(split_part(u.email, '@', 1)) like '%' || input.q || '%'
        or extensions.similarity(lower(split_part(u.email, '@', 1)), input.q) >= 0.18
      )
  )
  select candidates.user_id, candidates.username
  from candidates
  order by case
      when candidates.username_lower = candidates.q then 0
      when candidates.username_lower like candidates.q || '%' then 1
      when candidates.username_lower like '%' || candidates.q || '%' then 2
      else 3 end,
    extensions.similarity(candidates.username_lower, candidates.q) desc,
    candidates.username_lower
  limit 8
$$;

create or replace function public.get_public_player_profile(p_user_id uuid)
returns table(user_id uuid, username text, bio text, avatar_path text, is_self boolean)
language sql stable security definer set search_path = ''
as $$
  select u.id, split_part(u.email, '@', 1), coalesce(p.bio, ''), p.avatar_path,
    u.id = (select auth.uid())
  from auth.users u
  left join public.player_profiles p on p.user_id = u.id
  where (select auth.uid()) is not null
    and u.id = p_user_id
    and lower(u.email) like '%@accounts.therook.app'
    and split_part(u.email, '@', 1) ~ '^[A-Za-z0-9_]{3,20}$'
$$;

revoke all on function public.search_public_players(text) from public, anon;
grant execute on function public.search_public_players(text) to authenticated;
revoke all on function public.get_public_player_profile(uuid) from public, anon;
grant execute on function public.get_public_player_profile(uuid) to authenticated;

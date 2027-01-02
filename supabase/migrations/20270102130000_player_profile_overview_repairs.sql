-- Keep visited profiles in the player's selected website palette and expose
-- accurate friend and match summaries to signed-in users.
alter table public.player_profiles
  add column if not exists board_theme text,
  add column if not exists site_theme text;

do $migration$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.player_profiles'::regclass
      and conname = 'player_profiles_board_theme_check'
  ) then
    alter table public.player_profiles
      add constraint player_profiles_board_theme_check
      check (board_theme in ('classic', 'emerald', 'ocean', 'purple', 'sunset', 'midnight'));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.player_profiles'::regclass
      and conname = 'player_profiles_site_theme_check'
  ) then
    alter table public.player_profiles
      add constraint player_profiles_site_theme_check
      check (site_theme in ('classic', 'midnight', 'ocean', 'purple', 'sunset'));
  end if;
end;
$migration$;

create or replace function public.get_player_profile_overview(p_user_id uuid)
returns table(
  user_id uuid,
  username text,
  bio text,
  avatar_path text,
  is_self boolean,
  board_theme text,
  site_theme text,
  friends jsonb,
  wins bigint,
  losses bigint,
  draws bigint
)
language sql stable security definer set search_path = ''
as $function$
  select
    u.id,
    split_part(u.email, '@', 1),
    coalesce(p.bio, ''),
    p.avatar_path,
    u.id = (select auth.uid()),
    p.board_theme,
    p.site_theme,
    coalesce((
      select jsonb_agg(
        jsonb_build_object(
          'user_id', listed.friend_id,
          'username', listed.username,
          'is_mutual', listed.is_mutual,
          'is_viewer', listed.is_viewer
        ) order by lower(listed.username)
      )
      from (
        select
          friend_user.id as friend_id,
          split_part(friend_user.email, '@', 1) as username,
          exists (
            select 1
            from public.friend_requests viewer_friendship
            where viewer_friendship.status = 'accepted'
              and (select auth.uid()) in (viewer_friendship.sender_id, viewer_friendship.receiver_id)
              and friend_user.id in (viewer_friendship.sender_id, viewer_friendship.receiver_id)
          ) as is_mutual,
          friend_user.id = (select auth.uid()) as is_viewer
        from public.friend_requests relationship
        join auth.users friend_user
          on friend_user.id = case
            when relationship.sender_id = u.id then relationship.receiver_id
            else relationship.sender_id
          end
        where relationship.status = 'accepted'
          and u.id in (relationship.sender_id, relationship.receiver_id)
          and lower(friend_user.email) like '%@accounts.therook.app'
          and split_part(friend_user.email, '@', 1) ~ '^[A-Za-z0-9_]{3,20}$'
        group by friend_user.id, friend_user.email
        order by lower(split_part(friend_user.email, '@', 1)), friend_user.id
        limit 50
      ) listed
    ), '[]'::jsonb),
    coalesce((
      select count(*)
      from public.friend_matches m
      where u.id in (m.white_id, m.black_id)
        and (
          u.id = (select auth.uid())
          or (m.white_id = u.id and m.black_id = (select auth.uid()))
          or (m.black_id = u.id and m.white_id = (select auth.uid()))
        )
        and m.winner_id = case when u.id = (select auth.uid()) then u.id else (select auth.uid()) end
        and m.status is not null
        and m.status <> 'active'
    ), 0)::bigint,
    coalesce((
      select count(*)
      from public.friend_matches m
      where u.id in (m.white_id, m.black_id)
        and (
          u.id = (select auth.uid())
          or (m.white_id = u.id and m.black_id = (select auth.uid()))
          or (m.black_id = u.id and m.white_id = (select auth.uid()))
        )
        and m.winner_id is not null
        and m.winner_id <> case when u.id = (select auth.uid()) then u.id else (select auth.uid()) end
        and m.status is not null
        and m.status <> 'active'
    ), 0)::bigint,
    coalesce((
      select count(*)
      from public.friend_matches m
      where u.id in (m.white_id, m.black_id)
        and (
          u.id = (select auth.uid())
          or (m.white_id = u.id and m.black_id = (select auth.uid()))
          or (m.black_id = u.id and m.white_id = (select auth.uid()))
        )
        and m.status is not null
        and m.status <> 'active'
        and (m.status = 'draw' or m.winner_id is null)
    ), 0)::bigint
  from auth.users u
  left join public.player_profiles p on p.user_id = u.id
  where (select auth.uid()) is not null
    and u.id = p_user_id
    and lower(u.email) like '%@accounts.therook.app'
    and split_part(u.email, '@', 1) ~ '^[A-Za-z0-9_]{3,20}$'
$function$;

revoke all on function public.get_player_profile_overview(uuid) from public, anon;
grant execute on function public.get_player_profile_overview(uuid) to authenticated;

notify pgrst, 'reload schema';

create table public.friend_game_challenges (
  id uuid primary key default gen_random_uuid(),
  challenger_id uuid not null references auth.users(id) on delete cascade,
  challenged_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friend_game_challenges_distinct_players check (challenger_id <> challenged_id)
);

create unique index friend_game_challenges_one_pending_pair
  on public.friend_game_challenges (least(challenger_id, challenged_id), greatest(challenger_id, challenged_id))
  where status = 'pending';

create index friend_game_challenges_receiver_pending
  on public.friend_game_challenges (challenged_id, created_at desc)
  where status = 'pending';

alter table public.friend_game_challenges enable row level security;
revoke all on public.friend_game_challenges from anon, authenticated, service_role;
grant select on public.friend_game_challenges to authenticated;
create policy friend_game_challenges_participants_read
  on public.friend_game_challenges for select to authenticated
  using (auth.uid() in (challenger_id, challenged_id));

alter table public.friend_matches
  add column if not exists draw_offer_by uuid references auth.users(id) on delete set null;

create or replace function public.create_friend_challenge(p_friend_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_challenge_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if p_friend_id is null or p_friend_id = auth.uid() then
    raise exception 'Challenge an actual friend, not yourself.';
  end if;
  if not exists (
    select 1 from public.friend_requests f
    where f.status = 'accepted'
      and ((f.sender_id = auth.uid() and f.receiver_id = p_friend_id)
        or (f.receiver_id = auth.uid() and f.sender_id = p_friend_id))
  ) then
    raise exception 'Only accepted friends can be challenged.';
  end if;
  if exists (
    select 1 from public.friend_matches m
    where m.status = 'active'
      and ((m.white_id = auth.uid() and m.black_id = p_friend_id)
        or (m.black_id = auth.uid() and m.white_id = p_friend_id))
  ) then
    raise exception 'You already have an active game with this friend.';
  end if;

  insert into public.friend_game_challenges(challenger_id, challenged_id)
  values (auth.uid(), p_friend_id)
  returning id into v_challenge_id;
  return v_challenge_id;
exception
  when unique_violation then
    raise exception 'A game challenge is already waiting between you two.';
end;
$function$;

create or replace function public.respond_friend_challenge(p_challenge_id uuid, p_accept boolean)
returns uuid
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_challenge public.friend_game_challenges%rowtype;
  v_white uuid;
  v_black uuid;
  v_match_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into v_challenge
  from public.friend_game_challenges
  where id = p_challenge_id
  for update;

  if not found or v_challenge.status <> 'pending' then
    raise exception 'This challenge is no longer waiting.';
  end if;
  if v_challenge.challenged_id <> auth.uid() then
    raise exception 'Only the invited friend can answer this challenge.';
  end if;

  if not p_accept then
    update public.friend_game_challenges
      set status = 'declined', updated_at = now()
      where id = p_challenge_id;
    return null;
  end if;

  if random() < 0.5 then
    v_white := v_challenge.challenger_id;
    v_black := v_challenge.challenged_id;
  else
    v_white := v_challenge.challenged_id;
    v_black := v_challenge.challenger_id;
  end if;

  insert into public.friend_matches(white_id, black_id, turn_user_id)
  values (v_white, v_black, v_white)
  returning id into v_match_id;

  update public.friend_game_challenges
    set status = 'accepted', updated_at = now()
    where id = p_challenge_id;
  return v_match_id;
end;
$function$;

create or replace function public.resign_friend_match(p_match_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_match public.friend_matches%rowtype;
  v_winner uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into v_match from public.friend_matches where id = p_match_id for update;
  if not found or v_match.status <> 'active' then raise exception 'This game is no longer active.'; end if;
  if auth.uid() not in (v_match.white_id, v_match.black_id) then raise exception 'You are not playing in this match.'; end if;
  v_winner := case when auth.uid() = v_match.white_id then v_match.black_id else v_match.white_id end;
  update public.friend_matches
    set status = 'resigned', winner_id = v_winner, draw_offer_by = null, updated_at = now()
    where id = p_match_id;
end;
$function$;

create or replace function public.offer_friend_draw(p_match_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_match public.friend_matches%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into v_match from public.friend_matches where id = p_match_id for update;
  if not found or v_match.status <> 'active' then raise exception 'This game is no longer active.'; end if;
  if auth.uid() not in (v_match.white_id, v_match.black_id) then raise exception 'You are not playing in this match.'; end if;
  if v_match.draw_offer_by is not null then raise exception 'A draw offer is already waiting for an answer.'; end if;
  update public.friend_matches set draw_offer_by = auth.uid(), updated_at = now() where id = p_match_id;
end;
$function$;

create or replace function public.respond_friend_draw(p_match_id uuid, p_accept boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_match public.friend_matches%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into v_match from public.friend_matches where id = p_match_id for update;
  if not found or v_match.status <> 'active' then raise exception 'This game is no longer active.'; end if;
  if auth.uid() not in (v_match.white_id, v_match.black_id) then raise exception 'You are not playing in this match.'; end if;
  if v_match.draw_offer_by is null then raise exception 'There is no draw offer waiting.'; end if;
  if v_match.draw_offer_by = auth.uid() then raise exception 'You cannot accept your own draw offer.'; end if;

  if p_accept then
    update public.friend_matches
      set status = 'finished', winner_id = null, draw_offer_by = null, updated_at = now()
      where id = p_match_id;
  else
    update public.friend_matches
      set draw_offer_by = null, updated_at = now()
      where id = p_match_id;
  end if;
end;
$function$;

create or replace function public.get_social_snapshot()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $function$
  select jsonb_build_object(
    'friends', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', case when f.sender_id = auth.uid() then f.receiver_id else f.sender_id end,
        'username', split_part(u.email, '@', 1)
      ) order by lower(split_part(u.email, '@', 1)))
      from public.friend_requests f
      join auth.users u on u.id = case when f.sender_id = auth.uid() then f.receiver_id else f.sender_id end
      where f.status = 'accepted' and auth.uid() in (f.sender_id, f.receiver_id)
    ), '[]'::jsonb),
    'requests', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', f.id,
        'username', split_part(u.email, '@', 1),
        'direction', case when f.receiver_id = auth.uid() then 'incoming' else 'outgoing' end
      ) order by f.created_at desc)
      from public.friend_requests f
      join auth.users u on u.id = case when f.receiver_id = auth.uid() then f.sender_id else f.receiver_id end
      where f.status = 'pending' and auth.uid() in (f.sender_id, f.receiver_id)
    ), '[]'::jsonb),
    'game_challenges', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', c.id,
        'username', split_part(u.email, '@', 1),
        'direction', case when c.challenged_id = auth.uid() then 'incoming' else 'outgoing' end
      ) order by c.created_at desc)
      from public.friend_game_challenges c
      join auth.users u on u.id = case when c.challenged_id = auth.uid() then c.challenger_id else c.challenged_id end
      where c.status = 'pending' and auth.uid() in (c.challenger_id, c.challenged_id)
    ), '[]'::jsonb),
    'matches', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id,
        'white_id', m.white_id,
        'black_id', m.black_id,
        'white', split_part(w.email, '@', 1),
        'black', split_part(b.email, '@', 1),
        'fen', m.fen,
        'moves', m.moves,
        'turn_user_id', m.turn_user_id,
        'status', m.status,
        'winner_id', m.winner_id,
        'draw_offer_by', m.draw_offer_by,
        'updated_at', m.updated_at
      ) order by m.updated_at desc)
      from public.friend_matches m
      join auth.users w on w.id = m.white_id
      join auth.users b on b.id = m.black_id
      where auth.uid() in (m.white_id, m.black_id) and m.status = 'active'
    ), '[]'::jsonb)
  );
$function$;

revoke all on function public.create_friend_match(uuid) from public, anon, authenticated, service_role;
revoke all on function public.create_friend_challenge(uuid) from public, anon, authenticated, service_role;
revoke all on function public.respond_friend_challenge(uuid, boolean) from public, anon, authenticated, service_role;
revoke all on function public.resign_friend_match(uuid) from public, anon, authenticated, service_role;
revoke all on function public.offer_friend_draw(uuid) from public, anon, authenticated, service_role;
revoke all on function public.respond_friend_draw(uuid, boolean) from public, anon, authenticated, service_role;

grant execute on function public.create_friend_challenge(uuid) to authenticated;
grant execute on function public.respond_friend_challenge(uuid, boolean) to authenticated;
grant execute on function public.resign_friend_match(uuid) to authenticated;
grant execute on function public.offer_friend_draw(uuid) to authenticated;
grant execute on function public.respond_friend_draw(uuid, boolean) to authenticated;

-- A move after a draw offer declines it implicitly, so stale offers cannot remain open.
create or replace function public.commit_friend_move(
  p_match_id uuid,
  p_actor uuid,
  p_expected_ply integer,
  p_fen text,
  p_san text,
  p_is_over boolean,
  p_winner uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  current_match public.friend_matches%rowtype;
  next_turn uuid;
begin
  select * into current_match
  from public.friend_matches
  where id = p_match_id
  for update;

  if not found or current_match.status <> 'active' then
    raise exception 'This match is no longer active.';
  end if;
  if p_actor not in (current_match.white_id, current_match.black_id)
    or p_actor <> current_match.turn_user_id then
    raise exception 'It is not your turn.';
  end if;
  if jsonb_array_length(current_match.moves) <> p_expected_ply then
    raise exception 'The board changed. Refresh the game and try again.';
  end if;

  next_turn := case when p_actor = current_match.white_id
    then current_match.black_id else current_match.white_id end;

  update public.friend_matches
  set fen = p_fen,
      moves = current_match.moves || jsonb_build_array(p_san),
      turn_user_id = next_turn,
      status = case when p_is_over then 'finished' else 'active' end,
      winner_id = case when p_is_over then p_winner else null end,
      draw_offer_by = null,
      updated_at = now()
  where id = p_match_id;
end;
$function$;

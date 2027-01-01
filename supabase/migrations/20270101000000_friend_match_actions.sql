-- Server-authoritative resign and draw actions for friend matches.
alter table public.friend_matches
  add column if not exists draw_offer_by uuid references auth.users(id) on delete set null;

-- Preserve the deployment's existing status rules while allowing terminal
-- states written by resign_friend_match and draw_friend_match.
do $$
declare
  current_check text;
  current_expression text;
begin
  select pg_get_constraintdef(c.oid)
    into current_check
    from pg_constraint c
   where c.conrelid = 'public.friend_matches'::regclass
     and c.conname = 'friend_matches_status_check'
     and c.contype = 'c';

  if current_check is not null
     and position('CHECK ' in current_check) = 1 then
    current_expression := substring(current_check from 7);
    execute 'alter table public.friend_matches drop constraint friend_matches_status_check';
    execute format(
      'alter table public.friend_matches add constraint friend_matches_status_check check ((%s) or status in (''resigned'', ''draw''))',
      current_expression
    );
  end if;
end
$$;

drop function if exists public.resign_friend_match(uuid);
create function public.resign_friend_match(p_match_id uuid)
returns void language plpgsql security definer set search_path = '' set row_security = off
as $$
declare m public.friend_matches%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into m from public.friend_matches where id = p_match_id for update;
  if not found or (auth.uid() <> m.white_id and auth.uid() <> m.black_id) then raise exception 'Match not found'; end if;
  if coalesce(m.status, 'active') <> 'active' then raise exception 'Match is already finished'; end if;
  update public.friend_matches set status='resigned', winner_id=case when auth.uid()=m.white_id then m.black_id else m.white_id end, draw_offer_by=null where id=p_match_id;
end $$;

drop function if exists public.draw_friend_match(uuid);
create function public.draw_friend_match(p_match_id uuid)
returns text language plpgsql security definer set search_path = '' set row_security = off
as $$
declare m public.friend_matches%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into m from public.friend_matches where id = p_match_id for update;
  if not found or (auth.uid() <> m.white_id and auth.uid() <> m.black_id) then raise exception 'Match not found'; end if;
  if coalesce(m.status, 'active') <> 'active' then raise exception 'Match is already finished'; end if;
  if m.draw_offer_by is not null and m.draw_offer_by <> auth.uid() then
    update public.friend_matches set status='draw', winner_id=null, draw_offer_by=null where id=p_match_id;
    return 'accepted';
  elsif m.draw_offer_by = auth.uid() then
    update public.friend_matches set draw_offer_by=null where id=p_match_id;
    return 'cancelled';
  else
    update public.friend_matches set draw_offer_by=auth.uid() where id=p_match_id;
    return 'offered';
  end if;
end $$;

revoke all on function public.resign_friend_match(uuid) from public, anon;
revoke all on function public.draw_friend_match(uuid) from public, anon;
grant execute on function public.resign_friend_match(uuid) to authenticated;
grant execute on function public.draw_friend_match(uuid) to authenticated;

-- Server-authoritative resign and draw actions for friend matches.
drop function if exists public.resign_friend_match(uuid);
create function public.resign_friend_match(p_match_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp set row_security = off
as $$
declare m public.friend_matches%rowtype;
begin
  select * into m from public.friend_matches where id = p_match_id for update;
  if not found or (auth.uid() <> m.white_id and auth.uid() <> m.black_id) then raise exception 'Match not found'; end if;
  if coalesce(m.status, 'active') <> 'active' then raise exception 'Match is already finished'; end if;
  update public.friend_matches set status='resigned', winner_id=case when auth.uid()=m.white_id then m.black_id else m.white_id end where id=p_match_id;
end $$;

drop function if exists public.draw_friend_match(uuid);
create function public.draw_friend_match(p_match_id uuid)
returns void language plpgsql security definer set search_path = public, pg_temp set row_security = off
as $$
declare m public.friend_matches%rowtype;
begin
  select * into m from public.friend_matches where id = p_match_id for update;
  if not found or (auth.uid() <> m.white_id and auth.uid() <> m.black_id) then raise exception 'Match not found'; end if;
  if coalesce(m.status, 'active') <> 'active' then raise exception 'Match is already finished'; end if;
  update public.friend_matches set status='draw', winner_id=null where id=p_match_id;
end $$;

grant execute on function public.resign_friend_match(uuid) to authenticated;
grant execute on function public.draw_friend_match(uuid) to authenticated;

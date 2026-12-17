-- Venner i verden (flerspiller): private sanntidskanaler «world:<bruker-id>».
-- Hver spiller sender plassen sin på sin egen kanal. Databasen slipper bare
-- eieren til å sende der, og bare eieren og godkjente venner til å lytte.
-- Ingenting lagres: meldingene er Realtime Broadcast, ikke rader i en tabell.
-- Kontrollert i isolert Postgres med docs/world-rls-check.ts.

create or replace function public.world_listen_allowed(p_topic text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare
  owner uuid;
begin
  if p_topic is null or p_topic !~ '^world:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
    return false;
  end if;
  owner := substring(p_topic from 7)::uuid;
  return auth.uid() is not null
    and public.is_approved_player()
    and exists (select 1 from public.approved_players ap where ap.user_id = owner)
    and (owner = auth.uid() or public.are_friends(auth.uid(), owner));
exception when others then
  return false;
end;
$$;
revoke all on function public.world_listen_allowed(text) from public, anon;
grant execute on function public.world_listen_allowed(text) to authenticated;

drop policy if exists "world: friends listen" on realtime.messages;
create policy "world: friends listen" on realtime.messages
  for select to authenticated
  using (extension = 'broadcast' and public.world_listen_allowed(realtime.topic()));

drop policy if exists "world: send on my own channel" on realtime.messages;
create policy "world: send on my own channel" on realtime.messages
  for insert to authenticated
  with check (
    extension = 'broadcast'
    and auth.uid() is not null
    and realtime.topic() = 'world:' || auth.uid()::text
    and public.is_approved_player()
  );

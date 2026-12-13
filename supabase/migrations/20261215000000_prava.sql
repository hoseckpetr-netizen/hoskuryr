-- Oprávnění přihlášené role pro Data API. Bez nich aplikace dostane "permission denied"
-- a nezobrazí nic, i když RLS pravidla (is_owner) data povolují.
-- RLS dál platí: bez shody v app_owner nepřečte ani nezapíše nikdo nic.
-- anon (nepřihlášený) nedostává nic.

grant usage on schema public to authenticated;

grant select, insert, update, delete on public.shipments to authenticated;
grant select, insert on public.events to authenticated;
grant select on public.settings to authenticated;

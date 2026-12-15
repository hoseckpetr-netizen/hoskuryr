-- Sloučení zásilek nově přepočítá stav: vyhrává pokročilejší stav z obou zásilek
-- (dřív zůstal stav zásilky, do které se slučovalo, i když sloučená zásilka byla dál).
grant execute on function public.status_rank(text) to authenticated;

create or replace function public.merge_shipments(p_keep uuid, p_drop uuid)
returns void
language plpgsql
set search_path to 'public'
as $function$
declare
  k public.shipments;
  d public.shipments;
  v_status text;
begin
  if not public.is_owner() then
    raise exception 'Nemáš oprávnění';
  end if;
  if p_keep = p_drop then
    raise exception 'Nelze sloučit zásilku sama se sebou';
  end if;
  select * into k from public.shipments where id = p_keep for update;
  select * into d from public.shipments where id = p_drop for update;
  if k.id is null or d.id is null then
    raise exception 'Zásilka nenalezena';
  end if;

  update public.events set shipment_id = p_keep where shipment_id = p_drop;

  v_status := k.status;
  if not ('status' = any(k.locked_fields))
     and public.status_rank(d.status) > public.status_rank(k.status) then
    v_status := d.status;
  end if;

  update public.shipments set
    shop = case when k.shop = '' then d.shop else k.shop end,
    shop_domain = case when k.shop_domain = '' then d.shop_domain else k.shop_domain end,
    items = case when jsonb_array_length(k.items) = 0 then d.items else k.items end,
    total_price = coalesce(k.total_price, d.total_price),
    carrier = case when k.carrier = '' then d.carrier else k.carrier end,
    order_numbers = (select coalesce(array_agg(distinct x), '{}') from unnest(k.order_numbers || d.order_numbers) x),
    tracking_numbers = (select coalesce(array_agg(distinct x), '{}') from unnest(k.tracking_numbers || d.tracking_numbers) x),
    pickup_name = case when k.pickup_name = '' then d.pickup_name else k.pickup_name end,
    pickup_address = case when k.pickup_address = '' then d.pickup_address else k.pickup_address end,
    pickup_lat = coalesce(k.pickup_lat, d.pickup_lat),
    pickup_lng = coalesce(k.pickup_lng, d.pickup_lng),
    opening_hours = case when k.opening_hours = '' then d.opening_hours else k.opening_hours end,
    pickup_code = case when k.pickup_code = '' then d.pickup_code else k.pickup_code end,
    pickup_deadline = coalesce(k.pickup_deadline, d.pickup_deadline),
    expected_delivery = coalesce(k.expected_delivery, d.expected_delivery),
    courier_phone = coalesce(k.courier_phone, d.courier_phone),
    status = v_status,
    picked_up_at = coalesce(k.picked_up_at, d.picked_up_at),
    last_event_at = greatest(k.last_event_at, d.last_event_at),
    needs_review = false
  where id = p_keep;

  delete from public.shipments where id = p_drop;
end;
$function$;

-- Jednorázová oprava dřívějších sloučení: stav podle nejpokročilejší události zásilky.
update public.shipments s set
  status = x.st,
  last_event_at = greatest(s.last_event_at, x.at)
from (
  select distinct on (e.shipment_id) e.shipment_id, e.event_type as st, e.occurred_at as at
  from public.events e
  where e.event_type in ('objednano','na_ceste','dorucuje_kuryr','k_vyzvednuti','vyzvednuto','doruceno')
    and e.shipment_id is not null
  order by e.shipment_id, public.status_rank(e.event_type) desc, e.occurred_at desc
) x
where s.id = x.shipment_id
  and not ('status' = any(s.locked_fields))
  and s.status <> 'zruseno'
  and public.status_rank(x.st) > public.status_rank(s.status);

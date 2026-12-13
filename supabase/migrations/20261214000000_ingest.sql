-- Fáze 3: vstup dat z e-mailů. Volá ho jen naplánovaná úloha (serverová role),
-- nikdy aplikace v prohlížeči. Veřejný klíč ani přihlášený uživatel funkce zavolat nesmí.

alter table public.shipments add column last_event_at timestamptz;

-- ---------------------------------------------------------------------------
-- Pomocné funkce pro kontrolu vstupu (chyba = výjimka, nic se nezapíše)
-- ---------------------------------------------------------------------------
create function public.ingest_text(j jsonb, k text, maxlen int) returns text
language plpgsql immutable set search_path = public
as $$
declare v jsonb := j -> k;
begin
  if v is null or jsonb_typeof(v) = 'null' then return null; end if;
  if jsonb_typeof(v) <> 'string' then
    raise exception 'ingest_event: pole % musí být text', k using errcode = '22023';
  end if;
  if length(v #>> '{}') > maxlen then
    raise exception 'ingest_event: pole % je příliš dlouhé', k using errcode = '22023';
  end if;
  return btrim(v #>> '{}');
end $$;

create function public.ingest_num(j jsonb, k text, lo numeric, hi numeric) returns numeric
language plpgsql immutable set search_path = public
as $$
declare v jsonb := j -> k; n numeric;
begin
  if v is null or jsonb_typeof(v) = 'null' then return null; end if;
  if jsonb_typeof(v) <> 'number' then
    raise exception 'ingest_event: pole % musí být číslo', k using errcode = '22023';
  end if;
  n := (v #>> '{}')::numeric;
  if n < lo or n > hi then
    raise exception 'ingest_event: pole % je mimo povolený rozsah', k using errcode = '22023';
  end if;
  return n;
end $$;

create function public.ingest_strs(j jsonb, k text, maxcount int, maxlen int) returns text[]
language plpgsql immutable set search_path = public
as $$
declare v jsonb := j -> k; e jsonb; out text[] := '{}'; t text;
begin
  if v is null or jsonb_typeof(v) = 'null' then return out; end if;
  if jsonb_typeof(v) <> 'array' then
    raise exception 'ingest_event: pole % musí být seznam', k using errcode = '22023';
  end if;
  if jsonb_array_length(v) > maxcount then
    raise exception 'ingest_event: pole % má příliš mnoho položek', k using errcode = '22023';
  end if;
  for e in select * from jsonb_array_elements(v) loop
    if jsonb_typeof(e) <> 'string' or length(e #>> '{}') > maxlen then
      raise exception 'ingest_event: neplatná položka v poli %', k using errcode = '22023';
    end if;
    t := btrim(e #>> '{}');
    if t <> '' and not (t = any(out)) then out := out || t; end if;
  end loop;
  return out;
end $$;

create function public.ingest_ts(j jsonb, k text) returns timestamptz
language plpgsql immutable set search_path = public
as $$
declare t text := public.ingest_text(j, k, 40);
begin
  if t is null or t = '' then return null; end if;
  -- časové pásmo musí být uvedené (např. +01:00), jinak by se datum posunulo
  if t !~ '^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}(:?\d{2})?)$' then
    raise exception 'ingest_event: pole % musí být datum a čas s časovým pásmem', k using errcode = '22023';
  end if;
  return t::timestamptz;
exception when invalid_datetime_format or datetime_field_overflow then
  raise exception 'ingest_event: pole % není platné datum', k using errcode = '22023';
end $$;

create function public.status_rank(s text) returns int
language sql immutable set search_path = public
as $$
  select case s
    when 'objednano' then 1 when 'na_ceste' then 2 when 'dorucuje_kuryr' then 3
    when 'k_vyzvednuti' then 4 when 'vyzvednuto' then 5 when 'doruceno' then 5
    when 'zruseno' then 6 else 0 end
$$;

-- ---------------------------------------------------------------------------
-- ingest_event(payload): jediný zápis z e-mailů
-- ---------------------------------------------------------------------------
create function public.ingest_event(payload jsonb) returns jsonb
language plpgsql set search_path = public
as $$
declare
  v_allowed text[] := array['message_id','thread_id','occurred_at','event_type','confidence','shop','carrier',
    'delivery_type','order_numbers','tracking_numbers','items','total_price','currency','pickup',
    'expected_delivery','courier_phone'];
  v_pickup_allowed text[] := array['name','address','lat','lng','opening_hours','code','deadline'];
  k text;
  it jsonb;
  pk jsonb;
  v_msg text; v_thread text; v_at timestamptz; v_type text; v_conf numeric;
  v_shop text; v_carrier text; v_dtype text; v_orders text[]; v_tracks text[]; v_orders_l text[];
  v_items jsonb := '[]'; v_total numeric; v_cur text;
  v_pname text; v_paddr text; v_lat numeric; v_lng numeric; v_hours text; v_code text; v_deadline timestamptz;
  v_exp date; v_phone text; v_exp_txt text;
  v_status text; v_review boolean := false;
  v_ids uuid[]; v_id uuid; v_loose boolean; s public.shipments; v_newer boolean; v_new_status text; v_summary text; v_result text;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'ingest_event: vstup musí být objekt' using errcode = '22023';
  end if;
  if length(payload::text) > 100000 then
    raise exception 'ingest_event: vstup je příliš velký' using errcode = '22023';
  end if;

  -- neznámé klíče se odmítnou
  for k in select jsonb_object_keys(payload) loop
    if not (k = any(v_allowed)) then
      raise exception 'ingest_event: neznámý klíč %', k using errcode = '22023';
    end if;
  end loop;

  v_msg := public.ingest_text(payload, 'message_id', 300);
  if v_msg is null or v_msg = '' then
    raise exception 'ingest_event: chybí message_id' using errcode = '22023';
  end if;
  v_thread := public.ingest_text(payload, 'thread_id', 300);
  v_at := public.ingest_ts(payload, 'occurred_at');
  if v_at is null then
    raise exception 'ingest_event: chybí occurred_at' using errcode = '22023';
  end if;
  v_type := public.ingest_text(payload, 'event_type', 40);
  if v_type is null or not (v_type = any(array['objednano','na_ceste','dorucuje_kuryr','k_vyzvednuti',
       'pripomenuti','vyzvednuto','doruceno','zruseno','ignorovano'])) then
    raise exception 'ingest_event: neplatný event_type' using errcode = '22023';
  end if;
  v_conf := public.ingest_num(payload, 'confidence', 0, 1);
  if v_conf is null then
    raise exception 'ingest_event: chybí confidence' using errcode = '22023';
  end if;

  v_shop := coalesce(public.ingest_text(payload, 'shop', 200), '');
  v_carrier := coalesce(public.ingest_text(payload, 'carrier', 100), '');
  v_dtype := nullif(public.ingest_text(payload, 'delivery_type', 20), '');
  if v_dtype is not null and not (v_dtype = any(array['box','vydejni_misto','prodejna','kuryr'])) then
    raise exception 'ingest_event: neplatný delivery_type' using errcode = '22023';
  end if;
  v_orders := public.ingest_strs(payload, 'order_numbers', 20, 100);
  -- sledovací čísla bez mezer a velkými písmeny, aby se shodla napříč e-maily
  select coalesce(array_agg(distinct regexp_replace(upper(x), '\s', '', 'g')), '{}')
    into v_tracks from unnest(public.ingest_strs(payload, 'tracking_numbers', 20, 100)) x;
  v_total := public.ingest_num(payload, 'total_price', 0, 100000000);
  v_cur := coalesce(nullif(public.ingest_text(payload, 'currency', 8), ''), 'CZK');
  v_phone := nullif(public.ingest_text(payload, 'courier_phone', 40), '');
  v_exp_txt := public.ingest_text(payload, 'expected_delivery', 10);
  if v_exp_txt is not null and v_exp_txt <> '' then
    if v_exp_txt !~ '^\d{4}-\d{2}-\d{2}$' then
      raise exception 'ingest_event: expected_delivery musí být datum RRRR-MM-DD' using errcode = '22023';
    end if;
    begin
      v_exp := v_exp_txt::date;
    exception when others then
      raise exception 'ingest_event: expected_delivery není platné datum' using errcode = '22023';
    end;
  end if;

  if payload ? 'items' and jsonb_typeof(payload -> 'items') <> 'null' then
    if jsonb_typeof(payload -> 'items') <> 'array' or jsonb_array_length(payload -> 'items') > 50 then
      raise exception 'ingest_event: neplatné items' using errcode = '22023';
    end if;
    for it in select * from jsonb_array_elements(payload -> 'items') loop
      if jsonb_typeof(it) <> 'object' then
        raise exception 'ingest_event: položka zboží musí být objekt' using errcode = '22023';
      end if;
      for k in select jsonb_object_keys(it) loop
        if not (k = any(array['name','qty','price'])) then
          raise exception 'ingest_event: neznámý klíč % u zboží', k using errcode = '22023';
        end if;
      end loop;
      if coalesce(public.ingest_text(it, 'name', 300), '') = '' then
        raise exception 'ingest_event: zboží bez názvu' using errcode = '22023';
      end if;
      v_items := v_items || jsonb_build_array(jsonb_build_object(
        'name', public.ingest_text(it, 'name', 300),
        'qty', coalesce(public.ingest_num(it, 'qty', 1, 999), 1),
        'price', public.ingest_num(it, 'price', 0, 100000000)));
    end loop;
  end if;

  pk := payload -> 'pickup';
  if pk is not null and jsonb_typeof(pk) <> 'null' then
    if jsonb_typeof(pk) <> 'object' then
      raise exception 'ingest_event: pickup musí být objekt' using errcode = '22023';
    end if;
    for k in select jsonb_object_keys(pk) loop
      if not (k = any(v_pickup_allowed)) then
        raise exception 'ingest_event: neznámý klíč % u pickup', k using errcode = '22023';
      end if;
    end loop;
    v_pname := public.ingest_text(pk, 'name', 200);
    v_paddr := public.ingest_text(pk, 'address', 300);
    v_lat := public.ingest_num(pk, 'lat', -90, 90);
    v_lng := public.ingest_num(pk, 'lng', -180, 180);
    v_hours := public.ingest_text(pk, 'opening_hours', 300);
    v_code := regexp_replace(coalesce(public.ingest_text(pk, 'code', 40), ''), '\s', '', 'g');
    v_deadline := public.ingest_ts(pk, 'deadline');
  end if;
  v_pname := coalesce(v_pname, ''); v_paddr := coalesce(v_paddr, '');
  v_hours := coalesce(v_hours, ''); v_code := coalesce(v_code, '');

  -- jeden zpracovatel najednou (párování nesmí běžet souběžně)
  perform pg_advisory_xact_lock(7001);

  if exists (select 1 from public.events where message_id = v_msg) then
    return jsonb_build_object('result', 'duplicate');
  end if;

  if v_type = 'ignorovano' then
    insert into public.events (shipment_id, message_id, thread_id, event_type, occurred_at, summary)
      values (null, v_msg, v_thread, 'ignorovano', v_at, 'Ignorováno');
    return jsonb_build_object('result', 'ignored');
  end if;

  v_status := case v_type when 'pripomenuti' then null else v_type end;
  v_review := v_conf < 0.8;

  -- 1) párování podle sledovacího čísla
  if cardinality(v_tracks) > 0 then
    select array_agg(id order by created_at) into v_ids
      from public.shipments where tracking_numbers && v_tracks;
    if v_ids is not null then
      v_id := v_ids[1];
      if cardinality(v_ids) > 1 then v_review := true; end if;
    end if;
  end if;

  -- 2) párování podle čísla objednávky u stejného obchodu
  if v_id is null and cardinality(v_orders) > 0 then
    select array_agg(lower(o)) into v_orders_l from unnest(v_orders) o;
    select x.id, (x.shop = '' or v_shop = '') into v_id, v_loose
      from public.shipments x
      where (select array_agg(lower(o)) from unnest(x.order_numbers) o) && v_orders_l
        and (x.shop = '' or v_shop = '' or lower(x.shop) = lower(v_shop))
      order by x.created_at limit 1;
    -- obchod u jedné ze stran chybí: spárujeme, ale necháme zkontrolovat
    if v_id is not null and v_loose then v_review := true; end if;
  end if;

  if v_id is null then
    -- nová zásilka
    if v_type = 'pripomenuti' then
      v_review := true; -- připomenutí bez známé zásilky
    end if;
    -- stejné zboží u stejného obchodu se nikdy neslučuje, jen se označí ke kontrole
    if v_shop <> '' and jsonb_array_length(v_items) > 0 and exists (
      select 1 from public.shipments x
      where lower(x.shop) = lower(v_shop)
        and x.status in ('objednano', 'na_ceste', 'dorucuje_kuryr', 'k_vyzvednuti')
        and (select array_agg(lower(e ->> 'name') order by lower(e ->> 'name')) from jsonb_array_elements(x.items) e)
          = (select array_agg(lower(e ->> 'name') order by lower(e ->> 'name')) from jsonb_array_elements(v_items) e)
    ) then
      v_review := true;
    end if;
    insert into public.shipments (shop, items, total_price, currency, carrier, delivery_type, order_numbers,
        tracking_numbers, status, pickup_name, pickup_address, pickup_lat, pickup_lng, opening_hours, pickup_code,
        pickup_deadline, expected_delivery, courier_phone, needs_review, source, last_event_at, picked_up_at)
      values (v_shop, v_items, v_total, v_cur, v_carrier, coalesce(v_dtype, 'vydejni_misto'), v_orders,
        v_tracks, coalesce(v_status, 'k_vyzvednuti'), v_pname, v_paddr, v_lat, v_lng, v_hours, v_code,
        v_deadline, v_exp, v_phone, v_review, 'email', v_at,
        case when v_status in ('vyzvednuto', 'doruceno') then v_at end)
      returning id into v_id;
    v_result := 'created';
  else
    select * into s from public.shipments where id = v_id for update;
    -- novější e-mail smí přepsat dosavadní hodnotu, starší jen doplnit prázdné
    v_newer := s.last_event_at is null or v_at >= s.last_event_at;
    v_new_status := s.status;
    if v_status is not null and not ('status' = any(s.locked_fields))
       and public.status_rank(v_status) > public.status_rank(s.status)
       and (v_status <> 'zruseno' or public.status_rank(s.status) < 5) then
      v_new_status := v_status;
    end if;

    update public.shipments set
      shop = case when 'shop' = any(locked_fields) or shop <> '' then shop else v_shop end,
      items = case when 'items' = any(locked_fields) or jsonb_array_length(items) > 0 then items else v_items end,
      total_price = case when 'total_price' = any(locked_fields) then total_price else coalesce(total_price, v_total) end,
      carrier = case when 'carrier' = any(locked_fields) or v_carrier = '' then carrier
                     when carrier = '' or v_newer then v_carrier else carrier end,
      delivery_type = case when 'delivery_type' = any(locked_fields) or v_dtype is null then delivery_type
                           when v_newer then v_dtype else delivery_type end,
      order_numbers = case when 'order_numbers' = any(locked_fields) then order_numbers
                           else (select coalesce(array_agg(distinct x), '{}') from unnest(order_numbers || v_orders) x) end,
      tracking_numbers = case when 'tracking_numbers' = any(locked_fields) then tracking_numbers
                              else (select coalesce(array_agg(distinct x), '{}') from unnest(tracking_numbers || v_tracks) x) end,
      pickup_name = case when 'pickup_name' = any(locked_fields) or v_pname = '' then pickup_name
                         when pickup_name = '' or v_newer then v_pname else pickup_name end,
      pickup_address = case when 'pickup_address' = any(locked_fields) or v_paddr = '' then pickup_address
                            when pickup_address = '' or v_newer then v_paddr else pickup_address end,
      pickup_lat = case when 'pickup_address' = any(locked_fields) or v_lat is null or v_lng is null then pickup_lat
                        when pickup_lat is null or v_newer then v_lat else pickup_lat end,
      pickup_lng = case when 'pickup_address' = any(locked_fields) or v_lat is null or v_lng is null then pickup_lng
                        when pickup_lng is null or v_newer then v_lng else pickup_lng end,
      opening_hours = case when 'opening_hours' = any(locked_fields) or v_hours = '' then opening_hours
                           when opening_hours = '' or v_newer then v_hours else opening_hours end,
      pickup_code = case when 'pickup_code' = any(locked_fields) or v_code = '' then pickup_code
                         when pickup_code = '' or v_newer then v_code else pickup_code end,
      pickup_deadline = case when 'pickup_deadline' = any(locked_fields) or v_deadline is null then pickup_deadline
                             when pickup_deadline is null or v_newer then v_deadline else pickup_deadline end,
      expected_delivery = case when 'expected_delivery' = any(locked_fields) or v_exp is null then expected_delivery
                               when expected_delivery is null or v_newer then v_exp else expected_delivery end,
      courier_phone = case when 'courier_phone' = any(locked_fields) or v_phone is null then courier_phone
                           when courier_phone is null or v_newer then v_phone else courier_phone end,
      status = v_new_status,
      picked_up_at = case when picked_up_at is null and v_new_status in ('vyzvednuto', 'doruceno')
                               and s.status not in ('vyzvednuto', 'doruceno') then v_at else picked_up_at end,
      needs_review = needs_review or v_review,
      last_event_at = greatest(coalesce(last_event_at, v_at), v_at)
    where id = v_id;
    v_result := 'updated';
  end if;

  v_summary := case v_type
    when 'objednano' then 'Objednávka potvrzena'
    when 'na_ceste' then 'Zásilka na cestě'
    when 'dorucuje_kuryr' then 'Doručuje kurýr'
    when 'k_vyzvednuti' then 'Připraveno k vyzvednutí' || case when v_pname <> '' then ': ' || v_pname else '' end
    when 'pripomenuti' then 'Připomenutí: blíží se konec lhůty'
    when 'vyzvednuto' then 'Vyzvednuto'
    when 'doruceno' then 'Doručeno'
    when 'zruseno' then 'Zrušeno'
    else v_type end;
  insert into public.events (shipment_id, message_id, thread_id, event_type, occurred_at, summary)
    values (v_id, v_msg, v_thread, v_type, v_at, v_summary);

  return jsonb_build_object('result', v_result, 'shipment_id', v_id,
    'needs_review', (select needs_review from public.shipments where id = v_id));
end $$;

-- Které z těchto zpráv už jsou zpracované (úloha je přeskočí)
create function public.ingest_known(ids text[]) returns setof text
language sql stable set search_path = public
as $$
  select message_id from public.events where message_id = any(ids[1:500]);
$$;

-- Konec běhu automatu: zapíše běh a čas posledního čtení pošty
create function public.ingest_finish(p_processed int, p_ignored int, p_errors int, p_note text default null)
returns void
language plpgsql set search_path = public
as $$
begin
  insert into public.ingest_runs (started_at, finished_at, processed, ignored, errors, note)
    values (now(), now(), greatest(p_processed, 0), greatest(p_ignored, 0), greatest(p_errors, 0), left(p_note, 1000));
  update public.settings set last_mail_read_at = now();
end $$;

-- Nic z toho nesmí volat veřejný klíč ani přihlášený uživatel aplikace
revoke all on function public.ingest_text(jsonb, text, int) from public, anon, authenticated;
revoke all on function public.ingest_num(jsonb, text, numeric, numeric) from public, anon, authenticated;
revoke all on function public.ingest_strs(jsonb, text, int, int) from public, anon, authenticated;
revoke all on function public.ingest_ts(jsonb, text) from public, anon, authenticated;
revoke all on function public.status_rank(text) from public, anon, authenticated;
revoke all on function public.ingest_event(jsonb) from public, anon, authenticated;
revoke all on function public.ingest_known(text[]) from public, anon, authenticated;
revoke all on function public.ingest_finish(int, int, int, text) from public, anon, authenticated;

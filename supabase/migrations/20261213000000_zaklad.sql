-- Hoškurýr: základní databáze. Všechny tabulky mají zapnuté RLS.
-- Přístup má jen přihlášený uživatel, jehož e-mail je v tabulce app_owner.

-- ---------------------------------------------------------------------------
-- Majitel aplikace (e-mail se vkládá ručně v Supabase, v repozitáři není)
-- ---------------------------------------------------------------------------
create table public.app_owner (
  email text primary key check (email = lower(email) and length(email) <= 254)
);
alter table public.app_owner enable row level security;
-- Žádná politika: číst ji smí jen funkce is_owner() níže.

create function public.is_owner() returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.app_owner
    where email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;

-- ---------------------------------------------------------------------------
-- Zásilky
-- ---------------------------------------------------------------------------
create table public.shipments (
  id uuid primary key default gen_random_uuid(),
  shop text not null default '' check (length(shop) <= 200),
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array'),
  total_price numeric check (total_price >= 0),
  currency text not null default 'CZK' check (length(currency) <= 8),
  carrier text not null default '' check (length(carrier) <= 100),
  delivery_type text not null default 'vydejni_misto'
    check (delivery_type in ('box', 'vydejni_misto', 'prodejna', 'kuryr')),
  order_numbers text[] not null default '{}',
  tracking_numbers text[] not null default '{}',
  status text not null default 'objednano'
    check (status in ('objednano', 'na_ceste', 'dorucuje_kuryr', 'k_vyzvednuti', 'vyzvednuto', 'doruceno', 'zruseno')),
  pickup_name text not null default '' check (length(pickup_name) <= 200),
  pickup_address text not null default '' check (length(pickup_address) <= 300),
  pickup_lat numeric check (pickup_lat between -90 and 90),
  pickup_lng numeric check (pickup_lng between -180 and 180),
  opening_hours text not null default '' check (length(opening_hours) <= 300),
  pickup_code text not null default '' check (length(pickup_code) <= 40),
  pickup_deadline timestamptz,
  expected_delivery date,
  courier_phone text check (length(courier_phone) <= 40),
  needs_review boolean not null default false,
  locked_fields text[] not null default '{}',
  source text not null default 'manual' check (source in ('email', 'manual')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  picked_up_at timestamptz
);
create index shipments_status_idx on public.shipments (status);

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger shipments_touch before update on public.shipments
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Události (časová osa; message_id zajišťuje, že se e-mail nezpracuje dvakrát)
-- ---------------------------------------------------------------------------
create table public.events (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid references public.shipments (id) on delete cascade,
  message_id text unique check (length(message_id) <= 300),
  thread_id text check (length(thread_id) <= 300),
  event_type text not null check (length(event_type) <= 40),
  occurred_at timestamptz not null default now(),
  summary text not null default '' check (length(summary) <= 500),
  created_at timestamptz not null default now()
);
create index events_shipment_idx on public.events (shipment_id, occurred_at desc);

-- ---------------------------------------------------------------------------
-- Nastavení (jeden řádek), odběry notifikací, log notifikací, běhy automatu
-- ---------------------------------------------------------------------------
create table public.settings (
  id boolean primary key default true check (id),
  notify_enabled boolean not null default true,
  notify_pickup boolean not null default true,
  notify_deadline boolean not null default true,
  deadline_hours int not null default 24 check (deadline_hours in (6, 24, 48)),
  notify_courier boolean not null default true,
  quiet_start time not null default '21:00',
  quiet_end time not null default '07:00',
  timezone text not null default 'Europe/Prague',
  last_mail_read_at timestamptz
);
insert into public.settings (id) values (true);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text not null unique check (length(endpoint) <= 2000),
  p256dh text not null check (length(p256dh) <= 300),
  auth text not null check (length(auth) <= 300),
  created_at timestamptz not null default now()
);

create table public.notification_log (
  id uuid primary key default gen_random_uuid(),
  shipment_id uuid references public.shipments (id) on delete cascade,
  kind text not null check (length(kind) <= 40),
  dedupe_key text not null default '' check (length(dedupe_key) <= 100),
  sent_at timestamptz not null default now(),
  unique (shipment_id, kind, dedupe_key)
);

create table public.ingest_runs (
  id uuid primary key default gen_random_uuid(),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  processed int not null default 0,
  ignored int not null default 0,
  errors int not null default 0,
  note text check (length(note) <= 1000)
);

-- ---------------------------------------------------------------------------
-- RLS: vše jen pro majitele; anon nemá nic
-- ---------------------------------------------------------------------------
alter table public.shipments enable row level security;
alter table public.events enable row level security;
alter table public.settings enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.notification_log enable row level security;
alter table public.ingest_runs enable row level security;

create policy owner_all on public.shipments for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
create policy owner_all on public.events for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
create policy owner_all on public.settings for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
create policy owner_all on public.push_subscriptions for all to authenticated
  using (public.is_owner()) with check (public.is_owner());
-- Log a běhy zapisuje jen automat (serverová role), aplikace je smí jen číst.
create policy owner_read on public.notification_log for select to authenticated
  using (public.is_owner());
create policy owner_read on public.ingest_runs for select to authenticated
  using (public.is_owner());

revoke all on all tables in schema public from anon;
revoke all on all sequences in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;

-- ---------------------------------------------------------------------------
-- Sloučení dvou zásilek: zachová p_keep, doplní z p_drop prázdná pole,
-- přesune události a p_drop smaže. Běží s právy volajícího (RLS platí).
-- ---------------------------------------------------------------------------
create function public.merge_shipments(p_keep uuid, p_drop uuid) returns void
language plpgsql security invoker set search_path = public
as $$
declare
  k public.shipments;
  d public.shipments;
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

  update public.shipments set
    shop = case when k.shop = '' then d.shop else k.shop end,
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
    needs_review = false
  where id = p_keep;

  delete from public.shipments where id = p_drop;
end;
$$;
revoke all on function public.merge_shipments(uuid, uuid) from public, anon;
grant execute on function public.merge_shipments(uuid, uuid) to authenticated;

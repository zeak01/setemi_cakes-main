create extension if not exists pgcrypto;

create type public.user_role as enum ('customer', 'admin');
create type public.fulfillment_type as enum ('pickup', 'delivery');
create type public.order_status as enum ('pending', 'confirmed', 'preparing', 'ready_for_pickup', 'out_for_delivery', 'completed', 'cancelled');
create type public.payment_status as enum ('unpaid', 'paid', 'refunded');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  role public.user_role not null default 'customer',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  image_url text,
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  category_id uuid references public.categories(id) on delete set null,
  price numeric(12,2) not null check (price > 0),
  image_url text,
  is_available boolean not null default true,
  is_featured boolean not null default false,
  preparation_time integer check (preparation_time is null or preparation_time > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  public_reference text not null unique,
  customer_name text not null check (length(trim(customer_name)) between 1 and 100),
  customer_phone text not null check (length(trim(customer_phone)) between 7 and 30),
  customer_email text,
  fulfillment public.fulfillment_type not null,
  delivery_address text,
  order_notes text,
  subtotal numeric(12,2) not null check (subtotal >= 0),
  delivery_fee numeric(12,2) not null default 0 check (delivery_fee >= 0),
  total numeric(12,2) not null check (total = subtotal + delivery_fee),
  payment_method text not null default 'manual_confirmation',
  payment_status public.payment_status not null default 'unpaid',
  order_status public.order_status not null default 'pending',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint delivery_address_required check (fulfillment <> 'delivery' or nullif(trim(delivery_address), '') is not null)
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  product_id uuid references public.products(id) on delete set null,
  product_name_snapshot text not null,
  unit_price_snapshot numeric(12,2) not null check (unit_price_snapshot > 0),
  quantity integer not null check (quantity between 1 and 99),
  line_total numeric(12,2) generated always as (unit_price_snapshot * quantity) stored
);

create table public.order_status_history (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  previous_status public.order_status,
  new_status public.order_status not null,
  changed_by uuid references auth.users(id) on delete set null,
  note text,
  created_at timestamptz not null default now()
);

create table public.site_settings (
  setting_key text primary key,
  setting_value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);

create index products_category_idx on public.products(category_id);
create index products_public_menu_idx on public.products(is_available, is_featured);
create index orders_created_at_idx on public.orders(created_at desc);
create index orders_status_created_idx on public.orders(order_status, created_at desc);
create index order_items_order_idx on public.order_items(order_id);
create index order_status_history_order_idx on public.order_status_history(order_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at before update on public.profiles for each row execute function public.set_updated_at();
create trigger categories_updated_at before update on public.categories for each row execute function public.set_updated_at();
create trigger products_updated_at before update on public.products for each row execute function public.set_updated_at();
create trigger orders_updated_at before update on public.orders for each row execute function public.set_updated_at();

create or replace function public.provision_profile()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, role)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''), 'customer')
  on conflict (id) do nothing;
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.provision_profile();

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.order_status_history enable row level security;
alter table public.site_settings enable row level security;

create policy "Profile owner or admin can read profiles" on public.profiles
  for select to authenticated using ((select auth.uid()) = id or (select public.is_admin()));
create policy "Admins can update profiles" on public.profiles
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Public can read active categories" on public.categories
  for select to anon, authenticated using (is_active or (select public.is_admin()));
create policy "Admins manage categories" on public.categories
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Public can read available products" on public.products
  for select to anon, authenticated using (is_available or (select public.is_admin()));
create policy "Admins manage products" on public.products
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

create policy "Admins read orders" on public.orders
  for select to authenticated using ((select public.is_admin()));
create policy "Admins update orders" on public.orders
  for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "Admins read order items" on public.order_items
  for select to authenticated using ((select public.is_admin()));
create policy "Admins read order history" on public.order_status_history
  for select to authenticated using ((select public.is_admin()));
create policy "Admins manage site settings" on public.site_settings
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));

revoke insert, update, delete on public.orders from anon, authenticated;
revoke insert, update, delete on public.order_items from anon, authenticated;
revoke insert, update, delete on public.order_status_history from anon, authenticated;
revoke update on public.orders from authenticated;
revoke update on public.profiles from authenticated;
grant select on public.categories, public.products to anon, authenticated;
grant select on public.profiles to authenticated;
grant select on public.orders, public.order_items, public.order_status_history to authenticated;
grant insert, update, delete on public.categories, public.products, public.site_settings to authenticated;

create or replace function public.create_public_order(
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_fulfillment public.fulfillment_type,
  p_delivery_address text,
  p_order_notes text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_order public.orders%rowtype;
  item jsonb;
  current_product public.products%rowtype;
  item_quantity integer;
  computed_subtotal numeric(12,2) := 0;
begin
  if nullif(trim(p_customer_name), '') is null or length(trim(p_customer_name)) > 100 then
    raise exception 'A valid customer name is required';
  end if;
  if p_customer_phone !~ '^[+()0-9 .-]{7,30}$' then
    raise exception 'A valid phone number is required';
  end if;
  if p_customer_email is not null and length(p_customer_email) > 254 then
    raise exception 'Email address is too long';
  end if;
  if p_fulfillment = 'delivery' and nullif(trim(p_delivery_address), '') is null then
    raise exception 'A delivery address is required';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) < 1 or jsonb_array_length(p_items) > 50 then
    raise exception 'A valid order must contain between 1 and 50 product lines';
  end if;

  for item in select value from jsonb_array_elements(p_items)
  loop
    if item->>'product_id' is null or item->>'quantity' !~ '^[0-9]+$' then
      raise exception 'Order item is invalid';
    end if;
    item_quantity := (item->>'quantity')::integer;
    if item_quantity < 1 or item_quantity > 99 then
      raise exception 'Product quantity must be between 1 and 99';
    end if;
    select * into current_product
      from public.products
      where id = (item->>'product_id')::uuid and is_available = true
      for share;
    if not found then
      raise exception 'A selected product is unavailable';
    end if;
    computed_subtotal := computed_subtotal + current_product.price * item_quantity;
  end loop;

  if (select count(distinct value->>'product_id') from jsonb_array_elements(p_items)) <> jsonb_array_length(p_items) then
    raise exception 'Duplicate product lines are not allowed';
  end if;

  insert into public.orders (
    public_reference, customer_name, customer_phone, customer_email,
    fulfillment, delivery_address, order_notes, subtotal, delivery_fee, total
  ) values (
    'SET-' || upper(substr(gen_random_uuid()::text, 1, 12)),
    trim(p_customer_name), trim(p_customer_phone), nullif(trim(p_customer_email), ''),
    p_fulfillment, nullif(trim(p_delivery_address), ''), nullif(trim(p_order_notes), ''),
    computed_subtotal, 0, computed_subtotal
  ) returning * into new_order;

  for item in select value from jsonb_array_elements(p_items)
  loop
    item_quantity := (item->>'quantity')::integer;
    select * into current_product from public.products where id = (item->>'product_id')::uuid;
    insert into public.order_items (order_id, product_id, product_name_snapshot, unit_price_snapshot, quantity)
    values (new_order.id, current_product.id, current_product.name, current_product.price, item_quantity);
  end loop;

  insert into public.order_status_history (order_id, previous_status, new_status)
  values (new_order.id, null, 'pending');

  return jsonb_build_object(
    'reference', new_order.public_reference,
    'subtotal', new_order.subtotal,
    'total', new_order.total
  );
end;
$$;
revoke all on function public.create_public_order(text, text, text, public.fulfillment_type, text, text, jsonb) from public;
grant execute on function public.create_public_order(text, text, text, public.fulfillment_type, text, text, jsonb) to anon, authenticated;

create or replace function public.set_order_status(p_order_id uuid, p_new_status public.order_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_order public.orders%rowtype;
  can_transition boolean := false;
begin
  if not (select public.is_admin()) then
    raise exception 'Administrator access required';
  end if;
  select * into current_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;

  can_transition := case current_order.order_status
    when 'pending' then p_new_status in ('confirmed', 'cancelled')
    when 'confirmed' then p_new_status in ('preparing', 'cancelled')
    when 'preparing' then p_new_status in ('ready_for_pickup', 'out_for_delivery', 'cancelled')
    when 'ready_for_pickup' then p_new_status in ('completed', 'cancelled')
    when 'out_for_delivery' then p_new_status in ('completed', 'cancelled')
    else false
  end;
  if p_new_status = current_order.order_status then return; end if;
  if not can_transition then raise exception 'Invalid order status transition'; end if;

  update public.orders set order_status = p_new_status where id = p_order_id;
  insert into public.order_status_history (order_id, previous_status, new_status, changed_by)
  values (p_order_id, current_order.order_status, p_new_status, (select auth.uid()));
end;
$$;
revoke all on function public.set_order_status(uuid, public.order_status) from public;
grant execute on function public.set_order_status(uuid, public.order_status) to authenticated;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "Anyone can view product images" on storage.objects
  for select to anon, authenticated using (bucket_id = 'product-images');
create policy "Admins upload product images" on storage.objects
  for insert to authenticated with check (bucket_id = 'product-images' and (select public.is_admin()));
create policy "Admins update product images" on storage.objects
  for update to authenticated using (bucket_id = 'product-images' and (select public.is_admin())) with check (bucket_id = 'product-images' and (select public.is_admin()));
create policy "Admins delete product images" on storage.objects
  for delete to authenticated using (bucket_id = 'product-images' and (select public.is_admin()));

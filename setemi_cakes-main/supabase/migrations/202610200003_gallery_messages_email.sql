create table public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  storage_path text not null unique,
  public_url text not null,
  file_name text not null,
  content_type text not null check (content_type in ('image/jpeg', 'image/png', 'image/webp')),
  file_size integer not null check (file_size between 1 and 5242880),
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index gallery_images_created_at_idx on public.gallery_images(created_at desc);
alter table public.gallery_images enable row level security;
grant execute on function public.is_admin() to anon;
create policy "Admins manage gallery images" on public.gallery_images
  for all to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
grant select, insert, update, delete on public.gallery_images to authenticated;
revoke all on public.gallery_images from anon;

create table public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  email text not null check (length(trim(email)) between 3 and 254 and email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  message text not null check (length(trim(message)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index contact_messages_created_at_idx on public.contact_messages(created_at desc);
alter table public.contact_messages enable row level security;
create policy "Public can send contact messages" on public.contact_messages
  for insert to anon, authenticated
  with check (
    length(trim(name)) between 1 and 100
    and length(trim(email)) between 3 and 254
    and email ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
    and length(trim(message)) between 1 and 2000
  );
create policy "Admins can read contact messages" on public.contact_messages
  for select to authenticated using ((select public.is_admin()));
create policy "Admins can delete contact messages" on public.contact_messages
  for delete to authenticated using ((select public.is_admin()));
grant insert on public.contact_messages to anon, authenticated;
grant select, delete on public.contact_messages to authenticated;
revoke update on public.contact_messages from anon, authenticated;

create table public.order_email_notifications (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  event_key text not null unique,
  delivery_status text not null check (delivery_status in ('sending', 'sent', 'failed')),
  error_message text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
alter table public.order_email_notifications enable row level security;
revoke all on public.order_email_notifications from anon, authenticated;
grant select, insert, update on public.order_email_notifications to service_role;

create or replace function public.require_customer_order_email()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if nullif(trim(new.customer_email), '') is null
    or length(trim(new.customer_email)) > 254
    or trim(new.customer_email) !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'A valid customer email address is required';
  end if;
  new.customer_email := trim(new.customer_email);
  return new;
end;
$$;
create trigger orders_require_customer_email
  before insert on public.orders
  for each row execute function public.require_customer_order_email();
revoke all on function public.require_customer_order_email() from public, anon, authenticated;

create or replace function public.claim_order_email_notification(p_order_id uuid, p_event_key text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_status text;
  notification_created_at timestamptz;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'Service role required';
  end if;

  insert into public.order_email_notifications (order_id, event_key, delivery_status)
  values (p_order_id, p_event_key, 'sending')
  on conflict (event_key) do nothing;
  if found then return true; end if;

  select delivery_status, created_at into current_status, notification_created_at
  from public.order_email_notifications
  where event_key = p_event_key
  for update;
  if current_status = 'failed' or (
    current_status = 'sending' and notification_created_at < now() - interval '10 minutes'
  ) then
    update public.order_email_notifications
      set delivery_status = 'sending', error_message = null, sent_at = null, created_at = now()
      where event_key = p_event_key;
    return true;
  end if;
  return false;
end;
$$;
revoke all on function public.claim_order_email_notification(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_order_email_notification(uuid, text) to service_role;

create or replace function public.set_order_payment_status(p_order_id uuid, p_new_status public.payment_status)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_order public.orders%rowtype;
  can_transition boolean := false;
begin
  if not (select public.is_admin()) then raise exception 'Administrator access required'; end if;
  select * into current_order from public.orders where id = p_order_id for update;
  if not found then raise exception 'Order not found'; end if;
  if p_new_status = current_order.payment_status then return; end if;

  can_transition := case current_order.payment_status
    when 'unpaid' then p_new_status = 'paid'
    when 'paid' then p_new_status = 'refunded'
    else false
  end;
  if not can_transition then raise exception 'Invalid payment status transition'; end if;
  update public.orders set payment_status = p_new_status where id = p_order_id;
end;
$$;
revoke all on function public.set_order_payment_status(uuid, public.payment_status) from public, anon;
grant execute on function public.set_order_payment_status(uuid, public.payment_status) to authenticated;

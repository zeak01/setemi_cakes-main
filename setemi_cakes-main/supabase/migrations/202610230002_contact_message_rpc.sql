create or replace function public.create_public_contact_message(
  p_name text,
  p_email text,
  p_message text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  new_message_id uuid;
begin
  if nullif(trim(p_name), '') is null or length(trim(p_name)) > 100 then
    raise exception 'A valid name is required';
  end if;
  if p_email is null
    or length(trim(p_email)) < 3
    or length(trim(p_email)) > 254
    or trim(p_email) !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    raise exception 'A valid email address is required';
  end if;
  if nullif(trim(p_message), '') is null or length(trim(p_message)) > 2000 then
    raise exception 'A valid message is required';
  end if;

  insert into public.contact_messages (name, email, message)
  values (trim(p_name), trim(p_email), trim(p_message))
  returning id into new_message_id;

  return new_message_id;
end;
$$;

revoke all on function public.create_public_contact_message(text, text, text) from public;
grant execute on function public.create_public_contact_message(text, text, text) to anon, authenticated;

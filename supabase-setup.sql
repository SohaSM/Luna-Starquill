-- Run once in the Supabase SQL Editor, AFTER creating your admin user under Authentication > Users.
-- Change the email near the bottom to your admin user's email before you press Run. Don't save your email in this file on GitHub.
begin;

create table if not exists public.messages (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null default '' check (char_length(name) <= 40),
  body text not null check (char_length(btrim(body)) between 1 and 1500),
  is_read boolean not null default false
);
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.messages enable row level security;
alter table public.admins enable row level security;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;
revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Visitors can only add a name and a message. Only admins can read, mark or delete.
revoke all on public.messages, public.admins from anon, authenticated;
grant insert (name, body) on public.messages to anon;
grant select, delete on public.messages to authenticated;
grant update (is_read) on public.messages to authenticated;

drop policy if exists "visitors can send" on public.messages;
drop policy if exists "admins can read" on public.messages;
drop policy if exists "admins can mark" on public.messages;
drop policy if exists "admins can delete" on public.messages;
create policy "visitors can send" on public.messages for insert to anon with check (true);
create policy "admins can read" on public.messages for select to authenticated using ((select public.is_admin()));
create policy "admins can mark" on public.messages for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy "admins can delete" on public.messages for delete to authenticated using ((select public.is_admin()));

do $$
declare
  admin_email text := 'you@example.com';  -- <-- change this
  uid uuid;
begin
  select id into uid from auth.users where lower(email) = lower(admin_email);
  if uid is null then
    raise exception 'No user has the email %. Create it under Authentication > Users first.', admin_email;
  end if;
  insert into public.admins (user_id) values (uid) on conflict do nothing;
end $$;

commit;

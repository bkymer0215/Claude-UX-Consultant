-- ============================================================
-- MIGRATIONS.sql — Join Code Onboarding
-- ============================================================
-- This migration adds the household_invites table, RLS policies,
-- and the join_household_with_code RPC function for the 6-digit
-- join code onboarding flow.
--
-- Prerequisites:
--   - "households" table with column: id uuid primary key
--   - "household_members" table with columns:
--       household_id uuid, user_id uuid, role text
--   - Supabase auth enabled (auth.users, auth.uid())
-- ============================================================

-- ---------- 1. household_invites table ----------

create table if not exists public.household_invites (
  id          uuid        primary key default gen_random_uuid(),
  household_id uuid       not null references public.households(id) on delete cascade,
  code        text        not null unique,
  role        text        not null default 'sitter'
                          check (role in ('sitter')),
  created_by  uuid        not null references auth.users(id),
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default (now() + interval '30 days'),
  used_by     uuid        references auth.users(id),
  used_at     timestamptz
);

-- Index for fast code lookups
create index if not exists idx_household_invites_code
  on public.household_invites (code);

-- Index for household-scoped queries
create index if not exists idx_household_invites_household
  on public.household_invites (household_id);

-- ---------- 2. Enable RLS ----------

alter table public.household_invites enable row level security;

-- ---------- 3. RLS Policies ----------

-- 3a. Admin members of the household can SELECT their invites
create policy "Admins can view their household invites"
  on public.household_invites
  for select
  using (
    exists (
      select 1
      from public.household_members hm
      where hm.household_id = household_invites.household_id
        and hm.user_id = auth.uid()
        and hm.role = 'admin'
    )
  );

-- 3b. Admin members can INSERT invites for their household
create policy "Admins can create invites for their household"
  on public.household_invites
  for insert
  with check (
    created_by = auth.uid()
    and exists (
      select 1
      from public.household_members hm
      where hm.household_id = household_invites.household_id
        and hm.user_id = auth.uid()
        and hm.role = 'admin'
    )
  );

-- 3c. Admin members can UPDATE invites (e.g. invalidate / regenerate)
create policy "Admins can update their household invites"
  on public.household_invites
  for update
  using (
    exists (
      select 1
      from public.household_members hm
      where hm.household_id = household_invites.household_id
        and hm.user_id = auth.uid()
        and hm.role = 'admin'
    )
  );

-- 3d. Admin members can DELETE invites (for regeneration cleanup)
create policy "Admins can delete their household invites"
  on public.household_invites
  for delete
  using (
    exists (
      select 1
      from public.household_members hm
      where hm.household_id = household_invites.household_id
        and hm.user_id = auth.uid()
        and hm.role = 'admin'
    )
  );

-- NOTE: Sitters have NO direct access to household_invites.
-- They redeem codes exclusively through the RPC function below.

-- ---------- 4. RPC: join_household_with_code ----------
-- SECURITY DEFINER runs with the function owner's privileges,
-- bypassing RLS so the sitter can read/write the invite row
-- without having direct table access.

create or replace function public.join_household_with_code(code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invite   record;
  v_existing record;
begin
  -- 1. Look up the invite by code
  select *
    into v_invite
    from public.household_invites hi
   where hi.code = join_household_with_code.code
   limit 1;

  if not found then
    raise exception 'Invalid join code.' using errcode = 'P0001';
  end if;

  -- 2. Check if already used
  if v_invite.used_by is not null then
    raise exception 'This join code has already been used.' using errcode = 'P0002';
  end if;

  -- 3. Check if expired
  if v_invite.expires_at < now() then
    raise exception 'This join code has expired.' using errcode = 'P0003';
  end if;

  -- 4. Prevent duplicate membership
  select *
    into v_existing
    from public.household_members hm
   where hm.household_id = v_invite.household_id
     and hm.user_id = auth.uid()
   limit 1;

  if found then
    raise exception 'You are already a member of this household.' using errcode = 'P0004';
  end if;

  -- 5. Insert household_members row for the sitter
  insert into public.household_members (household_id, user_id, role)
  values (v_invite.household_id, auth.uid(), v_invite.role);

  -- 6. Mark the invite as used
  update public.household_invites
     set used_by = auth.uid(),
         used_at = now()
   where id = v_invite.id;

  -- 7. Return the household_id so the client can navigate
  return v_invite.household_id;
end;
$$;

-- Grant execute to any authenticated user (sitters need this)
grant execute on function public.join_household_with_code(text) to authenticated;

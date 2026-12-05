-- DARKLINK v2 — communities, members, join requests
-- Created before posts: posts.community_id references communities.
-- NOTE: SQL-language helper functions are validated at creation time,
-- so they are defined AFTER the tables they reference.

-- ============================================================ communities
create table public.communities (
    id          uuid primary key default gen_random_uuid(),
    slug        text not null unique,
    name        text not null check (char_length(name) between 1 and 80),
    description text,
    cover_url   text,
    avatar_url  text,
    is_private  boolean not null default false,
    owner_id    uuid not null references public.profiles (id) on delete cascade,
    rules       text,
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now(),
    constraint slug_format check (slug ~ '^[a-z0-9-]{3,48}$')
);
create index communities_owner_idx on public.communities (owner_id);

-- Ownership never changes hands through the client API.
create or replace function public.freeze_community_owner()
returns trigger language plpgsql as $$
begin
    if auth.role() <> 'service_role'
       and new.owner_id is distinct from old.owner_id then
        raise exception 'cannot change community owner';
    end if;
    return new;
end;
$$;

drop trigger if exists communities_freeze_owner on public.communities;
create trigger communities_freeze_owner
    before update on public.communities
    for each row execute function public.freeze_community_owner();
drop trigger if exists communities_touch on public.communities;
create trigger communities_touch before update on public.communities
    for each row execute function public.touch_updated_at();

-- ============================================================ community_members
create table public.community_members (
    community_id uuid not null references public.communities (id) on delete cascade,
    user_id      uuid not null references public.profiles (id) on delete cascade,
    role         text not null default 'member'
                 check (role in ('owner', 'admin', 'member')),
    status       text not null default 'active'
                 check (status in ('active', 'banned')),
    created_at   timestamptz not null default now(),
    updated_at   timestamptz not null default now(),
    primary key (community_id, user_id)
);
create index community_members_community_idx on public.community_members (community_id);
create index community_members_user_idx on public.community_members (user_id);

-- The community owner becomes an owner-member automatically.
create or replace function public.add_community_owner_member()
returns trigger language plpgsql security definer set search_path = public as $$
begin
    insert into public.community_members (community_id, user_id, role, status)
    values (new.id, new.owner_id, 'owner', 'active')
    on conflict (community_id, user_id) do nothing;
    return new;
end;
$$;

drop trigger if exists communities_add_owner_member on public.communities;
create trigger communities_add_owner_member
    after insert on public.communities
    for each row execute function public.add_community_owner_member();

drop trigger if exists community_members_touch on public.community_members;
create trigger community_members_touch before update on public.community_members
    for each row execute function public.touch_updated_at();

-- ============================================================ community_join_requests
-- Created here (before the member policies below) because the
-- community_members_insert policy references this table.
create table public.community_join_requests (
    id           uuid primary key default gen_random_uuid(),
    community_id uuid not null references public.communities (id) on delete cascade,
    user_id      uuid not null references public.profiles (id) on delete cascade,
    status       text not null default 'pending'
                 check (status in ('pending', 'accepted', 'rejected')),
    created_at   timestamptz not null default now(),
    updated_at   timestamptz not null default now(),
    unique (community_id, user_id)
);
create index community_join_requests_community_idx on public.community_join_requests (community_id);
create index community_join_requests_user_idx on public.community_join_requests (user_id);

drop trigger if exists community_join_requests_touch on public.community_join_requests;
create trigger community_join_requests_touch before update on public.community_join_requests
    for each row execute function public.touch_updated_at();

-- ============================================================ helpers
-- Admin (owner/admin role) check for a community.
create or replace function public.is_community_admin(p_community_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
    select exists (
        select 1 from public.community_members cm
        where cm.community_id = p_community_id
          and cm.user_id = auth.uid()
          and cm.role in ('owner', 'admin')
    );
$$;

create or replace function public.is_community_member(p_community_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
    select exists (
        select 1 from public.community_members cm
        where cm.community_id = p_community_id
          and cm.user_id = auth.uid()
          and cm.status = 'active'
    );
$$;

-- ============================================================ RLS: communities
alter table public.communities enable row level security;
-- Public communities: visible to everyone signed in.
-- Private communities: visible only to members (and the owner).
create policy communities_select on public.communities
    for select using (
        auth.uid() is not null
        and (not is_private or public.is_community_member(id) or auth.uid() = owner_id));
create policy communities_insert on public.communities
    for insert with check (auth.uid() = owner_id);
create policy communities_update on public.communities
    for update using (auth.uid() = owner_id or public.is_community_admin(id))
    with check (auth.uid() = owner_id or public.is_community_admin(id));
create policy communities_delete on public.communities
    for delete using (auth.uid() = owner_id or public.is_admin());

-- ============================================================ RLS: community_members
alter table public.community_members enable row level security;
-- Member list: visible to members; for public communities, to anyone signed in.
create policy community_members_select on public.community_members
    for select using (
        auth.uid() is not null
        and (
          public.is_community_member(community_id)
          or exists (select 1 from public.communities c
                     where c.id = community_id and not c.is_private)
        ));
-- Join: yourself, as a plain member. Private communities need an
-- accepted join request first.
create policy community_members_insert on public.community_members
    for insert with check (
        auth.uid() = user_id
        and role = 'member'
        and status = 'active'
        and (
          exists (select 1 from public.communities c
                  where c.id = community_id and not c.is_private)
          or exists (select 1 from public.community_join_requests r
                     where r.community_id = community_members.community_id
                       and r.user_id = auth.uid()
                       and r.status = 'accepted')
        ));
-- Role/status changes: community owner/admins only.
create policy community_members_update on public.community_members
    for update using (public.is_community_admin(community_id))
    with check (public.is_community_admin(community_id));
-- Leave yourself, or be removed by an admin.
create policy community_members_delete on public.community_members
    for delete using (
        auth.uid() = user_id or public.is_community_admin(community_id));

-- ============================================================ RLS: community_join_requests
alter table public.community_join_requests enable row level security;
create policy community_join_requests_select on public.community_join_requests
    for select using (
        auth.uid() = user_id or public.is_community_admin(community_id));
-- Requests only make sense for private communities (public ones: join directly).
create policy community_join_requests_insert on public.community_join_requests
    for insert with check (
        auth.uid() = user_id
        and exists (select 1 from public.communities c
                    where c.id = community_id and c.is_private));
-- Community admins approve/reject.
create policy community_join_requests_update on public.community_join_requests
    for update using (public.is_community_admin(community_id))
    with check (public.is_community_admin(community_id)
                and status in ('accepted', 'rejected'));
create policy community_join_requests_delete on public.community_join_requests
    for delete using (
        auth.uid() = user_id or public.is_community_admin(community_id));

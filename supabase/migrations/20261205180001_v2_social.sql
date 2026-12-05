-- DARKLINK v2 — social graph: follows, follow_requests, blocked_users, muted_users

-- ============================================================ follows
create table public.follows (
    follower_id  uuid not null references public.profiles (id) on delete cascade,
    following_id uuid not null references public.profiles (id) on delete cascade,
    created_at   timestamptz not null default now(),
    primary key (follower_id, following_id),
    check (follower_id <> following_id)
);
create index follows_following_idx on public.follows (following_id);
create index follows_follower_idx on public.follows (follower_id);

alter table public.follows enable row level security;
-- Follow graph is public (like Instagram): any signed-in user can read it.
create policy follows_select on public.follows
    for select using (auth.uid() is not null);
create policy follows_insert on public.follows
    for insert with check (auth.uid() = follower_id);
create policy follows_delete on public.follows
    for delete using (auth.uid() = follower_id);

-- ============================================================ follow_requests
create table public.follow_requests (
    id           uuid primary key default gen_random_uuid(),
    requester_id uuid not null references public.profiles (id) on delete cascade,
    target_id    uuid not null references public.profiles (id) on delete cascade,
    status       text not null default 'pending'
                 check (status in ('pending', 'accepted', 'rejected')),
    created_at   timestamptz not null default now(),
    updated_at   timestamptz not null default now(),
    unique (requester_id, target_id),
    check (requester_id <> target_id)
);
create index follow_requests_target_idx on public.follow_requests (target_id);
create index follow_requests_requester_idx on public.follow_requests (requester_id);

-- The two parties of a request can never be swapped after creation.
create or replace function public.freeze_follow_request_parties()
returns trigger language plpgsql as $$
begin
    if new.requester_id is distinct from old.requester_id
       or new.target_id is distinct from old.target_id then
        raise exception 'cannot change follow request parties';
    end if;
    return new;
end;
$$;

drop trigger if exists follow_requests_freeze_parties on public.follow_requests;
create trigger follow_requests_freeze_parties
    before update on public.follow_requests
    for each row execute function public.freeze_follow_request_parties();
drop trigger if exists follow_requests_touch on public.follow_requests;
create trigger follow_requests_touch before update on public.follow_requests
    for each row execute function public.touch_updated_at();

alter table public.follow_requests enable row level security;
create policy follow_requests_select on public.follow_requests
    for select using (auth.uid() = requester_id or auth.uid() = target_id);
create policy follow_requests_insert on public.follow_requests
    for insert with check (auth.uid() = requester_id);
-- Only the target (private account owner) accepts/rejects.
create policy follow_requests_target_update on public.follow_requests
    for update using (auth.uid() = target_id)
    with check (auth.uid() = target_id
                and status in ('accepted', 'rejected'));
create policy follow_requests_delete on public.follow_requests
    for delete using (auth.uid() = requester_id or auth.uid() = target_id);

-- ============================================================ blocked_users
create table public.blocked_users (
    blocker_id uuid not null references public.profiles (id) on delete cascade,
    blocked_id uuid not null references public.profiles (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (blocker_id, blocked_id),
    check (blocker_id <> blocked_id)
);
create index blocked_users_blocked_idx on public.blocked_users (blocked_id);

alter table public.blocked_users enable row level security;
create policy blocked_users_own on public.blocked_users
    for all using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);

-- ============================================================ muted_users
create table public.muted_users (
    muter_id   uuid not null references public.profiles (id) on delete cascade,
    muted_id   uuid not null references public.profiles (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (muter_id, muted_id),
    check (muter_id <> muted_id)
);
create index muted_users_muted_idx on public.muted_users (muted_id);

alter table public.muted_users enable row level security;
create policy muted_users_own on public.muted_users
    for all using (auth.uid() = muter_id) with check (auth.uid() = muter_id);

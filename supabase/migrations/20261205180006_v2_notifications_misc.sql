-- DARKLINK v2 — notifications, reports, device tokens + grants
-- No admin user exists yet: reports are readable by admins only via
-- public.is_admin(); normal users can still insert reports and read
-- their own, so the policy never blocks ordinary use.

-- ============================================================ notifications
create table public.notifications (
    id           uuid primary key default gen_random_uuid(),
    user_id      uuid not null references public.profiles (id) on delete cascade,
    actor_id     uuid references public.profiles (id) on delete cascade,
    type         text not null,
    post_id      uuid references public.posts (id) on delete cascade,
    comment_id   uuid references public.comments (id) on delete cascade,
    community_id uuid references public.communities (id) on delete cascade,
    is_read      boolean not null default false,
    created_at   timestamptz not null default now()
);
create index notifications_user_read_created_idx
    on public.notifications (user_id, is_read, created_at desc);

alter table public.notifications enable row level security;
-- Owner reads/updates/deletes their own. Anyone signed in may create one
-- as the actor (Edge Functions use service role and bypass RLS).
create policy notifications_select on public.notifications
    for select using (auth.uid() = user_id);
create policy notifications_insert on public.notifications
    for insert with check (auth.uid() = actor_id);
create policy notifications_update on public.notifications
    for update using (auth.uid() = user_id)
    with check (auth.uid() = user_id);
create policy notifications_delete on public.notifications
    for delete using (auth.uid() = user_id);

-- ============================================================ reports
create table public.reports (
    id          uuid primary key default gen_random_uuid(),
    reporter_id uuid not null references public.profiles (id) on delete cascade,
    target_type text not null
                check (target_type in ('post', 'comment', 'story', 'user', 'community', 'message')),
    target_id   uuid not null,
    reason      text not null check (char_length(reason) between 1 and 1000),
    status      text not null default 'open'
                check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
    created_at  timestamptz not null default now(),
    updated_at  timestamptz not null default now()
);
create index reports_target_idx on public.reports (target_type, target_id);
create index reports_reporter_idx on public.reports (reporter_id);
create index reports_status_idx on public.reports (status);

-- 5 reports on a post auto-hide it.
create or replace function public.auto_hide_reported_post()
returns trigger language plpgsql security definer set search_path = public as $$
declare
    v_count integer;
begin
    if new.target_type = 'post' then
        select count(*) into v_count
        from public.reports
        where target_type = 'post' and target_id = new.target_id;
        if v_count >= 5 then
            update public.posts set is_hidden = true where id = new.target_id;
        end if;
    end if;
    return new;
end;
$$;

drop trigger if exists reports_auto_hide_post on public.reports;
create trigger reports_auto_hide_post
    after insert on public.reports
    for each row execute function public.auto_hide_reported_post();
drop trigger if exists reports_touch on public.reports;
create trigger reports_touch before update on public.reports
    for each row execute function public.touch_updated_at();

alter table public.reports enable row level security;
create policy reports_insert on public.reports
    for insert with check (auth.uid() = reporter_id);
-- Reporter sees their own reports; admins see all.
create policy reports_select on public.reports
    for select using (auth.uid() = reporter_id or public.is_admin());
-- Only admins change status or delete reports.
create policy reports_update on public.reports
    for update using (public.is_admin())
    with check (public.is_admin());
create policy reports_delete on public.reports
    for delete using (public.is_admin());

-- ============================================================ device_tokens
create table public.device_tokens (
    id         uuid primary key default gen_random_uuid(),
    user_id    uuid not null references public.profiles (id) on delete cascade,
    token      text not null,
    platform   text not null check (platform in ('android', 'ios', 'web')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (user_id, token)
);
create index device_tokens_user_idx on public.device_tokens (user_id);

drop trigger if exists device_tokens_touch on public.device_tokens;
create trigger device_tokens_touch before update on public.device_tokens
    for each row execute function public.touch_updated_at();

alter table public.device_tokens enable row level security;
create policy device_tokens_own on public.device_tokens
    for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================ support_tickets
-- 28th table (not in the plan's §4 list): read by the support-email
-- Edge Function. The 5/day cap is enforced in the app layer, not here.
create table public.support_tickets (
    id         uuid primary key default gen_random_uuid(),
    user_id    uuid not null references public.profiles (id) on delete cascade,
    category   text not null,
    body       text not null,
    status     text not null default 'open',
    created_at timestamptz not null default now()
);
create index support_tickets_user_created_idx on public.support_tickets (user_id, created_at);

alter table public.support_tickets enable row level security;
create policy support_tickets_insert on public.support_tickets
    for insert with check (auth.uid() = user_id);
create policy support_tickets_select on public.support_tickets
    for select using (auth.uid() = user_id or public.is_admin());

-- ============================================================ grants
-- Explicit grants for the app roles (RLS policies above do the restricting).
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on all functions in schema public to authenticated;

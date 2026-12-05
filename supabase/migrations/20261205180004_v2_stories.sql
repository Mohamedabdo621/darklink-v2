-- DARKLINK v2 — stories (24h expiry) + story views
-- NOTE: SQL-language helper functions are validated at creation time,
-- so can_view_story is defined AFTER the stories table below.

-- ============================================================ stories
create table public.stories (
    id           uuid primary key default gen_random_uuid(),
    author_id    uuid not null references public.profiles (id) on delete cascade,
    media_path   text not null,
    kind         text not null check (kind in ('image', 'video')),
    text_overlay text,
    audience     text not null default 'public'
                 check (audience in ('public', 'followers')),
    expires_at   timestamptz not null default (now() + interval '24 hours'),
    created_at   timestamptz not null default now(),
    updated_at   timestamptz not null default now()
);
create index stories_author_expires_idx on public.stories (author_id, expires_at);
create index stories_expires_idx on public.stories (expires_at);

drop trigger if exists stories_touch on public.stories;
create trigger stories_touch before update on public.stories
    for each row execute function public.touch_updated_at();

create or replace function public.can_view_story(p_story_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
    select exists (
        select 1 from public.stories s
        where s.id = p_story_id
          and (
            s.author_id = auth.uid()
            or (
              s.expires_at > now()
              and (
                -- Public-audience story from a public account.
                (s.audience = 'public'
                 and exists (select 1 from public.profiles pr
                             where pr.id = s.author_id and not pr.is_private))
                -- Any story is visible to an accepted follower.
                or exists (select 1 from public.follows f
                           where f.follower_id = auth.uid()
                             and f.following_id = s.author_id)
              )
            )
          )
    );
$$;

alter table public.stories enable row level security;
create policy stories_select on public.stories
    for select using (public.can_view_story(id));
create policy stories_insert on public.stories
    for insert with check (auth.uid() = author_id);
create policy stories_update on public.stories
    for update using (auth.uid() = author_id)
    with check (auth.uid() = author_id);
create policy stories_delete on public.stories
    for delete using (auth.uid() = author_id or public.is_admin());

-- ============================================================ story_views
create table public.story_views (
    story_id   uuid not null references public.stories (id) on delete cascade,
    viewer_id  uuid not null references public.profiles (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (story_id, viewer_id)
);
create index story_views_story_idx on public.story_views (story_id);

alter table public.story_views enable row level security;
-- The story author sees who viewed; a viewer sees their own view.
create policy story_views_select on public.story_views
    for select using (
        auth.uid() = viewer_id
        or exists (select 1 from public.stories s
                   where s.id = story_id and s.author_id = auth.uid()));
create policy story_views_insert on public.story_views
    for insert with check (
        auth.uid() = viewer_id and public.can_view_story(story_id));
create policy story_views_delete on public.story_views
    for delete using (auth.uid() = viewer_id);

-- DARKLINK v2 — posts, media, likes, comments, hashtags, saved posts
-- Post body: 1..5000 chars. Comment body: 1..500 chars.
-- NOTE: SQL-language helper functions are validated at creation time,
-- so can_view_post is defined AFTER the posts table below.

-- ============================================================ posts
create table public.posts (
    id               uuid primary key default gen_random_uuid(),
    author_id        uuid not null references public.profiles (id) on delete cascade,
    body             text not null check (char_length(body) between 1 and 5000),
    community_id     uuid references public.communities (id) on delete cascade,
    audience         text not null default 'public'
                     check (audience in ('public', 'followers')),
    comments_enabled boolean not null default true,
    is_hidden        boolean not null default false,
    created_at       timestamptz not null default now(),
    updated_at       timestamptz not null default now()
);
create index posts_author_created_idx on public.posts (author_id, created_at desc);
create index posts_community_created_idx on public.posts (community_id, created_at desc);

drop trigger if exists posts_touch on public.posts;
create trigger posts_touch before update on public.posts
    for each row execute function public.touch_updated_at();

-- Visibility helper used by posts and everything hanging off them.
-- Security definer so RLS on the referenced tables cannot block the check.
create or replace function public.can_view_post(p_post_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
    select exists (
        select 1 from public.posts p
        where p.id = p_post_id
          and (
            p.author_id = auth.uid()
            or (
              not p.is_hidden
              and (
                -- Post in a public community: visible to everyone signed in.
                (p.community_id is not null
                 and exists (select 1 from public.communities c
                             where c.id = p.community_id and not c.is_private))
                -- Post in any community: visible to its members.
                or (p.community_id is not null
                    and exists (select 1 from public.community_members cm
                                where cm.community_id = p.community_id
                                  and cm.user_id = auth.uid()))
                -- Standalone post: public author, or an accepted follower.
                or (p.community_id is null
                    and (
                      exists (select 1 from public.profiles pr
                              where pr.id = p.author_id and not pr.is_private)
                      or exists (select 1 from public.follows f
                                 where f.follower_id = auth.uid()
                                   and f.following_id = p.author_id)
                    ))
              )
            )
          )
    );
$$;

alter table public.posts enable row level security;
create policy posts_select on public.posts
    for select using (public.can_view_post(id));
create policy posts_insert on public.posts
    for insert with check (auth.uid() = author_id);
create policy posts_update on public.posts
    for update using (auth.uid() = author_id or public.is_admin())
    with check (auth.uid() = author_id or public.is_admin());
create policy posts_delete on public.posts
    for delete using (auth.uid() = author_id or public.is_admin());

-- ============================================================ post_media
create table public.post_media (
    id             uuid primary key default gen_random_uuid(),
    post_id        uuid not null references public.posts (id) on delete cascade,
    path           text not null,
    kind           text not null check (kind in ('image', 'video')),
    position       integer not null default 0,
    thumbnail_path text,
    created_at     timestamptz not null default now()
);
create index post_media_post_idx on public.post_media (post_id, position);

alter table public.post_media enable row level security;
create policy post_media_select on public.post_media
    for select using (public.can_view_post(post_id));
create policy post_media_insert on public.post_media
    for insert with check (
        exists (select 1 from public.posts p
                where p.id = post_id and p.author_id = auth.uid()));
create policy post_media_delete on public.post_media
    for delete using (
        exists (select 1 from public.posts p
                where p.id = post_id and p.author_id = auth.uid()));

-- ============================================================ post_likes
create table public.post_likes (
    post_id    uuid not null references public.posts (id) on delete cascade,
    user_id    uuid not null references public.profiles (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (post_id, user_id)
);
create index post_likes_post_idx on public.post_likes (post_id);
create index post_likes_user_idx on public.post_likes (user_id);

alter table public.post_likes enable row level security;
create policy post_likes_select on public.post_likes
    for select using (public.can_view_post(post_id) or auth.uid() = user_id);
create policy post_likes_insert on public.post_likes
    for insert with check (auth.uid() = user_id and public.can_view_post(post_id));
create policy post_likes_delete on public.post_likes
    for delete using (auth.uid() = user_id);

-- ============================================================ comments
create table public.comments (
    id                uuid primary key default gen_random_uuid(),
    post_id           uuid not null references public.posts (id) on delete cascade,
    author_id         uuid not null references public.profiles (id) on delete cascade,
    body              text not null check (char_length(body) between 1 and 500),
    parent_comment_id uuid references public.comments (id) on delete cascade,
    is_pinned         boolean not null default false,
    edited_at         timestamptz,
    created_at        timestamptz not null default now(),
    updated_at        timestamptz not null default now()
);
create index comments_post_created_idx on public.comments (post_id, created_at);
create index comments_parent_idx on public.comments (parent_comment_id);

drop trigger if exists comments_touch on public.comments;
create trigger comments_touch before update on public.comments
    for each row execute function public.touch_updated_at();

alter table public.comments enable row level security;
create policy comments_select on public.comments
    for select using (public.can_view_post(post_id));
create policy comments_insert on public.comments
    for insert with check (
        auth.uid() = author_id
        and public.can_view_post(post_id)
        and exists (select 1 from public.posts p
                    where p.id = post_id and p.comments_enabled));
create policy comments_update on public.comments
    for update using (auth.uid() = author_id)
    with check (auth.uid() = author_id);
-- Author, post author, or admin can delete a comment.
create policy comments_delete on public.comments
    for delete using (
        auth.uid() = author_id
        or public.is_admin()
        or exists (select 1 from public.posts p
                   where p.id = comments.post_id and p.author_id = auth.uid()));

-- ============================================================ comment_likes
create table public.comment_likes (
    comment_id uuid not null references public.comments (id) on delete cascade,
    user_id    uuid not null references public.profiles (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (comment_id, user_id)
);
create index comment_likes_comment_idx on public.comment_likes (comment_id);
create index comment_likes_user_idx on public.comment_likes (user_id);

alter table public.comment_likes enable row level security;
create policy comment_likes_select on public.comment_likes
    for select using (
        auth.uid() = user_id
        or exists (select 1 from public.comments c
                   where c.id = comment_id and public.can_view_post(c.post_id)));
create policy comment_likes_insert on public.comment_likes
    for insert with check (
        auth.uid() = user_id
        and exists (select 1 from public.comments c
                    where c.id = comment_id and public.can_view_post(c.post_id)));
create policy comment_likes_delete on public.comment_likes
    for delete using (auth.uid() = user_id);

-- ============================================================ hashtags
create table public.hashtags (
    id         uuid primary key default gen_random_uuid(),
    tag        text not null unique,
    created_at timestamptz not null default now(),
    constraint tag_format check (tag ~ '^[A-Za-z0-9_\u0600-\u06FF]{1,64}$')
);
create index hashtags_tag_idx on public.hashtags (tag);

alter table public.hashtags enable row level security;
create policy hashtags_select on public.hashtags
    for select using (auth.uid() is not null);
create policy hashtags_insert on public.hashtags
    for insert with check (auth.uid() is not null);

-- ============================================================ post_hashtags
create table public.post_hashtags (
    post_id    uuid not null references public.posts (id) on delete cascade,
    hashtag_id uuid not null references public.hashtags (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (post_id, hashtag_id)
);
create index post_hashtags_hashtag_idx on public.post_hashtags (hashtag_id);

alter table public.post_hashtags enable row level security;
create policy post_hashtags_select on public.post_hashtags
    for select using (public.can_view_post(post_id));
create policy post_hashtags_insert on public.post_hashtags
    for insert with check (
        exists (select 1 from public.posts p
                where p.id = post_id and p.author_id = auth.uid()));
create policy post_hashtags_delete on public.post_hashtags
    for delete using (
        exists (select 1 from public.posts p
                where p.id = post_id and p.author_id = auth.uid()));

-- ============================================================ saved_collections
create table public.saved_collections (
    id         uuid primary key default gen_random_uuid(),
    user_id    uuid not null references public.profiles (id) on delete cascade,
    name       text not null check (char_length(name) between 1 and 64),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index saved_collections_user_idx on public.saved_collections (user_id);

drop trigger if exists saved_collections_touch on public.saved_collections;
create trigger saved_collections_touch before update on public.saved_collections
    for each row execute function public.touch_updated_at();

alter table public.saved_collections enable row level security;
create policy saved_collections_own on public.saved_collections
    for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================ saved_posts
create table public.saved_posts (
    user_id       uuid not null references public.profiles (id) on delete cascade,
    post_id       uuid not null references public.posts (id) on delete cascade,
    collection_id uuid references public.saved_collections (id) on delete set null,
    created_at    timestamptz not null default now(),
    primary key (user_id, post_id)
);
create index saved_posts_user_idx on public.saved_posts (user_id);
create index saved_posts_post_idx on public.saved_posts (post_id);

alter table public.saved_posts enable row level security;
create policy saved_posts_own on public.saved_posts
    for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

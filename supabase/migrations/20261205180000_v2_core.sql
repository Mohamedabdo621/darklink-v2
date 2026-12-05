-- DARKLINK v2 — core: profiles + user_settings + signup trigger
-- Single identity per user. No wallet/gems/gifts/economy, no anonymous identity.

-- Generic updated_at touch
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
    new.updated_at := now();
    return new;
end;
$$;

-- ============================================================ profiles
create table public.profiles (
    id               uuid primary key references auth.users (id) on delete cascade,
    username         text unique,
    display_name     text,
    avatar_url       text,
    bio              text,
    website          text,
    is_verified      boolean not null default false,
    is_private       boolean not null default false,
    is_admin         boolean not null default false,
    notif_disabled   text[] not null default '{}',
    theme_preference text not null default 'system'
                     check (theme_preference in ('system', 'dark', 'light')),
    language         text not null default 'ar' check (language in ('ar', 'en')),
    created_at       timestamptz not null default now(),
    updated_at       timestamptz not null default now(),
    constraint username_format check (
        username is null or username ~ '^[a-z0-9_.]{3,24}$')
);

-- Clients must never flip is_admin / is_verified on themselves.
-- Service role (Edge Functions / admin tooling) bypasses this.
create or replace function public.protect_profile_privileges()
returns trigger language plpgsql as $$
begin
    if auth.role() <> 'service_role' then
        if new.is_admin is distinct from old.is_admin
           or new.is_verified is distinct from old.is_verified then
            raise exception 'cannot change admin/verified flags';
        end if;
    end if;
    return new;
end;
$$;

drop trigger if exists profiles_protect_privileges on public.profiles;
create trigger profiles_protect_privileges
    before update on public.profiles
    for each row execute function public.protect_profile_privileges();

drop trigger if exists profiles_touch on public.profiles;
create trigger profiles_touch before update on public.profiles
    for each row execute function public.touch_updated_at();

-- Admin check (security definer so RLS on profiles cannot block it).
-- Defined after the profiles table: SQL-language functions are
-- validated at creation time and need the table to exist.
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
    select exists (
        select 1 from public.profiles
        where id = auth.uid() and is_admin = true
    );
$$;

alter table public.profiles enable row level security;
create policy profiles_select on public.profiles
    for select using (auth.uid() is not null);
create policy profiles_self_update on public.profiles
    for update using (auth.uid() = id) with check (auth.uid() = id);
create policy profiles_admin_all on public.profiles
    for all using (public.is_admin()) with check (public.is_admin());
-- No client insert/delete: rows are created by the signup trigger,
-- deleted via account deletion (Edge Function / service role).

-- ============================================================ user_settings
create table public.user_settings (
    user_id           uuid primary key references public.profiles (id) on delete cascade,
    language          text not null default 'ar' check (language in ('ar', 'en')),
    push_enabled      boolean not null default true,
    push_likes        boolean not null default true,
    push_comments     boolean not null default true,
    push_follows      boolean not null default true,
    push_messages     boolean not null default true,
    story_privacy     text not null default 'everyone'
                      check (story_privacy in ('everyone', 'followers')),
    message_privacy   text not null default 'everyone'
                      check (message_privacy in ('everyone', 'followers', 'none')),
    comment_controls  text not null default 'everyone'
                      check (comment_controls in ('everyone', 'followers', 'none')),
    created_at        timestamptz not null default now(),
    updated_at        timestamptz not null default now()
);

drop trigger if exists user_settings_touch on public.user_settings;
create trigger user_settings_touch before update on public.user_settings
    for each row execute function public.touch_updated_at();

alter table public.user_settings enable row level security;
create policy user_settings_own on public.user_settings
    for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================ signup trigger
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
declare
    v_display_name text := nullif(btrim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
begin
    insert into public.profiles (id, display_name)
    values (new.id, v_display_name);
    insert into public.user_settings (user_id)
    values (new.id);
    return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

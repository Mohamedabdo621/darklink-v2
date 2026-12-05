-- DARKLINK v2 — messaging: 1:1 conversations, messages, message media
-- Conversations are strictly 1:1 (exactly two members).
-- NOTE: SQL-language helper functions are validated at creation time,
-- so is_conversation_member is defined AFTER the member table below.

-- ============================================================ conversations
create table public.conversations (
    id              uuid primary key default gen_random_uuid(),
    last_message_at timestamptz,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);

drop trigger if exists conversations_touch on public.conversations;
create trigger conversations_touch before update on public.conversations
    for each row execute function public.touch_updated_at();

-- ============================================================ conversation_members
create table public.conversation_members (
    conversation_id uuid not null references public.conversations (id) on delete cascade,
    user_id         uuid not null references public.profiles (id) on delete cascade,
    created_at      timestamptz not null default now(),
    primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on public.conversation_members (user_id);

-- Enforce the 1:1 rule: no third member, ever.
create or replace function public.enforce_two_members()
returns trigger language plpgsql as $$
declare
    v_count integer;
begin
    select count(*) into v_count
    from public.conversation_members
    where conversation_id = new.conversation_id;
    if v_count >= 2 then
        raise exception 'conversation already has two members';
    end if;
    return new;
end;
$$;

drop trigger if exists conversation_members_enforce_two on public.conversation_members;
create trigger conversation_members_enforce_two
    before insert on public.conversation_members
    for each row execute function public.enforce_two_members();

create or replace function public.is_conversation_member(p_conversation_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
    select exists (
        select 1 from public.conversation_members cm
        where cm.conversation_id = p_conversation_id
          and cm.user_id = auth.uid()
    );
$$;

alter table public.conversations enable row level security;
create policy conversations_select on public.conversations
    for select using (public.is_conversation_member(id));
create policy conversations_insert on public.conversations
    for insert with check (auth.uid() is not null);
create policy conversations_update on public.conversations
    for update using (public.is_conversation_member(id))
    with check (public.is_conversation_member(id));
create policy conversations_delete on public.conversations
    for delete using (public.is_conversation_member(id));

alter table public.conversation_members enable row level security;
create policy conversation_members_select on public.conversation_members
    for select using (public.is_conversation_member(conversation_id));
-- Add yourself, or add the peer once you are already a member.
create policy conversation_members_insert on public.conversation_members
    for insert with check (
        auth.uid() = user_id
        or public.is_conversation_member(conversation_id));
create policy conversation_members_delete on public.conversation_members
    for delete using (auth.uid() = user_id);

-- ============================================================ messages
create table public.messages (
    id              uuid primary key default gen_random_uuid(),
    conversation_id uuid not null references public.conversations (id) on delete cascade,
    sender_id       uuid not null references public.profiles (id) on delete cascade,
    body            text check (body is null or char_length(body) >= 1),
    reply_to_id     uuid references public.messages (id) on delete set null,
    is_pinned       boolean not null default false,
    edited_at       timestamptz,
    deleted_at      timestamptz,
    created_at      timestamptz not null default now(),
    updated_at      timestamptz not null default now()
);
create index messages_conversation_created_idx on public.messages (conversation_id, created_at);
create index messages_sender_idx on public.messages (sender_id);

-- Keep the conversation preview fresh on every new message.
create or replace function public.bump_conversation_last_message()
returns trigger language plpgsql security definer set search_path = public as $$
begin
    update public.conversations
    set last_message_at = new.created_at
    where id = new.conversation_id;
    return new;
end;
$$;

drop trigger if exists messages_bump_conversation on public.messages;
create trigger messages_bump_conversation
    after insert on public.messages
    for each row execute function public.bump_conversation_last_message();
drop trigger if exists messages_touch on public.messages;
create trigger messages_touch before update on public.messages
    for each row execute function public.touch_updated_at();

alter table public.messages enable row level security;
-- Members see messages; soft-deleted ones only their sender.
create policy messages_select on public.messages
    for select using (
        public.is_conversation_member(conversation_id)
        and (deleted_at is null or auth.uid() = sender_id));
create policy messages_insert on public.messages
    for insert with check (
        auth.uid() = sender_id
        and public.is_conversation_member(conversation_id));
-- Only the sender edits / soft-deletes their own message.
create policy messages_update on public.messages
    for update using (auth.uid() = sender_id)
    with check (auth.uid() = sender_id);
create policy messages_delete on public.messages
    for delete using (auth.uid() = sender_id or public.is_admin());

-- ============================================================ message_media
create table public.message_media (
    id               uuid primary key default gen_random_uuid(),
    message_id       uuid not null references public.messages (id) on delete cascade,
    path             text not null,
    kind             text not null check (kind in ('image', 'video', 'voice')),
    duration_seconds integer,
    waveform         text,
    created_at       timestamptz not null default now()
);
create index message_media_message_idx on public.message_media (message_id);

alter table public.message_media enable row level security;
create policy message_media_select on public.message_media
    for select using (
        exists (select 1 from public.messages m
                where m.id = message_id
                  and public.is_conversation_member(m.conversation_id)
                  and (m.deleted_at is null or auth.uid() = m.sender_id)));
create policy message_media_insert on public.message_media
    for insert with check (
        exists (select 1 from public.messages m
                where m.id = message_id and m.sender_id = auth.uid()));
create policy message_media_delete on public.message_media
    for delete using (
        exists (select 1 from public.messages m
                where m.id = message_id and m.sender_id = auth.uid()));

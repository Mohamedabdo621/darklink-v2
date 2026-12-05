-- v2: notifications.payload — push-send reads payload (sender_id, conversation_id)
-- from the notification row. Added after the functions worker flagged the
-- missing column (deployed push-send selects id, user_id, type, payload).
alter table public.notifications
    add column if not exists payload jsonb not null default '{}'::jsonb;

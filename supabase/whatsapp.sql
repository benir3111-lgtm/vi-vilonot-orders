-- שיחות וואטסאפ בתוך האפליקציה (דרך Telnyx, אותו מספר עסקי כמו בטלפון).
-- כל הודעה נכנסת, הודעה שנשלחה מהטלפון והודעה שנשלחה מהאפליקציה נשמרות כאן.
-- רק שירותי הענן (wa-webhook, wa-send) כותבים הודעות חדשות. הצוות רק קורא ומסמן "נקרא".

create table if not exists public.wa_messages (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  wa_id text unique,                        -- המזהה של ההודעה אצל Telnyx
  phone text not null,                      -- הלקוח, ספרות בלבד: 9725...
  name text,                                -- השם שהלקוח קבע בוואטסאפ, אם נשלח
  direction text not null check (direction in ('in', 'out')),
  origin text,                              -- customer / phone_app / app
  kind text not null default 'text',        -- text / image / document / audio / video / ...
  body text,
  media jsonb,
  status text,                              -- queued / sent / delivered / read / failed
  sent_by text,                             -- מי שלח מהאפליקציה
  seen boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists wa_messages_ws_phone on public.wa_messages (workspace_id, phone, created_at desc);
create index if not exists wa_messages_ws_time on public.wa_messages (workspace_id, created_at desc);

alter table public.wa_messages enable row level security;

drop policy if exists "team reads chats" on public.wa_messages;
create policy "team reads chats" on public.wa_messages
  for select to authenticated using (public.my_role(workspace_id) is not null);

drop policy if exists "team marks chats seen" on public.wa_messages;
create policy "team marks chats seen" on public.wa_messages
  for update to authenticated using (public.my_role(workspace_id) is not null) with check (public.my_role(workspace_id) is not null);

-- רשימת השיחות: הודעה אחרונה לכל לקוח וכמה לא נקראו
create or replace function public.wa_threads(ws uuid)
returns table (phone text, name text, last_body text, last_kind text, last_dir text, last_at timestamptz, last_in_at timestamptz, unseen bigint)
language sql stable security definer set search_path = public as $$
  select m.phone,
         (array_agg(m.name order by m.created_at desc) filter (where m.name is not null))[1],
         (array_agg(m.body order by m.created_at desc))[1],
         (array_agg(m.kind order by m.created_at desc))[1],
         (array_agg(m.direction order by m.created_at desc))[1],
         max(m.created_at),
         max(m.created_at) filter (where m.direction = 'in'),
         count(*) filter (where m.direction = 'in' and not m.seen)
  from public.wa_messages m
  where m.workspace_id = ws and public.my_role(ws) is not null
  group by m.phone
  order by max(m.created_at) desc
  limit 300;
$$;

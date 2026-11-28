begin;

create table if not exists public.paddle_subscriptions (
  mode text not null check (mode in ('sandbox', 'live')),
  subscription_id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  customer_id text not null,
  status text not null,
  eligible boolean not null,
  access_until timestamptz,
  occurred_at timestamptz not null,
  event_id text not null,
  primary key (mode, subscription_id)
);

create index if not exists paddle_subscriptions_owner_idx
  on public.paddle_subscriptions (user_id, mode, occurred_at desc);

create table if not exists public.paddle_webhook_events (
  mode text not null,
  event_id text not null,
  primary key (mode, event_id)
);

alter table public.paddle_subscriptions enable row level security;
alter table public.paddle_webhook_events enable row level security;
revoke all on public.paddle_subscriptions, public.paddle_webhook_events from public, anon, authenticated;
grant select on public.paddle_subscriptions to service_role;

create table public.paddle_checkouts (
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('sandbox', 'live')),
  attempt uuid not null,
  started_at timestamptz not null default now(),
  transaction_id text,
  url text,
  primary key (user_id, mode)
);

alter table public.paddle_checkouts enable row level security;
revoke all on public.paddle_checkouts from public, anon, authenticated;

create function public.reserve_paddle_checkout(p_user_id uuid, p_mode text, p_attempt uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pending public.paddle_checkouts;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_mode || ':' || p_user_id::text, 0));
  if exists (select 1 from public.paddle_subscriptions
    where user_id = p_user_id and mode = p_mode and status <> 'canceled') then
    return jsonb_build_object('subscribed', true);
  end if;
  insert into public.paddle_checkouts as existing (user_id, mode, attempt)
    values (p_user_id, p_mode, p_attempt)
  on conflict (user_id, mode) do update set attempt = excluded.attempt, started_at = now()
    where existing.transaction_id is null and existing.started_at < now() - interval '2 minutes';
  select * into pending from public.paddle_checkouts where user_id = p_user_id and mode = p_mode;
  return jsonb_build_object('attempt', pending.attempt, 'url', pending.url, 'transaction_id', pending.transaction_id);
end;
$$;

create function public.save_paddle_checkout(p_user_id uuid, p_mode text, p_attempt uuid, p_transaction_id text, p_url text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update public.paddle_checkouts set transaction_id = p_transaction_id, url = p_url
  where user_id = p_user_id and mode = p_mode and attempt = p_attempt and transaction_id is null;
  return found;
end;
$$;

create function public.clear_paddle_checkout(p_user_id uuid, p_mode text, p_attempt uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.paddle_checkouts where user_id = p_user_id and mode = p_mode and attempt = p_attempt;
$$;

revoke all on function public.reserve_paddle_checkout(uuid, text, uuid), public.save_paddle_checkout(uuid, text, uuid, text, text), public.clear_paddle_checkout(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.reserve_paddle_checkout(uuid, text, uuid), public.save_paddle_checkout(uuid, text, uuid, text, text), public.clear_paddle_checkout(uuid, text, uuid) to service_role;

create or replace function public.apply_paddle_subscription(
  p_mode text, p_event_id text, p_occurred_at timestamptz, p_subscription_id text,
  p_customer_id text, p_user_id uuid, p_attempt uuid, p_status text, p_eligible boolean,
  p_access_until timestamptz
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid;
begin
  select user_id into owner_id
  from public.paddle_subscriptions where mode = p_mode and subscription_id = p_subscription_id;
  owner_id := coalesce(owner_id, p_user_id);
  if owner_id is null or not exists (select 1 from auth.users where id = owner_id) then
    return;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_mode || ':' || owner_id::text, 0));

  insert into public.paddle_webhook_events (mode, event_id) values (p_mode, p_event_id)
    on conflict do nothing;
  if not found then return; end if;

  insert into public.paddle_subscriptions as existing
    (mode, subscription_id, user_id, customer_id, status, eligible, access_until, occurred_at, event_id)
  values
    (p_mode, p_subscription_id, owner_id, p_customer_id, p_status, p_eligible, p_access_until, p_occurred_at, p_event_id)
  on conflict (mode, subscription_id) do update set
    status = excluded.status,
    eligible = excluded.eligible,
    access_until = excluded.access_until,
    occurred_at = excluded.occurred_at,
    event_id = excluded.event_id
  where (existing.occurred_at, existing.event_id) < (excluded.occurred_at, excluded.event_id);

  delete from public.paddle_checkouts
    where user_id = owner_id and mode = p_mode and attempt = p_attempt;
end;
$$;

revoke all on function public.apply_paddle_subscription(text, text, timestamptz, text, text, uuid, uuid, text, boolean, timestamptz) from public, anon, authenticated;
grant execute on function public.apply_paddle_subscription(text, text, timestamptz, text, text, uuid, uuid, text, boolean, timestamptz) to service_role;

create table public.paddle_review_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  mode text not null check (mode in ('sandbox', 'live')),
  month date not null,
  used integer not null check (used between 0 and 30),
  primary key (user_id, mode, month)
);
alter table public.paddle_review_usage enable row level security;
revoke all on public.paddle_review_usage from public, anon, authenticated;

create function public.reserve_paddle_review(p_user_id uuid, p_mode text, p_month date)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  reviews integer;
begin
  if not exists (
    select 1 from public.paddle_subscriptions
    where user_id = p_user_id and mode = p_mode and eligible
      and status in ('active', 'trialing', 'past_due')
      and (access_until is null or access_until > now())
  ) then
    return -1;
  end if;
  insert into public.paddle_review_usage as usage (user_id, mode, month, used)
    values (p_user_id, p_mode, p_month, 1)
  on conflict (user_id, mode, month) do update set used = usage.used + 1
    where usage.used < 30 returning used into reviews;
  return coalesce(reviews, -2);
end;
$$;

create function public.release_paddle_review(p_user_id uuid, p_mode text, p_month date)
returns void language sql security definer set search_path = '' as $$
  update public.paddle_review_usage set used = used - 1
  where user_id = p_user_id and mode = p_mode and month = p_month and used > 0;
$$;

revoke all on function public.reserve_paddle_review(uuid, text, date), public.release_paddle_review(uuid, text, date) from public, anon, authenticated;
grant execute on function public.reserve_paddle_review(uuid, text, date), public.release_paddle_review(uuid, text, date) to service_role;

commit;

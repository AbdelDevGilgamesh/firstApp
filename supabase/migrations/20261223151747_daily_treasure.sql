alter table public.token_transactions
  drop constraint token_transactions_type_check,
  add constraint token_transactions_type_check check (type in ('initial','spend','purchase_test','badge_reward','ad_reward'));

-- The ticket is the only profile-related value sent to MAX. Keep paid tickets for deduplication.
create table cq_rewards.ad_sessions (
  ticket uuid primary key default gen_random_uuid(),
  profile uuid not null references public.profiles(id) on delete cascade,
  reward_day date not null,
  started_at timestamptz not null default now(),
  released boolean not null default false,
  event_id uuid unique,
  tx uuid unique,
  paid_at timestamptz
);
create index ad_sessions_day on cq_rewards.ad_sessions(profile,reward_day,started_at);
alter table cq_rewards.ad_sessions enable row level security;
revoke all on cq_rewards.ad_sessions from public, anon, authenticated;
grant usage on schema cq_rewards to service_role;

create function cq_rewards.ad_state(p_profile uuid,p_action text,p_ticket uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Africa/Casablanca')::date;
  reset_time timestamptz := ((today+1)::timestamp at time zone 'Africa/Casablanca');
  earned int;
  waiting boolean;
  issued uuid;
  latest uuid;
begin
  if not exists (select 1 from public.profiles where id=p_profile and auth_owner=auth.uid()) then
    perform 1 from cq_private.pairs where device=auth.uid() and profile=p_profile for share;
    if not found then raise exception 'Profile unavailable'; end if;
  end if;
  if not exists (select 1 from public.profiles where id=p_profile and age >= 18) then
    return jsonb_build_object('eligible',false);
  end if;
  if p_action is null or p_action not in ('status','start','cancel') then raise exception 'Unknown action'; end if;
  perform 1 from public.token_wallets where user_id=p_profile for update;
  if not found then raise exception 'Wallet unavailable'; end if;
  if p_action='cancel' then
    update cq_rewards.ad_sessions set released=true where profile=p_profile and ticket=p_ticket and tx is null;
  end if;
  select count(tx),coalesce(bool_or(tx is null and not released and started_at>now()-interval '5 minutes'),false)
    into earned,waiting from cq_rewards.ad_sessions where profile=p_profile and reward_day=today;
  if p_action='start' and earned<3 and not waiting then
    delete from cq_rewards.ad_sessions where profile=p_profile and tx is null and started_at<now()-interval '24 hours';
    if (select count(*) from cq_rewards.ad_sessions where profile=p_profile and started_at>now()-interval '1 minute') >= 6
      then raise exception 'Try again later'; end if;
    insert into cq_rewards.ad_sessions(profile,reward_day) values(p_profile,today) returning ticket into issued;
    waiting := true;
  end if;
  select tx into latest from cq_rewards.ad_sessions where profile=p_profile and tx is not null
    order by paid_at desc limit 1;
  return jsonb_build_object('eligible',true,'count',earned,'pending',waiting,'ticket',issued,
    'latestTx',latest,'resetsIn',ceil(extract(epoch from reset_time-now())));
end $$;

create function public.cq_ad_state(p_profile uuid,p_action text,p_ticket uuid default null)
returns jsonb language sql security invoker set search_path = ''
as $$ select cq_rewards.ad_state(p_profile,p_action,p_ticket) $$;
revoke all on function cq_rewards.ad_state(uuid,text,uuid), public.cq_ad_state(uuid,text,uuid) from public, anon;
grant execute on function cq_rewards.ad_state(uuid,text,uuid), public.cq_ad_state(uuid,text,uuid) to authenticated;

-- A signed completion can arrive after the phone closed the ad or crossed midnight.
create function cq_rewards.ad_credit(p_ticket uuid,p_event uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  ad cq_rewards.ad_sessions%rowtype;
  wallet public.token_wallets%rowtype;
  item uuid;
begin
  select * into ad from cq_rewards.ad_sessions where ticket=p_ticket;
  if not found or p_event is null or ad.started_at < now()-interval '24 hours' then return false; end if;
  select * into wallet from public.token_wallets where user_id=ad.profile for update;
  if not found then return false; end if;
  if (select count(*) from cq_rewards.ad_sessions where profile=ad.profile and reward_day=ad.reward_day and tx is not null)>=3
    then return false; end if;
  update cq_rewards.ad_sessions set event_id=p_event,paid_at=clock_timestamp() where ticket=p_ticket and event_id is null;
  if not found then return false; end if;
  insert into public.token_transactions(user_id,wallet_id,type,amount,reason)
    values(ad.profile,wallet.id,'ad_reward',5,'Daily Treasure') returning id into item;
  update public.token_wallets set balance=balance+5 where id=wallet.id;
  update cq_rewards.ad_sessions set tx=item where ticket=p_ticket;
  return true;
exception when unique_violation then
  if exists (select 1 from cq_rewards.ad_sessions where event_id=p_event and tx is not null) then return false; end if;
  raise;
end $$;

create function public.cq_ad_credit(p_ticket uuid,p_event uuid)
returns boolean language sql security invoker set search_path = ''
as $$ select cq_rewards.ad_credit(p_ticket,p_event) $$;
revoke all on function cq_rewards.ad_credit(uuid,uuid), public.cq_ad_credit(uuid,uuid) from public,anon,authenticated;
grant execute on function cq_rewards.ad_credit(uuid,uuid), public.cq_ad_credit(uuid,uuid) to service_role;

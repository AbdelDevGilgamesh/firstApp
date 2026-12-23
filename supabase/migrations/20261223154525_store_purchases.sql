alter table public.token_transactions
  drop constraint token_transactions_type_check,
  add constraint token_transactions_type_check check (type in
    ('initial','spend','purchase_test','badge_reward','ad_reward','pack_purchase','monthly_credit','store_refund','refund_reversed'));

-- An opaque store ID stays stable across reinstalls for the same authenticated profile.
create table cq_rewards.customers (
  profile uuid primary key references public.profiles(id) on delete cascade,
  customer uuid not null unique default gen_random_uuid()
);
create table cq_rewards.receipts (
  store text not null, environment text not null, receipt text not null,
  customer uuid not null, product text not null,
  paid boolean not null default false, refunded boolean not null default false,
  changed_at bigint not null default 0, credited integer not null default 0,
  outstanding integer not null default 0, primary key(store,environment,receipt)
);
create table cq_rewards.store_events (
  event_id text primary key, store text not null, environment text not null, receipt text not null,
  action text not null, customer uuid not null, wallet_tx uuid, recorded_at timestamptz not null default clock_timestamp()
);
create index store_events_latest on cq_rewards.store_events(customer,recorded_at desc) where wallet_tx is not null;
alter table cq_rewards.customers enable row level security;
alter table cq_rewards.receipts enable row level security;
alter table cq_rewards.store_events enable row level security;
revoke all on cq_rewards.customers,cq_rewards.receipts,cq_rewards.store_events from public,anon,authenticated;

create function cq_rewards.store_state(p_profile uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  buyer uuid;
  owner_ok boolean;
  last_tx uuid;
begin
  owner_ok := exists(select 1 from public.profiles where id=p_profile and auth_owner=auth.uid());
  if not owner_ok and not exists(select 1 from cq_private.pairs where profile=p_profile and device=auth.uid())
    then raise exception 'Profile unavailable'; end if;
  if owner_ok then
    insert into cq_rewards.customers(profile) values(p_profile) on conflict do nothing;
  end if;
  select customer into buyer from cq_rewards.customers where profile=p_profile;
  select wallet_tx into last_tx from cq_rewards.store_events where customer=buyer and wallet_tx is not null
    order by recorded_at desc limit 1;
  return jsonb_build_object('customer',case when owner_ok then buyer end,'latest',last_tx);
end $$;

create function public.cq_store_state(p_profile uuid)
returns jsonb language sql security invoker set search_path=''
as $$ select cq_rewards.store_state(p_profile) $$;
revoke all on function cq_rewards.store_state(uuid),public.cq_store_state(uuid) from public,anon;
grant execute on function cq_rewards.store_state(uuid),public.cq_store_state(uuid) to authenticated;

create function cq_rewards.store_apply(p_customer uuid,p_store text,p_env text,p_product text,
  p_receipt text,p_event text,p_action text,p_stamp bigint)
returns integer language plpgsql security definer set search_path='' as $$
declare
  amount_due integer;
  wallet public.token_wallets%rowtype;
  sale cq_rewards.receipts%rowtype;
  delta integer := 0;
  kind text;
  tx uuid;
begin
  amount_due := case p_product when 'cq_pack_300' then 300 when 'cq_pack_600' then 600
    when 'cq_monthly_300' then 300 when 'cq_monthly_600' then 600 end;
  if amount_due is null or p_store not in ('PLAY_STORE','APP_STORE') or p_env not in ('SANDBOX','PRODUCTION')
    or p_action not in ('paid','refund','reverse') or p_stamp is null or p_stamp<=0
    or length(trim(p_receipt))=0 or length(trim(p_event))=0 then raise exception 'Invalid store event'; end if;

  select w.* into strict wallet from public.token_wallets w join cq_rewards.customers c on c.profile=w.user_id
    where c.customer=p_customer for update of w;
  insert into cq_rewards.store_events(event_id,store,environment,receipt,action,customer)
    values(p_event,p_store,p_env,p_receipt,p_action,p_customer) on conflict do nothing;
  if not found then return 0; end if;
  insert into cq_rewards.receipts(store,environment,receipt,customer,product)
    values(p_store,p_env,p_receipt,p_customer,p_product) on conflict do nothing;
  select * into strict sale from cq_rewards.receipts where store=p_store and environment=p_env and receipt=p_receipt for update;
  if sale.customer<>p_customer or sale.product<>p_product then raise exception 'Conflicting receipt'; end if;
  if p_action='paid' then
    if sale.paid then return 0; end if;
    sale.paid := true;
  elsif p_stamp > sale.changed_at then
    if sale.refunded=(p_action='refund') then
      update cq_rewards.receipts set changed_at=p_stamp where store=p_store and environment=p_env and receipt=p_receipt;
      return 0;
    end if;
    sale.changed_at := p_stamp;
    sale.refunded := p_action='refund';
  else return 0;
  end if;
  if sale.paid and not sale.refunded then
    delta := amount_due-sale.credited;
    kind := case when p_action='reverse' then 'refund_reversed'
      when p_product like 'cq_monthly_%' then 'monthly_credit' else 'pack_purchase' end;
  elsif sale.refunded then
    delta := -least(wallet.balance,sale.credited);
    kind := 'store_refund';
  end if;
  -- Record already spent refunded tokens for review without making a wallet negative.
  update cq_rewards.receipts set paid=sale.paid,refunded=sale.refunded,changed_at=sale.changed_at,
    credited=sale.credited+delta, outstanding=case when sale.refunded then sale.credited+delta else 0 end
    where store=p_store and environment=p_env and receipt=p_receipt;
  if delta<>0 then
    insert into public.token_transactions(user_id,wallet_id,type,amount,reason)
      values(wallet.user_id,wallet.id,kind,delta,p_product) returning id into tx;
    update public.token_wallets set balance=balance+delta where id=wallet.id;
    update cq_rewards.store_events set wallet_tx=tx,recorded_at=clock_timestamp() where event_id=p_event;
  end if;
  return delta;
end $$;
create function public.cq_store_apply(p_customer uuid,p_store text,p_env text,p_product text,
  p_receipt text,p_event text,p_action text,p_stamp bigint)
returns integer language sql security invoker set search_path=''
as $$ select cq_rewards.store_apply(p_customer,p_store,p_env,p_product,p_receipt,p_event,p_action,p_stamp) $$;
revoke all on function cq_rewards.store_apply(uuid,text,text,text,text,text,text,bigint),
  public.cq_store_apply(uuid,text,text,text,text,text,text,bigint) from public,anon,authenticated;
grant execute on function cq_rewards.store_apply(uuid,text,text,text,text,text,text,bigint),
  public.cq_store_apply(uuid,text,text,text,text,text,text,bigint) to service_role;

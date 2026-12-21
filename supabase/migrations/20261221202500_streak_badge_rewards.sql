-- The wallet row lock serializes claims with spends and other devices.
alter table public.token_transactions
  drop constraint token_transactions_type_check,
  add constraint token_transactions_type_check check (type in ('initial','spend','purchase_test','badge_reward'));

create unique index cq_badge_once on public.token_transactions(user_id, reason)
  where type='badge_reward';

create schema cq_rewards;
revoke all on schema cq_rewards from public, anon;
grant usage on schema cq_rewards to authenticated;

create function cq_rewards.claim(p_profile uuid, p_days integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  wallet public.token_wallets%rowtype;
  item public.token_transactions%rowtype;
  reward integer;
  badge text := p_days::text || '-day streak badge';
  credited boolean := false;
begin
  reward := case p_days when 1 then 2 when 3 then 3 when 7 then 5
    when 14 then 10 when 30 then 20 when 100 then 50 end;
  if reward is null then raise exception 'Invalid milestone'; end if;
  if not exists (select 1 from public.profiles where id=p_profile and auth_owner=auth.uid()) then
    perform 1 from cq_private.pairs where device=auth.uid() and profile=p_profile for share;
    if not found then raise exception 'Profile unavailable'; end if;
  end if;

  select * into strict wallet from public.token_wallets where user_id=p_profile for update;
  select * into item from public.token_transactions
    where user_id=p_profile and type='badge_reward' and reason=badge;
  if not found then
    -- Group consecutive local calendar dates. Multiple meals on a date count once.
    if not exists (
      select 1 from (
        select d - (row_number() over (order by d))::integer as run
        from (select distinct entry_date as d from public.food_entries
          where user_id=p_profile and entry_date <= (now() at time zone 'Pacific/Kiritimati')::date) dates
      ) runs group by run having count(*) >= p_days
    ) then raise exception 'Streak not verified'; end if;

    update public.token_wallets set balance=balance+reward where id=wallet.id returning * into wallet;
    insert into public.token_transactions(user_id,wallet_id,type,amount,reason)
      values(p_profile,wallet.id,'badge_reward',reward,badge) returning * into item;
    credited := true;
  end if;
  return jsonb_build_object('balance',wallet.balance,'transaction',to_jsonb(item),'credited',credited);
end $$;

create function public.cq_claim_badge(p_profile uuid, p_days integer)
returns jsonb language sql security invoker set search_path = ''
as $$ select cq_rewards.claim(p_profile,p_days) $$;
revoke all on function cq_rewards.claim(uuid,integer), public.cq_claim_badge(uuid,integer) from public, anon;
grant execute on function cq_rewards.claim(uuid,integer), public.cq_claim_badge(uuid,integer) to authenticated;

-- Read only. A checkout may only be confirmed by its own signed payment.
create function cq_rewards.store_receipt_status(p_customer uuid, p_store text, p_env text, p_product text, p_receipt text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('tx', e.wallet_tx, 'refunded', r.refunded)
  from cq_rewards.receipts r
  join cq_rewards.customers c on c.customer = r.customer
  join public.profiles p on p.id = c.profile
  left join lateral (
    select ev.wallet_tx from cq_rewards.store_events ev
    where ev.customer = r.customer and ev.store = r.store and ev.environment = r.environment
      and ev.receipt = r.receipt and ev.wallet_tx is not null
    order by ev.recorded_at desc limit 1
  ) e on true
  where p.auth_owner = (select auth.uid()) and r.customer = p_customer
    and r.store = p_store and r.environment = p_env and r.product = p_product
    and r.receipt = p_receipt and r.paid
$$;

create function public.cq_store_receipt_status(p_customer uuid, p_store text, p_env text, p_product text, p_receipt text)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select cq_rewards.store_receipt_status(p_customer, p_store, p_env, p_product, p_receipt)
$$;

revoke all on function public.cq_store_receipt_status(uuid,text,text,text,text),
  cq_rewards.store_receipt_status(uuid,text,text,text,text) from public, anon;
grant execute on function public.cq_store_receipt_status(uuid,text,text,text,text),
  cq_rewards.store_receipt_status(uuid,text,text,text,text) to authenticated;

-- A quest belongs to a paid, server-generated coaching report. The wallet
-- lock serializes starts and claims across devices using the same profile.
create function cq_rewards.coach(p_profile uuid,p_action text,p_today date,p_id uuid,p_water jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 k cq_private.kitchen%rowtype;
 w public.token_wallets%rowtype;
 c jsonb;
 run jsonb;
 kind text;
 first_day date;
 goal int;
 needed int;
 prize int;
 progress int;
begin
 if not exists(select 1 from public.profiles where id=p_profile and auth_owner=auth.uid()) then
   perform 1 from cq_private.pairs where profile=p_profile and device=auth.uid() for share;
   if not found then raise exception 'Profile unavailable'; end if;
 end if;
 if p_action='list' then
   return coalesce((select jsonb_agg(to_jsonb(h) order by created_at desc) from
    (select request_id,created_at,tool,result from cq_private.kitchen
      where profile=p_profile and tool='report' and result is not null) h),'[]');
 end if;
 if p_today is null or p_today not between (now() at time zone 'Etc/GMT+12')::date
   and (now() at time zone 'Pacific/Kiritimati')::date then raise exception 'Check date'; end if;
 if p_action in ('start','claim') then
   select * into strict w from public.token_wallets where user_id=p_profile for update;
 elsif p_action is distinct from 'read' then raise exception 'Invalid action';
 end if;
 select * into strict k from cq_private.kitchen where profile=p_profile and request_id=p_id
   and tool='report' and result ? 'coach' for update;
 c:=k.result->'coach';
 kind:=c->>'kind';
 if kind is null or kind not in ('log','protein','water') then raise exception 'Unknown quest'; end if;
 needed:=case when kind='log' then 7 else 5 end;
 prize:=case when kind='log' then 5 else 3 end;
 goal:=(c->>'goal')::int;
 if goal is null or goal<1 then raise exception 'Invalid goal'; end if;
 run:=c->'run';
 if run is null and p_action='start' then
   if exists(select 1 from cq_private.kitchen where profile=p_profile and tool='report'
     and (result#>>'{coach,run,start}')::date>=p_today-6) then raise exception 'Quest already active'; end if;
   run:=jsonb_build_object('start',p_today,'claimed',false);
 end if;
 if run is null then raise exception 'Start first'; end if;
 first_day:=(run->>'start')::date;
 if kind='water' then
   -- Water is self-reported locally. Accept only the seven dates in this run.
   -- Absent days from another device do not overwrite recorded totals.
   run:=jsonb_set(run,'{water}',coalesce(run->'water','{}')||coalesce((
     select jsonb_object_agg(d::text,p_water->d::text)
     from (select first_day+i as d from generate_series(0,6) i) days
     where d<=p_today and (p_water->>d::text) ~ '^[0-9]{1,5}$'),'{}'));
   select count(*) into progress from jsonb_each_text(run->'water') where value::int>=goal;
 else
   select count(*) into progress from (
     select entry_date from public.food_entries where user_id=p_profile
       and entry_date between first_day and least(first_day+6,p_today)
     group by entry_date having case when kind='protein' then sum(protein)>=goal else sum(calories)>0 end
   ) logged;
 end if;
 if run->>'claimed'='true' then return c; end if;
 run:=run||jsonb_build_object('progress',progress);
 if p_action='claim' then
   if progress<needed then raise exception 'Incomplete'; end if;
   insert into public.token_transactions(user_id,wallet_id,type,amount,reason,request_key)
     values(p_profile,w.id,'badge_reward',prize,'Weekly coach · '||kind||' · '||first_day,'coach:'||p_id);
   update public.token_wallets set balance=balance+prize where id=w.id;
   run:=run||jsonb_build_object('claimed',true);
 end if;
 c:=jsonb_set(c,'{run}',run);
 update cq_private.kitchen set result=jsonb_set(result,'{coach}',c)
   where profile=p_profile and request_id=p_id and result->'coach' is distinct from c;
 return c;
end $$;
create function public.cq_coach(p_profile uuid,p_action text,p_today date,p_id uuid,p_water jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select cq_rewards.coach(p_profile,p_action,p_today,p_id,p_water)
$$;
revoke all on function public.cq_coach(uuid,text,date,uuid,jsonb),cq_rewards.coach(uuid,text,date,uuid,jsonb) from public,anon;
grant execute on function public.cq_coach(uuid,text,date,uuid,jsonb),cq_rewards.coach(uuid,text,date,uuid,jsonb) to authenticated;

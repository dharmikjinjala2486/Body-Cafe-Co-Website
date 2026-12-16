-- 16 Dec 2026: cash on delivery (owner: Rs 150 is added to the order and the courier collects the order total; no order
-- value limit). Apply this BEFORE deploying the operations function that sends p_method: the old function code calls
-- bcc_checkout without it and keeps working.
--  1. bcc_checkout takes p_method ('prepaid' | 'cod'). A COD order is confirmed at once: state 'paid' (ready to pack and
--     book), stock taken (reservations 'consumed'), payment 'cod_pending', total including the fee (data.cod_fee),
--     data.method on every order. Two COD orders may be on the way per mobile number; the flags row may carry
--     cod_enabled=false to pause it (on when absent).
--  2. A trigger closes the payment when the order does: delivered -> 'captured' (the courier has the cash; this is when it
--     counts as a sale), cancelled -> 'cod_cancelled'. It covers every routine that changes an order's state.
--  3. bcc_ship_action is the routine of 202612090001_shiprocket.sql with one change: a returned COD parcel's note no
--     longer promises a refund.
begin;
drop function if exists public.bcc_checkout(text,text,jsonb,jsonb,text);
create or replace function public.bcc_checkout(p_user text,p_key text,p_items jsonb,p_contact jsonb,p_discount text default '',p_method text default 'prepaid') returns jsonb language plpgsql set search_path=public as $$
declare now_s bigint=extract(epoch from now())::bigint; oid text; existing bcc_orders; item jsonb; prod bcc_products; bat bcc_batches; qty integer; remaining integer; take integer; subtotal integer=0; pack_saving integer=0; line_pack integer; pct integer; discount integer=0; shipping integer; lines jsonb='[]'; payload jsonb; cod boolean=(p_method='cod'); fee integer=0; total integer; first_state text;
begin
 if p_user is null or length(p_user)<8 or p_key is null or p_key !~ '^[A-Za-z0-9-]{8,100}$' then raise exception 'Invalid checkout identity'; end if;
 -- Serialise retries of the same checkout before any stock is changed.
 perform pg_advisory_xact_lock(hashtextextended(p_user||':'||p_key,0));
 select * into existing from bcc_orders where user_id=p_user and request_key=p_key;
 if found then return existing.data||jsonb_build_object('id',existing.id,'state',existing.state,'idempotent',true); end if;
 if not coalesce((select (data->>'checkout_enabled')::boolean from bcc_settings where id='flags'),false) then raise exception 'Checkout is paused'; end if;
 if p_method not in ('prepaid','cod') then raise exception 'Invalid payment method'; end if;
 if cod then
  -- cod_enabled is on unless the flags row says false.
  if not coalesce((select (data->>'cod_enabled')::boolean from bcc_settings where id='flags'),true) then raise exception 'Cash on delivery is paused'; end if;
  -- A COD order takes stock with no money behind it, so one mobile number may have two on the way at a time.
  perform pg_advisory_xact_lock(hashtextextended('cod:'||coalesce(p_contact->>'mobile',''),0));
  if (select count(*) from bcc_orders where state in ('paid','packing','shipped') and data->>'method'='cod' and data->'contact'->>'mobile'=p_contact->>'mobile')>=2 then raise exception 'Too many cash on delivery orders'; end if;
  fee=150;
 end if;
 if jsonb_typeof(p_items)!='array' or jsonb_array_length(p_items)<1 or jsonb_array_length(p_items)>30 then raise exception 'Invalid bag'; end if;
 if (select count(*) from jsonb_array_elements(p_items)) != (select count(distinct x->>'id') from jsonb_array_elements(p_items) x) then raise exception 'Duplicate product'; end if;
 if jsonb_typeof(p_contact)!='object' or coalesce(p_contact->>'name','')='' or coalesce(p_contact->>'mobile','') !~ '^[6-9][0-9]{9}$' or coalesce(p_contact->>'pincode','') !~ '^[1-9][0-9]{5}$' or length(coalesce(p_contact->>'address',''))<5 or coalesce(p_contact->>'city','')='' or coalesce(p_contact->>'state','')='' then raise exception 'Complete the delivery address'; end if;
 perform bcc_expire_holds(now_s);
 -- Deterministic locking prevents two carts taking the same final unit.
 perform 1 from bcc_products where id in(select x->>'id' from jsonb_array_elements(p_items) x) order by id for update;
 perform 1 from bcc_batches where product in(select x->>'id' from jsonb_array_elements(p_items) x) order by id for update;
 for item in select x from jsonb_array_elements(p_items) x loop
  if coalesce(item->>'quantity','') !~ '^[0-9]+$' then raise exception 'Invalid quantity'; end if;
  qty=(item->>'quantity')::integer;
  if qty<1 or qty>10 then raise exception 'Choose a quantity between 1 and 10'; end if;
  select * into prod from bcc_products where id=item->>'id';
  if not found or not coalesce((prod.data->>'published')::boolean,false) then raise exception 'Product unavailable'; end if;
  if coalesce((prod.data->>'price')::integer,-1)<0 then raise exception 'Product price unavailable'; end if;
  if (select coalesce(sum(available),0) from bcc_batches where product=prod.id and state='released' and proof and expiry>now_s)<qty then raise exception 'Not enough released stock'; end if;
  -- Pack saving, exactly as the bag quote: 2 of one product save 5%, 3 or more save 10%, rounded to the nearest rupee.
  pct=case when qty>=3 then 10 when qty=2 then 5 else 0 end;
  line_pack=round((prod.data->>'price')::integer*qty*pct/100.0)::integer;
  lines=lines||jsonb_build_array(jsonb_build_object('id',prod.id,'name',prod.data->>'name','quantity',qty,'unit_price',(prod.data->>'price')::integer,'pack_pct',pct,'pack_saving',line_pack,'color',prod.data->>'color'));
  subtotal=subtotal+(prod.data->>'price')::integer*qty;
  pack_saving=pack_saving+line_pack;
 end loop;
 if p_discount!='' and upper(p_discount)!='PREVIEW10' then raise exception 'Discount unavailable'; end if;
 if upper(p_discount)='PREVIEW10' then discount=(subtotal-pack_saving+5)/10; end if;
 shipping=case when subtotal-pack_saving-discount>=1499 then 0 else 75 end;
 oid='BCC-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 total=subtotal-pack_saving-discount+shipping+fee;
 first_state=case when cod then 'paid' else 'pending' end;
 payload=jsonb_build_object('id',oid,'items',lines,'contact',p_contact,'subtotal',subtotal,'pack_saving',pack_saving,'discount',discount,'shipping',shipping,'total',total,'method',p_method,'history',jsonb_build_array(jsonb_build_object('state',first_state,'at',now_s,'note',case when cod then 'Order confirmed. Pay ₹'||trim(to_char(total,'FM99,99,99,990'))||' to the courier on delivery.' else 'Stock reserved; payment pending.' end)),'preview',true);
 if cod then payload=payload||jsonb_build_object('cod_fee',fee); end if;
 insert into bcc_orders values(oid,p_user,first_state,payload,now_s,p_key);
 insert into bcc_payments(order_id,status,amount) values(oid,case when cod then 'cod_pending' else 'pending' end,total);
 for item in select x from jsonb_array_elements(p_items) x loop
  remaining=(item->>'quantity')::integer;
  for bat in select * from bcc_batches where product=item->>'id' and state='released' and proof and expiry>now_s and available>0 order by expiry,id loop
   take=least(remaining,bat.available);
   update bcc_batches set available=available-take where id=bat.id;
   insert into bcc_reservations(order_id,batch,quantity,expires,state) values(oid,bat.id,take,now_s+900,case when cod then 'consumed' else 'held' end);
   insert into bcc_stock_moves(batch,quantity,kind,reason,actor,created) values(bat.id,-take,'reservation',oid,p_user,now_s);
   remaining=remaining-take;exit when remaining=0;
  end loop;
 end loop;
 return payload||jsonb_build_object('state',first_state);
end $$;
revoke all on function public.bcc_checkout(text,text,jsonb,jsonb,text,text) from public,anon,authenticated;
grant execute on function public.bcc_checkout(text,text,jsonb,jsonb,text,text) to service_role;

create or replace function public.bcc_cod_settle() returns trigger language plpgsql set search_path=public as $$
begin
 if new.state='delivered' then update bcc_payments set status='captured',captured=extract(epoch from now())::bigint where order_id=new.id and status='cod_pending';
 elsif new.state='cancelled' then update bcc_payments set status='cod_cancelled' where order_id=new.id and status='cod_pending';
 end if;
 return new;
end $$;
drop trigger if exists bcc_cod_settle on public.bcc_orders;
create trigger bcc_cod_settle after update of state on public.bcc_orders for each row when (new.state in ('delivered','cancelled') and old.state is distinct from new.state) execute function public.bcc_cod_settle();
revoke all on function public.bcc_cod_settle() from public,anon,authenticated;

create or replace function public.bcc_ship_action(p_actor text,p_action text,p_id text,p_data jsonb default '{}') returns jsonb language plpgsql set search_path=public as $$
declare o bcc_orders; sn jsonb; d jsonb; now_s bigint=extract(epoch from now())::bigint; n bigint; reason text=trim(coalesce(p_data->>'remarks','')); courier jsonb; new_state text; at_s bigint; service text;
begin
 if p_action='due' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',x.id,'ordref',x.ordref)) from (select id,data->'shipneer'->>'ordref' ordref from bcc_orders
   where state='shipped' and data->'shipneer'->>'ordref' is not null and now_s-coalesce((data->'shipneer'->>'tracking_checked')::bigint,0)>=coalesce((p_data->>'every')::integer,3600)
   order by coalesce((data->'shipneer'->>'tracking_checked')::bigint,0) limit least(coalesce((p_data->>'limit')::integer,5),20)) x),'[]'::jsonb);
 end if;
 select * into o from bcc_orders where id=p_id for update;
 if not found then raise exception 'Order not found'; end if;
 d=o.data; sn=coalesce(d->'shipneer','{}'::jsonb); new_state=o.state;
 -- A Shiprocket booking's reference starts sr: (shipping.js); anything else is Shipneer's.
 service=case when coalesce(p_data->>'ordref',sn->>'ordref','') like 'sr:%' then 'Shiprocket' else 'Shipneer' end;

 if p_action in ('quote_begin','book_begin') then
  if o.state not in ('paid','packing') then raise exception 'Only paid or packing orders can be booked.'; end if;
  if sn->>'ordref' is not null then raise exception 'This order is already booked. Cancel that booking first.'; end if;
  if exists(select 1 from bcc_reservations r join bcc_batches b on b.id=r.batch where r.order_id=p_id and r.state='consumed' and (b.expiry<=now_s or b.state!='released' or not b.proof)) then
   raise exception 'Resolve quarantined, expired or unreleased batches before shipping.'; end if;
 end if;

 if p_action='quote_begin' then
  -- Shipneer accepts only a numeric order_id, and each number only once, so every price request gets a fresh one.
  perform 1 from bcc_settings where id='shipneer_seq' for update;
  n=greatest(coalesce((select (data#>>'{}')::bigint from bcc_settings where id='shipneer_seq'),10000)+1,((now_s-1767225600)*10)::bigint);
  insert into bcc_settings values('shipneer_seq',to_jsonb(n)) on conflict(id) do update set data=excluded.data;
  return jsonb_build_object('ship_id',n,'order',d,'created',o.created);
 elsif p_action='quote_save' then
  if sn->>'ordref' is not null then raise exception 'This order is already booked. Cancel that booking first.'; end if;
  sn=sn||jsonb_build_object('ship_id',p_data->'ship_id','parcel',p_data->'parcel','couriers',p_data->'couriers','chargeable_weight',p_data->'chargeable_weight','quoted',now_s);
 elsif p_action='book_begin' then
  select x into courier from jsonb_array_elements(coalesce(sn->'couriers','[]'::jsonb)) x where x->>'code'=p_data->>'code' limit 1;
  if courier is null then raise exception 'Choose a courier from the list.'; end if;
  if now_s-coalesce((sn->>'quoted')::bigint,0)>21600 then raise exception 'These prices are over six hours old. Get courier prices again.'; end if;
  if now_s-coalesce((sn->>'booking')::bigint,0)<120 then raise exception 'A booking for this order is already in progress. Wait a moment and refresh.'; end if;
  sn=sn||jsonb_build_object('booking',now_s);
  update bcc_orders set data=d||jsonb_build_object('shipneer',sn) where id=p_id;
  return jsonb_build_object('ship_id',sn->'ship_id','courier',courier);
 elsif p_action='book_fail' then
  sn=sn-'booking';
 elsif p_action='book_done' then
  if length(coalesce(p_data->>'ordref',''))<1 then raise exception 'Booking reference missing'; end if;
  sn=(sn-'couriers'-'booking')||jsonb_build_object('ordref',p_data->>'ordref','awb',p_data->>'awb','courier',p_data->>'courier','charge',p_data->'charge','rate',p_data->'rate','booked',now_s,'booked_by',p_actor,'via',lower(service));
  d=d||jsonb_build_object('provider',p_data->>'courier','tracking',p_data->>'awb','tracking_status','Booked','tracking_events','[]'::jsonb,
   'history',coalesce(d->'history','[]'::jsonb)||jsonb_build_array(jsonb_build_object('state','shipped','at',now_s,'note','Packed and booked with '||(p_data->>'courier')||'. Tracking number '||(p_data->>'awb')||'.')),
   'internal_notes',coalesce(d->'internal_notes','[]'::jsonb)||jsonb_build_array(jsonb_build_object('text',service||' booking '||(p_data->>'ordref')||' · '||(p_data->>'courier')||' · ₹'||coalesce(p_data->>'charge','?'),'at',now_s,'actor',p_actor)));
  new_state='shipped';
 elsif p_action='track' then
  -- The hourly check passes the booking it asked about; a booking changed meanwhile is left alone.
  if sn->>'ordref' is null then raise exception 'This order has no courier booking.'; end if;
  if sn->>'ordref' is distinct from p_data->>'ordref' then return jsonb_build_object('ok',true,'skipped',true); end if;
  sn=sn||jsonb_build_object('tracking_checked',now_s);
  d=d||jsonb_build_object('tracking_status',coalesce(nullif(p_data->>'status',''),d->>'tracking_status'),'tracking_events',coalesce(p_data->'events','[]'::jsonb));
  if p_data->>'outcome'='delivered' and o.state='shipped' and sn->>'returned' is null then
   new_state='delivered'; at_s=coalesce((p_data->>'delivered_at')::bigint,now_s);
   d=d||jsonb_build_object('history',coalesce(d->'history','[]'::jsonb)||jsonb_build_array(jsonb_build_object('state','delivered','at',at_s)));
  elsif p_data->>'outcome'='returned' and sn->>'returned' is null then
   sn=sn||jsonb_build_object('returned',now_s);
   d=d||jsonb_build_object('internal_notes',coalesce(d->'internal_notes','[]'::jsonb)||jsonb_build_array(jsonb_build_object('text','Courier reports a return to origin ('||coalesce(p_data->>'status','')||'). When the parcel arrives, use Restock returned parcel.','at',now_s,'actor','shipneer')));
  end if;
 elsif p_action in ('cancel_begin','cancel_done') then
  if sn->>'ordref' is null then raise exception 'This order has no courier booking.'; end if;
  if o.state!='shipped' then raise exception 'Only a booked, undelivered shipment can be cancelled.'; end if;
  if length(reason)<5 then raise exception 'Add a remark for cancelling this booking.'; end if;
  if p_action='cancel_begin' then return jsonb_build_object('ordref',sn->>'ordref'); end if;
  if sn->>'ordref' is distinct from p_data->>'ordref' then raise exception 'This booking changed. Refresh and try again.'; end if;
  sn=(sn-'ordref'-'awb'-'courier'-'charge'-'booked'-'booked_by'-'couriers'-'quoted'-'tracking_checked'-'rate'-'returned'-'booking'-'via')||jsonb_build_object('cancelled',jsonb_build_object('ordref',sn->>'ordref','awb',sn->>'awb','at',now_s));
  d=d||jsonb_build_object('provider',null,'tracking',null,'tracking_status',null,'tracking_events','[]'::jsonb,
   'history',coalesce(d->'history','[]'::jsonb)||jsonb_build_array(jsonb_build_object('state','packing','at',now_s,'note','The courier booking was changed. A new tracking number follows.')),
   'internal_notes',coalesce(d->'internal_notes','[]'::jsonb)||jsonb_build_array(jsonb_build_object('text',service||' booking cancelled: '||reason,'at',now_s,'actor',p_actor)));
  new_state='packing';
 elsif p_action='restock' then
  if o.state!='shipped' or sn->>'ordref' is null then raise exception 'Only a shipped parcel that came back can be restocked.'; end if;
  if sn->>'returned' is null then raise exception 'The courier hasn’t reported this parcel as returned. Refresh tracking first.'; end if;
  if length(reason)<5 then raise exception 'Add a remark, for example the parcel’s condition.'; end if;
  perform 1 from bcc_batches where id in(select batch from bcc_reservations where order_id=p_id) order by id for update;
  insert into bcc_stock_moves(batch,quantity,kind,reason,actor,created) select batch,quantity,'return',p_id||' · returned by courier · '||reason,p_actor,now_s from bcc_reservations where order_id=p_id and state='consumed';
  update bcc_batches b set available=b.available+x.quantity from(select batch,sum(quantity)::integer quantity from bcc_reservations where order_id=p_id and state='consumed' group by batch)x where b.id=x.batch;
  update bcc_reservations set state='released' where order_id=p_id and state='consumed';
  sn=sn||jsonb_build_object('restocked',now_s);
  d=d||jsonb_build_object('history',coalesce(d->'history','[]'::jsonb)||jsonb_build_array(jsonb_build_object('state','cancelled','at',now_s,'note',case when exists(select 1 from bcc_payments where order_id=p_id and status='captured') then 'The parcel came back to us. Your refund follows.' else 'The parcel came back to us, so this order is closed. Nothing was charged.' end)),
   'internal_notes',coalesce(d->'internal_notes','[]'::jsonb)||jsonb_build_array(jsonb_build_object('text','Returned parcel restocked: '||reason,'at',now_s,'actor',p_actor)));
  if exists(select 1 from bcc_payments where order_id=p_id and status='captured') then d=d||'{"refund":"pending_refund"}'::jsonb; end if;
  new_state='cancelled';
 else raise exception 'Unsupported shipping action';
 end if;
 update bcc_orders set state=new_state,data=d||jsonb_build_object('shipneer',sn) where id=p_id;
 return jsonb_build_object('ok',true,'state',new_state,'status',d->>'tracking_status','events',coalesce(d->'tracking_events','[]'::jsonb));
end $$;
revoke all on function public.bcc_ship_action(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.bcc_ship_action(text,text,text,jsonb) to service_role;
commit;

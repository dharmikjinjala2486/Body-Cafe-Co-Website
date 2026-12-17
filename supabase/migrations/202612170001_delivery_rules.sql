-- 17 Dec 2026: delivery charges follow the owner's "Shipping and COD rules for website checkout". An order carries ONE
-- delivery charge (data.shipping), decided by its value, payment method and speed:
--   prepaid, standard   fee (85) below free_from (1,000), else free
--   cash on delivery    cod_fee (130), a single charge; refused above cod_max (2,500)
--   prepaid, quick      quick_fee (170) below free_from, else quick_fee_free (85); only for pincodes in quick_pins
--   quick + COD         refused
-- The figures are admin settings: the bcc_settings row 'delivery' (bcc_delivery_rules reads it over the defaults,
-- bcc_delivery_rules_set saves it). New orders no longer carry cod_fee or fast_fee; a quick order keeps speed='fast'.
-- bcc_checkout keeps its seven arguments. Apply this BEFORE deploying the operations function of the same date.
begin;
insert into public.bcc_settings(id,data) values('delivery','{"free_from":1000,"fee":85,"cod_fee":130,"cod_max":2500,"quick_fee":170,"quick_fee_free":85,"quick_pins":[]}') on conflict do nothing;

-- The rules in force: the stored row over the defaults, so a missing key never breaks checkout.
create or replace function public.bcc_delivery_rules() returns jsonb language sql stable set search_path=public as $$
 select '{"free_from":1000,"fee":85,"cod_fee":130,"cod_max":2500,"quick_fee":170,"quick_fee_free":85,"quick_pins":[]}'::jsonb||coalesce((select data from bcc_settings where id='delivery'),'{}'::jsonb)
$$;
revoke all on function public.bcc_delivery_rules() from public,anon,authenticated;
grant execute on function public.bcc_delivery_rules() to service_role;

-- The admin's Settings > Delivery charges form. Only the operations function may call it (service_role), after it has
-- checked the admin session and the values, as with bcc_ship_action; the values are checked again here.
create or replace function public.bcc_delivery_rules_set(p_actor text,p_data jsonb) returns jsonb language plpgsql set search_path=public as $$
declare k text; rules jsonb='{}'; pins jsonb=coalesce(p_data->'quick_pins','[]'::jsonb);
begin
 if length(trim(coalesce(p_data->>'remarks','')))<5 then raise exception 'Explain the change'; end if;
 foreach k in array array['free_from','fee','cod_fee','cod_max','quick_fee','quick_fee_free'] loop
  if jsonb_typeof(p_data->k)!='number' or (p_data->>k) !~ '^[0-9]{1,6}$' or (p_data->>k)::integer>100000 then raise exception 'Invalid delivery amount'; end if;
  rules=rules||jsonb_build_object(k,(p_data->>k)::integer);
 end loop;
 if jsonb_typeof(pins)!='array' or jsonb_array_length(pins)>5000 or exists(select 1 from jsonb_array_elements(pins) x where jsonb_typeof(x)!='string' or (x#>>'{}') !~ '^[1-9][0-9]{5}$') then raise exception 'Invalid quick-delivery pincode list'; end if;
 rules=rules||jsonb_build_object('quick_pins',pins);
 insert into bcc_settings(id,data) values('delivery',rules) on conflict(id) do update set data=excluded.data;
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.bcc_delivery_rules_set(text,jsonb) from public,anon,authenticated;
grant execute on function public.bcc_delivery_rules_set(text,jsonb) to service_role;

create or replace function public.bcc_checkout(p_user text,p_key text,p_items jsonb,p_contact jsonb,p_discount text default '',p_method text default 'prepaid',p_speed text default 'standard') returns jsonb language plpgsql set search_path=public as $$
declare now_s bigint=extract(epoch from now())::bigint; oid text; existing bcc_orders; item jsonb; prod bcc_products; bat bcc_batches; qty integer; remaining integer; take integer; subtotal integer=0; pack_saving integer=0; line_pack integer; pct integer; discount integer=0; shipping integer; lines jsonb='[]'; payload jsonb; cod boolean=(p_method='cod'); fast boolean=(p_speed='fast'); rules jsonb=bcc_delivery_rules(); net integer; total integer; first_state text;
begin
 if p_user is null or length(p_user)<8 or p_key is null or p_key !~ '^[A-Za-z0-9-]{8,100}$' then raise exception 'Invalid checkout identity'; end if;
 -- Serialise retries of the same checkout before any stock is changed.
 perform pg_advisory_xact_lock(hashtextextended(p_user||':'||p_key,0));
 select * into existing from bcc_orders where user_id=p_user and request_key=p_key;
 if found then return existing.data||jsonb_build_object('id',existing.id,'state',existing.state,'idempotent',true); end if;
 if not coalesce((select (data->>'checkout_enabled')::boolean from bcc_settings where id='flags'),false) then raise exception 'Checkout is paused'; end if;
 if p_method not in ('prepaid','cod') then raise exception 'Invalid payment method'; end if;
 if p_speed not in ('standard','fast') then raise exception 'Invalid delivery speed'; end if;
 if fast and cod then raise exception 'Quick delivery is prepaid only'; end if;
 if fast and not (rules->'quick_pins') ? coalesce(p_contact->>'pincode','') then raise exception 'Quick delivery unavailable'; end if;
 if cod then
  -- cod_enabled is on unless the flags row says false.
  if not coalesce((select (data->>'cod_enabled')::boolean from bcc_settings where id='flags'),true) then raise exception 'Cash on delivery is paused'; end if;
  -- A COD order takes stock with no money behind it, so one mobile number may have two on the way at a time.
  perform pg_advisory_xact_lock(hashtextextended('cod:'||coalesce(p_contact->>'mobile',''),0));
  if (select count(*) from bcc_orders where state in ('paid','packing','shipped') and data->>'method'='cod' and data->'contact'->>'mobile'=p_contact->>'mobile')>=2 then raise exception 'Too many cash on delivery orders'; end if;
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
 -- One delivery charge, from the order net (products after savings and discounts), the payment method and the speed.
 net=subtotal-pack_saving-discount;
 if cod and net>(rules->>'cod_max')::integer then raise exception 'Cash on delivery limit'; end if;
 shipping=case when cod then (rules->>'cod_fee')::integer
  when fast then case when net>=(rules->>'free_from')::integer then (rules->>'quick_fee_free')::integer else (rules->>'quick_fee')::integer end
  else case when net>=(rules->>'free_from')::integer then 0 else (rules->>'fee')::integer end end;
 oid='BCC-'||upper(substr(replace(gen_random_uuid()::text,'-',''),1,8));
 total=net+shipping;
 first_state=case when cod then 'paid' else 'pending' end;
 payload=jsonb_build_object('id',oid,'items',lines,'contact',p_contact,'subtotal',subtotal,'pack_saving',pack_saving,'discount',discount,'shipping',shipping,'total',total,'method',p_method,'history',jsonb_build_array(jsonb_build_object('state',first_state,'at',now_s,'note',case when cod then 'Order confirmed. Pay ₹'||trim(to_char(total,'FM99,99,99,990'))||' to the courier on delivery.' else 'Stock reserved; payment pending.' end)),'preview',true);
 if fast then payload=payload||jsonb_build_object('speed','fast'); end if;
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
revoke all on function public.bcc_checkout(text,text,jsonb,jsonb,text,text,text) from public,anon,authenticated;
grant execute on function public.bcc_checkout(text,text,jsonb,jsonb,text,text,text) to service_role;
commit;

import {sanitiseImage} from './media.js';
import {chatMessages,chatStream,CHAT_LIMITS} from './chat.js';
import {razorpay,RZP_ID} from './razorpay.js';
import {msg91} from './msg91.js';
import {shipneer,shiprocket,isRocket,defaultParcel,SHIP_ACTIONS,cleanParcel,orderPayload,deliveryDays,shareDays,courierDays,codSplit,isCod,isFast,isAir,deliveryRules,cleanRules,publicRules,deliveryCharge,quickFor,stateName,SMALL_BOX,BASE_GRAMS,GRAMS_PER_UNIT,CHECK_TTL,CHECK_LIMIT,TRACK_EVERY} from './shipping.js';
/* Hosted API migration. Service credentials stay in the function environment. */
export class ApiError extends Error { constructor(message,status=400,extra){super(message);this.status=status;this.extra=extra||null;} }
const now=()=>Math.floor(Date.now()/1000), hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(16)));
const clean=(x,n=6000)=>{if(typeof x!=='string'||x.length>n)throw new ApiError('Check the text field.');return x.trim();};
const publicRecord=x=>Object.fromEntries(Object.entries(x).filter(([k])=>!['internal','internal_notes','shipneer'].includes(k)));
export function allocate(amount,weights){let total=weights.reduce((a,b)=>a+b,0);if(!weights.length)return [];if(!total)return [amount,...weights.slice(1).map(()=>0)];let out=weights.map(w=>Math.floor(amount*w/total)),left=amount-out.reduce((a,b)=>a+b,0);let indexes=weights.map((w,i)=>({i,r:amount*w%total})).sort((a,b)=>b.r-a.r||a.i-b.i);for(let k=0;k<left;k++)out[indexes[k].i]++;return out;}
export function salesReport(orders,payments,query){
 const today=new Date(Date.now()+19800000).toISOString().slice(0,10),end=query.get('to')||today,start=query.get('from')||new Date(Date.parse(today)-29*86400000).toISOString().slice(0,10),group=query.get('group')||'day',pid=query.get('product')||'';
 const valid=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(Date.parse(d)).toISOString().slice(0,10)===d;
 if(!valid(start)||!valid(end)||start>end||(Date.parse(end)-Date.parse(start))/86400000>3660||!['day','week','month'].includes(group))throw new ApiError('Choose a valid sales date range and grouping.');
 const date=t=>new Date(t*1000+19800000).toISOString().slice(0,10),period=d=>group==='month'?d.slice(0,7)+'-01':group==='week'?new Date(Date.parse(d)-((new Date(d).getUTCDay()+6)%7)*86400000).toISOString().slice(0,10):d;
 const blank=()=>({orders:0,units:0,gross_sales:0,discounts:0,shipping:0,refunds:0,net_sales:0,refunded_units:0}),totals=blank(),buckets=new Map(),products=new Map(),all=new Set();
 for(let t=Date.parse(start);t<=Date.parse(end);t+=86400000){let p=period(new Date(t).toISOString().slice(0,10));if(!buckets.has(p))buckets.set(p,{period:p,label:group==='month'?p.slice(0,7):p,...blank(),ids:new Set()});}
 for(const pay of payments){if(!pay.captured)continue;let order=orders.find(o=>o.id===pay.order_id);if(!order)continue;let d=order.data||order,lines=d.items||[],weights=lines.map(i=>i.unit_price*i.quantity),disc=allocate(d.discount||0,weights).map((x,i)=>x+(lines[i].pack_saving||0)),ship=allocate((d.shipping||0)+(d.cod_fee||0)+(d.fast_fee||0),weights),paid=weights.map((w,i)=>w-disc[i]+ship[i]),refund=allocate(pay.status==='refunded_preview'?pay.amount:0,paid),captureDate=date(pay.captured),refundDate=pay.refunded?date(pay.refunded):null;
  lines.forEach((line,i)=>{if(pid&&line.id!==pid)return;const capturedIn=start<=captureDate&&captureDate<=end,refundedIn=refundDate&&start<=refundDate&&refundDate<=end;if(!capturedIn&&!refundedIn)return;let product=products.get(line.id);if(!product){product={id:line.id,name:line.name,...blank()};products.set(line.id,product);}if(capturedIn){let bucket=buckets.get(period(captureDate));bucket.ids.add(order.id);all.add(order.id);let delta={units:line.quantity,gross_sales:weights[i],discounts:disc[i],shipping:ship[i],net_sales:paid[i]};for(let target of [bucket,product,totals])for(let [k,v]of Object.entries(delta))target[k]+=v;}if(refundedIn){let bucket=buckets.get(period(refundDate));for(let target of[bucket,product,totals]){target.refunds+=refund[i];target.net_sales-=refund[i];target.refunded_units+=line.quantity;}}});
 }
 totals.orders=all.size;const periods=[...buckets.values()].map(({ids,...b})=>({...b,orders:ids.size}));return {group,from:start,to:end,product:pid,timezone:'Asia/Kolkata',totals,periods,products:[...products.values()].sort((a,b)=>b.net_sales-a.net_sales),definition:'Captured sales; refunds on refund date. Net includes shipping. Weeks start Monday.'};
}
const limits={name:160,subtitle:300,description:6000,ingredients:4000,directions:3000,warnings:3000,storage:1500,allergens:1500,pack_size:160,format:100,category:100,sku:80,color:7,seo_title:160,seo_description:320,purpose:1500,ingredient_note:4000};
for(const key of ['amount_per_serving','serving_size','servings_per_pack','other_ingredients','flavour_sweeteners','nutrition_information','dietary_suitability','manufacturer_details','ingredient_sourcing','manufacturer','testing_performed','supporting_documents','certifications','preparation','age_guidance','suitability','rear_label_note','label_checklist','ingredient_checks'])limits[key]=3000;

const eLimits={headline:300,detail_title:300,segment_name:160,segment_description:3000,product_intro:6000,form_description:3000,why_this_form:6000,product_story:10000,quality_summary:6000,quality_note:3000,keep_in_mind:3000,home_highlight:100,directions_tag:3000,customer_care:3000,pack_printed:3000,
 // Part 2 · Content Focus product page copy (16 Nov 2026); keep in step with app/product_content.py.
 cf_claim:300,cf_facts:600,cf_headline:300,cf_support:3000,cf_ingredient:3000,cf_form:3000,cf_amount:3000,cf_decision:3000,cf_points:3000};
export function validateProductContent(p){
 for(const [k,n] of Object.entries(eLimits)) if(k in p)p[k]=clean(p[k],n);
 if((p.home_highlight||'').split(/\s+/).filter(Boolean).length>4)throw new ApiError('Use at most four words for the homepage highlight.');
 const object=(v,fields)=>{if(!v||typeof v!=='object'||Array.isArray(v))throw new ApiError('Check the product label fields.');return Object.fromEntries(Object.entries(fields).map(([k,n])=>[k,clean(v[k]??'',n)]));};
 const strings=(v,n,max)=>{if(!Array.isArray(v)||v.length>n)throw new ApiError('Too many product label entries.');return v.map(x=>clean(x,max));};
 if('label_front'in p)p.label_front=object(p.label_front,Object.fromEntries(['category','descriptor','claim','mark','barcode'].map(k=>[k,1000])));
 if('label_timing'in p)p.label_timing=object(p.label_timing,{morning:300,noon:300,night:300});
 if('label_badges'in p)p.label_badges=strings(p.label_badges,20,300);
 if('supplement_facts'in p){const sf=p.supplement_facts;if(!sf||!Array.isArray(sf.rows)||sf.rows.length>40)throw new ApiError('Use up to 40 supplement fact rows.');
  p.supplement_facts={serving:clean(sf.serving??'',300),notes:strings(sf.notes??[],20,1000),rows:sf.rows.map(r=>{const out=object(r,{name:300,amount:160,rda:160});if(!out.name||!out.amount)throw new ApiError('Complete each supplement fact name and amount.');if(![0,1,2].includes(r.level??0)||typeof(r.active??false)!=='boolean')throw new ApiError('Check supplement fact row settings.');return {...out,level:r.level??0,active:r.active??false};})};
 }
 return p;
}

export function validateProduct(p){
 if(!p||typeof p!=='object'||Array.isArray(p)||!/^([a-z0-9][a-z0-9-]{1,99})$/.test(p.id||''))throw new ApiError('Check the product details.');
 for(let[k,n]of Object.entries(limits))if(k in p)p[k]=clean(p[k],n);
 if(!p.name||!p.sku||!Number.isInteger(p.price)||p.price<0||p.price>1000000||!/^#[0-9a-fA-F]{6}$/.test(p.color))throw new ApiError('Complete name, SKU, price and colour.');
 if(!Array.isArray(p.gallery)||p.gallery.length>30)throw new ApiError('Use up to 30 images.');
 for(let g of p.gallery){if(!/^\/(api\/catalog-media\/CM-[a-f0-9]{16}|web\/media\/[A-Za-z0-9_./-]+\.(webp|png|jpe?g)|concepts\/media\/[A-Za-z0-9_-]+\.webp)$/.test(g.src||'')||g.src.includes('..'))throw new ApiError('Use uploaded or existing website images.');for(const [k,n] of [['w',720],['h',1000]])if(k in g&&(!Number.isInteger(g[k])||g[k]<1||g[k]>12000))throw new ApiError('Check the product image dimensions.');g.alt=clean(g.alt||p.name,300);if(!g.alt||('visible'in g&&typeof g.visible!=='boolean'))throw new ApiError('Check image visibility and alt text.');for(let k of['label','caption'])if(k in g)g[k]=clean(g[k],600);}
 for(let key of['faqs','sources']){if(!(key in p))continue;if(!Array.isArray(p[key])||p[key].length>20)throw new ApiError('Use up to twenty entries.');for(let x of p[key]){if(key==='faqs'){x.question=clean(x.question,300);x.answer=clean(x.answer,3000);if(!x.question||!x.answer)throw new ApiError('Complete every question and answer.');}else{x.title=clean(x.title,600);x.url=clean(x.url,1000);if(!x.title||!/^https:\/\/[^\s<>"']+$/.test(x.url))throw new ApiError('Use a source title and HTTPS link.');}}}
 validateProductContent(p);
 if(p.related_product_ids&&(!Array.isArray(p.related_product_ids)||p.related_product_ids.length>6||p.related_product_ids.some(id=>typeof id!=='string'||!id)||new Set(p.related_product_ids).size!==p.related_product_ids.length||p.related_product_ids.includes(p.id)))throw new ApiError('Choose up to six distinct related products.');return p;
}
export function assessmentSummary(rows=[]){const n=rows.length,meets=rows.filter(r=>r.assessment==='meets').length,fails=rows.filter(r=>r.assessment==='does_not_meet').length,open=n-meets-fails;return {overall:!n?'none':fails?'does_not_meet':!open?'meets':meets?'partly_assessed':'not_assessed',total:n,meets,does_not_meet:fails,not_assessed:open};}
export function validateReport(raw){
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw new ApiError('Invalid report record.');
 const text=(v,n)=>v==null?'':clean(v,n),out={};
 for(let[k,n]of Object.entries({title:160,summary:1500,partial:600,change_note:600,lab_notes:1500,lab_report_no:100,lab_sample_ref:100,commissioned_by:160,formulation_version:160}))out[k]=text(raw[k],n);
 out.presentation={};for(let k of['show_documents','show_summary','show_results','show_lab','show_dates']){let value=raw.presentation?.[k]??(k==='show_documents'||k==='show_summary');if(typeof value!=='boolean')throw new ApiError('Choose which report sections are visible.');out.presentation[k]=value;}
 const date=v=>{v=text(v,10);if(v&&!/^\d{4}-\d{2}(-\d{2})?$/.test(v))throw new ApiError('Use a valid report date.');if(v&&(Number.isNaN(Date.parse(v.length===7?v+'-01':v))))throw new ApiError('Use a valid report date.');if(v&&new Date(v.length===7?v+'-01':v).toISOString().slice(0,v.length)!==v)throw new ApiError('Use a valid report date.');return v||null;};
 for(let k of['manufactured','expiry'])out[k]=date(raw[k]);
 out.dates={};for(let k of['sampled','received','tested_from','tested_to','issued'])out.dates[k]=date(raw.dates?.[k]);
 if(out.dates.tested_from&&out.dates.tested_to&&out.dates.tested_from>out.dates.tested_to||out.dates.sampled&&out.dates.issued&&out.dates.sampled>out.dates.issued)throw new ApiError('Check the report date order.');
 let lab=raw.lab||{},acc=lab.accreditation||{};out.lab={name:text(lab.name,160),address:text(lab.address,300),accreditation:{}};
 for(let[k,n]of Object.entries({body:160,certificate:80,scope:600,covers:30,verify_url:300}))out.lab.accreditation[k]=text(acc[k],n);
 for(let k of['valid_from','valid_to'])out.lab.accreditation[k]=date(acc[k]);
 if(acc.verify_url&&!/^https:\/\/[^\s<>"']+$/.test(acc.verify_url))throw new ApiError('Use an HTTPS laboratory verification link.');
 if(acc.certificate&&!acc.body)throw new ApiError('Name the accreditation body.');if(acc.covers&&!['all','some','none','unknown'].includes(acc.covers))throw new ApiError('Check the accreditation scope.');
 out.sample={type:text(raw.sample?.type,40),description:text(raw.sample?.description,300)};if(out.sample.type&&!['finished_product','raw_material','other'].includes(out.sample.type))throw new ApiError('Choose the tested material.');
 if(!Array.isArray(raw.results||[])||(raw.results||[]).length>120)throw new ApiError('Use up to 120 results.');out.results=[];
 for(let r of(raw.results||[])){let row={};for(let[k,n]of Object.entries({parameter:160,result:80,unit:40,spec:120,spec_source:160,method:160,ref:80,note:300,group:80}))row[k]=text(r[k],n);if(!Object.values(row).some(Boolean))continue;if(!row.parameter||!row.result)throw new ApiError('Every result needs a test and the reported result.');row.assessment=r.assessment||'not_assessed';if(!['meets','does_not_meet','not_assessed'].includes(row.assessment))throw new ApiError('Choose a valid assessment.');if(row.assessment!=='not_assessed'&&(!row.spec||!row.spec_source))throw new ApiError('An assessment needs its specification and source.');out.results.push(row);}
 return out;
}
export function createHandler(config){
 // config.origin is a comma-separated list of storefront origins; config.previewOrigin optionally matches branch previews.
 const origins=String(config.origin||'').split(',').map(x=>x.trim()).filter(Boolean);
 if(!config.url||!config.serviceKey||!origins.length||!origins.every(o=>/^https:\/\/[^/]+$/.test(o)))throw new Error('Hosted API configuration missing.');
 const allowedOrigin=o=>origins.includes(o)||!!(config.previewOrigin&&config.previewOrigin.test(o));
 const fetcher=config.fetch||fetch,base=config.url.replace(/\/$/,''),serviceHeaders={apikey:config.serviceKey,Authorization:'Bearer '+config.serviceKey,'Content-Type':'application/json'};
 async function remote(path,{method='GET',body,headers={}}={}){const r=await fetcher(base+path,{method,headers:{...serviceHeaders,...headers},body:body===undefined?undefined:JSON.stringify(body)});if(!r.ok){let e;try{e=await r.json();}catch{e={};}if(r.status>=500)throw new ApiError('The store service is temporarily unavailable.',503);throw new ApiError(e.message||e.msg||e.error_description||'That action could not be completed.',r.status===401||r.status===403?403:400);}return r.status===204?null:r.json();}
 const db=(table,query='',method='GET',body)=>remote('/rest/v1/bcc_'+table+'?'+query,{method,body,headers:method==='POST'?{Prefer:'return=representation'}:{}});
 const rpc=(name,body)=>remote('/rest/v1/rpc/bcc_'+name,{method:'POST',body});
 /* Reviews (17 Nov 2026), in step with app/server.py: a signed-in customer whose own order with this product was delivered may
    review it once. Every review waits for moderation (the admin's review action, bcc_admin_action), and a low rating is never a
    reason to reject. Photos are not taken here yet (review-media uploads are refused on the hosted site). */
 const reviewText=(x,n)=>String(x==null?'':x).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,'').trim().replace(/[ \t]+/g,' ').slice(0,n+1);
 const hasItem=(o,product)=>(o.data?.items||[]).some(i=>i.id===product);
 async function reviewEligibility(user,product){
  if(!(await catalog()).products.some(p=>p.id===product))throw new ApiError('Choose a product.');
  if(!String(user.id).startsWith('customer-'))return {state:'sign_in'};
  const own=(await db('reviews','user_id=eq.'+encodeURIComponent(user.id)+'&product=eq.'+encodeURIComponent(product)))[0];
  if(own)return {state:'already_reviewed',review_state:own.data.state,review_id:own.id};
  const orders=(await db('orders','user_id=eq.'+encodeURIComponent(user.id)+'&order=created.desc')).filter(o=>hasItem(o,product));
  const delivered=orders.find(o=>o.state==='delivered');if(delivered)return {state:'eligible',order_id:delivered.id};
  return {state:orders.some(o=>['pending','paid','packing','shipped'].includes(o.state))?'not_delivered':'no_purchase'};
 }
 // Shipneer and Shiprocket (shipping.js): courier prices, booking, labels and tracking for staff; a pincode check for shoppers.
 const fail=(m,status,extra)=>new ApiError(m,status,extra),ship=shipneer({key:config.shipneerKey,pickupId:config.shipneerPickupId||undefined,pickupPin:config.shipneerPickupPin||undefined,fetcher,fail,wait:config.wait});
 // Shiprocket sits beside Shipneer (9 Dec 2026): prices from both in one list; a booking whose reference starts sr: is Shiprocket's.
 const rocket=shiprocket({email:config.shiprocketEmail,password:config.shiprocketPassword,pickup:config.shiprocketPickup||undefined,pickupPin:config.shiprocketPickupPin||undefined,gst:config.shiprocketGst||'',fetcher,fail}),anyShip=ship.configured||rocket.configured,via=ref=>isRocket(ref)?rocket:ship;
 // Razorpay (razorpay.js): online payment. Only settle() marks an order paid, and only for a payment Razorpay confirms.
 // RAZORPAY_MODE "live" uses the live pair; anything else, the test pair. The webhook secret serves both.
 const payLive=String(config.razorpayMode||'').trim().toLowerCase()==='live';
 const pay=razorpay({key:payLive?config.razorpayLiveKey:config.razorpayKey,secret:payLive?config.razorpayLiveSecret:config.razorpaySecret,live:payLive,webhookSecret:config.razorpayWebhookSecret,fetcher,fail});
 const WEBHOOK={id:'razorpay-webhook',system:true}; // the webhook acts as the system, not as a customer
 // MSG91 (msg91.js): order messages, and Supabase Auth's text-message codes through the Send SMS hook (/hooks/send-sms).
 // Each order gets each event once: a claim is recorded on the order (data.notices) before anything is sent.
 const msg=msg91({...(config.msg91||{}),origin:config.publicOrigin||origins[0]},{fetcher});
 async function notifyOrder(id,event){
  if(!msg.configured)return;
  const find=async()=>(await db('orders','id=eq.'+encodeURIComponent(id)))[0],mark=async(o,v)=>db('orders','id=eq.'+encodeURIComponent(id),'PATCH',{data:{...o.data,notices:{...(o.data?.notices||{}),[event]:v}}});
  let o=await find();if(!o||o.data?.notices?.[event])return;
  if(event==='order_cancelled'&&o.data?.refund!=='pending_refund')return; // a cancelled order that was never paid gets no message
  await mark(o,{at:now(),sending:true});
  const result=await msg.deliver(event,id,o.data);
  o=await find();if(o)await mark(o,{at:now(),...result});
 }
 // Order messages never hold up or fail the request that caused them.
 async function later(p){p=p.catch(()=>{});if(globalThis.EdgeRuntime?.waitUntil)globalThis.EdgeRuntime.waitUntil(p);else await p;}
 async function payOrder(id,user){const o=(await db('orders','id=eq.'+id+'&user_id=eq.'+encodeURIComponent(user.id)))[0];if(!o)throw new ApiError('Order not found.',404);return o;}
 async function settle(id,user,ro,paymentId){
  const o=user.system?(await db('orders','id=eq.'+encodeURIComponent(id)))[0]:await payOrder(id,user);if(!o)throw new ApiError('Order not found.',404);
  if(o.state!=='pending'&&o.state!=='expired'&&o.state!=='cancelled')return {id,state:'paid',payment:'captured',idempotent:true};
  const record={razorpay:{order:ro.id,payment:paymentId,at:now()}},late=()=>new ApiError('Your payment went through, but the hold on your items had already ended. Contact us with order '+id+' and we’ll ship it or refund you in full.',409,{reason:'paid_after_hold'});
  // Already recorded for a person (by the page or the webhook): nothing new to write.
  if(o.state!=='pending'&&o.data?.payment_after_hold&&o.data?.razorpay?.payment===paymentId)throw late();
  try{await rpc('order_transition',{p_id:id,p_target:'paid',p_actor:user.id,p_note:'Razorpay payment '+(paymentId||ro.id),p_public_note:'Payment received.',p_tracking:record});await later(notifyOrder(id,'order_paid'));}
  catch(e){
   // Paid after the 15-minute hold ended: the money is with us but the stock went back. A person decides.
   await rpc('order_transition',{p_id:id,p_target:'note',p_actor:user.id,p_note:'Razorpay payment '+(paymentId||ro.id)+' arrived after the hold ended: ship or refund',p_public_note:'Payment received after the hold ended. We’ll be in touch.',p_tracking:{...record,payment_after_hold:true}}).catch(()=>{});
   throw late();}
  return {id,state:'paid',payment:'captured',message:'Payment received. Thank you.'};
 }
 async function payStart(id,user){
  await rpc('expire_holds',{p_now:now()});const o=await payOrder(id,user),total=o.data.total,contact=o.data.contact||{};
  if(['paid','packing','shipped','delivered'].includes(o.state))return {id,state:'paid',payment:'captured',idempotent:true};
  const known=String(o.data.rzp_order||''),ro=await pay.orderFor(id,total*100,known);
  // Remember which Razorpay order belongs to this order, so the next Pay reuses it at once. Only while it is still pending.
  if(ro.id!==known&&o.state==='pending')await db('orders','id=eq.'+id+'&state=eq.pending','PATCH',{data:{...o.data,rzp_order:ro.id}});
  if(ro.status==='paid')return settle(id,user,ro,await pay.paidPayment(ro.id));
  const left=o.created+900-now();
  if(o.state!=='pending')throw new ApiError('This payment reservation is no longer active. Start a new checkout.',409,{reason:'inactive'});
  if(left<60)throw new ApiError('The hold on your items is about to end. Start a new checkout so they stay reserved while you pay.',409,{reason:'inactive'});
  const mobile=String(contact.mobile||'').replace(/\D/g,'').slice(-10);
  return {id,state:'pending',payment:'pending',gateway:'razorpay',key:pay.key,rzp_order:ro.id,amount:total*100,currency:'INR',timeout:left-30,test:pay.test,prefill:{name:contact.name||'',contact:mobile.length===10?'+91'+mobile:'',email:contact.email||''}};
 }
 async function payVerify(id,user,data){
  const roId=String(data.razorpay_order_id||''),payId=String(data.razorpay_payment_id||'');
  if(!pay.configured)throw new ApiError('Online payment isn’t connected yet. Nothing was charged.',503);
  if(!RZP_ID.test(roId)||!RZP_ID.test(payId)||!await pay.signatureOk(roId,payId,data.razorpay_signature))throw new ApiError('We couldn’t confirm that payment. If money left your account, contact us with order '+id+'.',400,{reason:'signature'});
  const o=await payOrder(id,user),total=o.data.total,ro=await pay.call('GET','orders/'+roId);
  if(ro.receipt!==id||ro.amount!==total*100||ro.currency!=='INR')throw new ApiError('That payment doesn’t belong to this order. Contact us with order '+id+'.',400,{reason:'mismatch'});
  if(ro.status!=='paid'){
   // The order turns "paid" at capture, which can trail the callback by a moment. A signed payment that Razorpay
   // reports as authorised or captured against this order is a successful payment (integration step 5).
   const p=await pay.call('GET','payments/'+payId);
   if(p.order_id!==roId||p.amount!==total*100||!['authorized','captured'].includes(p.status))throw new ApiError('That payment didn’t complete. Nothing was confirmed; you can try again.',409,{reason:'not_paid'});
  }
  return settle(id,user,ro,payId);
 }
 /* Webhook (18 Nov 2026), in step with razorpay_webhook in app/razorpay.py: Razorpay's own server reports the payment, so
    a customer who pays and closes the page still gets a paid order. Signed with RAZORPAY_WEBHOOK_SECRET; the event's own
    figures are never trusted (the Razorpay order is read back, and must carry one of our order numbers and our total).
    Anything that is not a payment of ours answers 200, so Razorpay doesn't retry it; a failure answers 5xx and it does. */
 async function payWebhook(req){
  const out=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}}),ignore=why=>out({ok:true,ignored:why});
  try{
   if(!pay.webhookConfigured)return out({error:'The payment webhook isn’t set up. Add RAZORPAY_WEBHOOK_SECRET.'},503);
   const raw=await req.text();if(raw.length>1000000)return out({error:'Request too large.'},413);
   if(!await pay.webhookOk(raw,req.headers.get('X-Razorpay-Signature')))return out({error:'Signature not accepted.',reason:'signature'},400);
   let ev;try{ev=JSON.parse(raw);}catch{return out({error:'Invalid request.'},400);}
   if(!ev||typeof ev!=='object')return out({error:'Invalid request.'},400);
   const kind=String(ev.event||'');if(!['payment.captured','payment.authorized','order.paid'].includes(kind))return ignore(kind||'unknown');
   const entity=n=>{const e=ev.payload?.[n]?.entity;return e&&typeof e==='object'?e:{};},pe=entity('payment'),roId=String(pe.order_id||entity('order').id||'');let payId=String(pe.id||'');
   if(!RZP_ID.test(roId))return ignore('no_order');
   const ro=await pay.call('GET','orders/'+roId),id=String(ro.receipt||'');
   if(!/^BCC-[A-F0-9]{8}$/.test(id))return ignore('not_ours');
   const o=(await db('orders','id=eq.'+encodeURIComponent(id)))[0];if(!o)return ignore('unknown_order');
   const total=o.data.total;if(ro.amount!==total*100||ro.currency!=='INR')return ignore('mismatch');
   if(ro.status!=='paid'){
    if(!RZP_ID.test(payId))return ignore('not_paid');
    const p=await pay.call('GET','payments/'+payId);
    if(p.order_id!==roId||p.amount!==total*100||!['authorized','captured'].includes(p.status))return ignore('not_paid');
   }else if(!RZP_ID.test(payId))payId=await pay.paidPayment(roId);
   try{return out({ok:true,...await settle(id,WEBHOOK,ro,payId)});}
   catch(e){if(e instanceof ApiError&&e.extra?.reason==='paid_after_hold')return out({ok:true,id,state:'paid_after_hold'});throw e;}
  }catch(e){return out({error:e instanceof ApiError?e.message:'The webhook could not be processed.'},e instanceof ApiError&&e.status>=500?e.status:500);}
 }
 const shipAct=(actor,action,id,d={})=>rpc('ship_action',{p_actor:actor,p_action:action,p_id:id,p_data:d});
 // Booked parcels not checked in the last hour are checked when staff open the portal (the hosted API has no background clock).
 async function shipTick(){if(!anyShip)return 0;let done=0;for(const x of await shipAct('shipneer','due','',{every:TRACK_EVERY,limit:5})||[]){let t;try{t=await via(x.ordref).track(x.ordref,20000);}catch{continue;}const r=await shipAct('shipneer','track',x.id,{ordref:x.ordref,...t});if(r?.state==='delivered')await notifyOrder(x.id,'order_delivered').catch(()=>{});done++;}return done;}
 const signingKey=crypto.subtle.importKey('raw',new TextEncoder().encode(config.serviceKey),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
 const encode=x=>btoa(JSON.stringify(x)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'');
 async function seal(value){const part=encode(value);return part+'.'+hex(await crypto.subtle.sign('HMAC',await signingKey,new TextEncoder().encode(part)));}
 async function unseal(token){try{let[part,sig]=String(token||'').split('.'),bytes=new Uint8Array((sig.match(/../g)||[]).map(x=>parseInt(x,16)));if(!await crypto.subtle.verify('HMAC',await signingKey,bytes,new TextEncoder().encode(part)))return null;let value=JSON.parse(atob(part.replaceAll('-','+').replaceAll('_','/')));return value.expires>now()?value:null;}catch{return null;}}
 async function guestToken(cookies){const token=cookies.bcc_guest||'';try{let[part,sig]=token.split('.'),decoded=JSON.parse(atob(part.replaceAll('-','+').replaceAll('_','/'))),bytes=new Uint8Array((sig.match(/../g)||[]).map(x=>parseInt(x,16)));if(decoded.expires>now()&&/^guest-[a-f0-9]{32}$/.test(decoded.id)&&await crypto.subtle.verify('HMAC',await signingKey,bytes,new TextEncoder().encode(part)))return {id:decoded.id,token};}catch{}const data={id:'guest-'+random(),expires:now()+86400*30},part=encode(data);return{id:data.id,token:part+'.'+hex(await crypto.subtle.sign('HMAC',await signingKey,new TextEncoder().encode(part)))};}
 async function current(cookies,adminRoute){let guest=await guestToken(cookies),user={id:guest.id,name:'Guest',role:'customer',mobile:''},token=adminRoute?cookies.bcc_admin:cookies.bcc_customer,refreshed=null;
  if(!adminRoute&&token){let c=await unseal(token);token=null;
   if(c&&c.exp<now()+60){try{const r=await remote('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:c.refresh}});c={token:r.access_token,refresh:r.refresh_token,exp:now()+(r.expires_in||3600),expires:now()+2592000};refreshed=await seal(c);}catch{c=null;}}
   if(c)token=c.token;}
  if(token){try{const signed=adminRoute?await unseal(token):null;if(adminRoute&&!signed)throw new Error('Invalid administrator session');if(adminRoute)token=signed.token;let auth=await remote('/auth/v1/user',{headers:{Authorization:'Bearer '+token}});let admin=(await db('admin','auth_user_id=eq.'+encodeURIComponent(auth.id)))[0];if(adminRoute&&admin&&(admin.session_version||0)===signed.version)user={id:auth.id,name:'Store admin',role:'admin',mobile:''};else if(!adminRoute)user={id:'customer-'+auth.id,name:auth.user_metadata?.name||'Customer',role:'customer',mobile:auth.user_metadata?.mobile||auth.phone||'',email:auth.email||'',has_password:!!auth.user_metadata?.has_password};}catch{/* Expired or invalid token never grants access. */}}
  return {user,guest,csrf:cookies.bcc_csrf||random(),token,refreshed};
 }
 const rulesNow=async()=>deliveryRules((await db('settings','id=eq.delivery'))[0]?.data);
 async function catalog(privileged=false){const[products,batches,settings]=await Promise.all([db('products','order=id'),db('batches'),db('settings','id=eq.flags')]);return {products:products.filter(p=>privileged||p.data.published).map(row=>{let p={...row.data,id:row.id};p.stock=batches.filter(b=>b.product===p.id&&b.state==='released'&&b.proof&&b.expiry>now()).reduce((a,b)=>a+b.available,0);if(privileged){p.draft=row.draft;p.edit_version=row.version;}else p.gallery=(p.gallery||[]).filter(g=>g.visible!==false);return p;}),bundles:config.bundles||[],flags:settings[0]?.data||{},preview:true};}
 async function documents(rid){return (await db('media','kind=eq.report&report_id=eq.'+encodeURIComponent(rid))).map(m=>({id:m.id,...m.data,mime:m.mime,bytes:m.bytes,sha256:m.sha256,url:'/api/lots/documents/'+m.id}));}
 async function reportView(r,privileged=false){let rec=structuredClone(r.record),docs=await documents(r.id);if(!privileged){let p=rec.presentation||{};if(!p.show_summary){rec.summary='';rec.partial='';}if(!p.show_results)rec.results=[];if(!p.show_lab){rec.lab={};rec.lab_report_no='';rec.lab_sample_ref='';rec.commissioned_by='';rec.lab_notes='';rec.sample={};}if(!p.show_dates){rec.dates={};rec.manufactured=null;rec.expiry=null;}}return {...r,record:rec,assessment:assessmentSummary(rec.results||[]),documents:docs};}
 const EVENT_NAMES=['product_view','report_lookup','cart_add','checkout_start','consent_updated','review_start','question_start','pdp_view','pdp_section','pdp_scroll','pdp_gallery','pdp_pack','pdp_add','pdp_link'];
 // The last 30 days of analytics events, counted by name, page and detail, as app/server.py gives the admin.
 async function eventCounts(){const since=now()-30*86400,count={};for(let off=0;off<20000;off+=1000){const rows=await db('feedback','kind=eq.event&created=gt.'+since+'&select=data&order=created.desc&limit=1000&offset='+off);for(const r of rows){const d=r.data||{},k=JSON.stringify([d.name||'',d.page||null,d.detail||null]);count[k]=(count[k]||0)+1;}if(rows.length<1000)break;}return Object.entries(count).map(([k,c])=>{const[name,page,detail]=JSON.parse(k);return {name,page,detail,count:c};}).sort((a,b)=>b.count-a.count).slice(0,1000);}
 async function snapshot(){await rpc('expire_holds',{p_now:now()});const [cat,orders,payments,batches,reservations,cases,reviews,media,reports,movements,questions,testerNotes,soonRows]=await Promise.all([catalog(true),db('orders','order=created.desc'),db('payments'),db('batches'),db('reservations'),db('cases','order=created.desc'),db('reviews'),db('media'),db('lot_reports','order=version.desc'),db('stock_moves','order=created.desc,id.desc&limit=1000'),db('questions'),db('feedback','kind=eq.tester&order=created.desc&limit=500'),db('feedback','kind=eq.soon&order=created.desc&limit=5000')]);
  const decoded=orders.map(o=>({...o.data,id:o.id,user_id:o.user_id,state:o.state,created:o.created,payment:payments.find(p=>p.order_id===o.id)?.status||'pending',allocations:reservations.filter(r=>r.order_id===o.id)}));
  const summary={on_hand:0,available:0,reserved:0,quarantined:0,damaged:0,expired:0,low_stock_batches:0,expiring_batches:0};
  for(let b of batches){b.meta={damaged:0,returned_pending:0,low_stock_threshold:5,...b.meta};let allocations=reservations.filter(r=>r.batch===b.id);b.held=allocations.filter(r=>r.state==='held').reduce((a,r)=>a+r.quantity,0);b.committed=allocations.filter(r=>r.state==='consumed'&&['paid','packing'].includes(orders.find(o=>o.id===r.order_id)?.state)).reduce((a,r)=>a+r.quantity,0);b.reserved=b.held+b.committed;b.damaged=b.meta.damaged;b.on_hand=b.available+b.reserved+b.damaged+b.meta.returned_pending;b.expired=b.expiry<=now()?b.on_hand:0;b.sellable=b.state==='released'&&b.proof&&!b.expired?b.available:0;b.quarantined=b.state==='quarantined'&&!b.expired?b.available+b.reserved:0;b.low_stock=b.state==='released'&&!b.expired&&b.sellable<=b.meta.low_stock_threshold;b.expiring_soon=b.expiry>now()&&b.expiry<=now()+60*86400;b.sold=allocations.filter(r=>r.state==='consumed').reduce((a,r)=>a+r.quantity,0);for(let k of['on_hand','reserved','quarantined','damaged','expired'])summary[k]+=b[k];summary.available+=b.sellable;summary.low_stock_batches+=Number(b.low_stock);summary.expiring_batches+=Number(b.expiring_soon);}
  return {soon_signups:soonRows.map(r=>({email:String(r.data?.email||''),created:r.created})),tester_notes:testerNotes.map(r=>({status:'open',...r.data,id:r.target,created:r.created})),products:cat.products,flags:cat.flags,orders:decoded,payments,batches,inventory_summary:summary,cases:cases.map(c=>({...c.data,id:c.id,user_id:c.user_id,created:c.created})),reviews:reviews.map(r=>({...r.data,id:r.id,user_id:r.user_id,product:r.product,order_id:r.order_id})),review_media:media.filter(m=>m.kind==='review').map(m=>({...m,...m.data})),review_reports:[],events:await eventCounts(),addresses:[],lot_reports:await Promise.all(reports.map(r=>reportView(r,true))),movements,questions,sales:salesReport(orders,payments,new URLSearchParams()),help_feedback:[],learn_feedback:[],integrations:['Payments','Shipping','Email & messaging','Amazon'].map(name=>name==='Shipping'&&anyShip?{id:'shipping',name,state:'connected',providers:[ship.configured&&'Shipneer',rocket.configured&&'Shiprocket'].filter(Boolean),description:[ship.configured&&'Shipneer',rocket.configured&&'Shiprocket'].filter(Boolean).join(' and ')+': on each paid order, get courier prices, choose one and book. Print the label from the order; tracking is checked about once an hour while the portal is in use, and delivered orders close themselves.'}:{id:name.toLowerCase(),name,state:'not_connected',description:name==='Shipping'?'Manual tracking can be recorded. Add SHIPNEER_API_KEY, or SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD, to the function secrets to book couriers.':'Provider credentials and a verified integration are required.'})};
 }
 async function lotLookup(product,entered){let cat=await catalog();if(!cat.products.some(p=>p.id===product))throw new ApiError('Choose a product.');let lot=entered.trim().toUpperCase();if(!lot||lot.length>40||!/^[\x21-\x7e ]+$/.test(lot))throw new ApiError('Enter the lot number printed on your pack.');let batches=await db('batches'),b=batches.find(b=>b.id.toUpperCase()===lot),baseResult={entered,searched:lot,changed:entered!==lot,product,lot,url:'/reports/'+product+'/'+encodeURIComponent(lot),demo:lot.startsWith('DEMO-')};if(!b)return {...baseResult,state:'not_found'};if(b.product!==product)return {...baseResult,state:'other_product',other_products:[b.product]};let records=await db('lot_reports','product=eq.'+encodeURIComponent(product)+'&lot=eq.'+encodeURIComponent(b.id)+'&state=in.(published,superseded,withdrawn)&order=version.desc'),current=records.find(r=>r.state==='published'),withdrawn=records.find(r=>r.state==='withdrawn'&&r.published);return {...baseResult,state:'match',availability:current?'published':withdrawn?'withdrawn':'unavailable',current:current?await reportView(current):null,history:records.filter(r=>r.published).map(r=>({id:r.id,version:r.version,state:r.state,published:r.published,superseded:r.superseded,withdrawn:r.withdrawn,withdrawn_reason:r.withdrawn_reason,change_note:r.record.change_note})),notices:[],manufactured:b.meta.manufactured||null,expiry:b.expiry,lab_document_connected:!!current};}
 // Pack saving (owner, 4 Nov 2026): on one product line, 2 bottles save 5% and 3 or more save 10%, rounded to the rupee. Same rule as web/packs-e.js.
 function packPct(q){return q>=3?10:q===2?5:0;}
 function packSaving(price,q){return Math.round(price*q*packPct(q)/100);}
 const codOff=/^(off|false|0|no)$/i.test(String(config.codEnabled||''));
 async function placeOrder(data,user){
  const text=(x,min,max,msg)=>{if(typeof x!=='string')throw new ApiError(msg);x=x.trim();if(x.length<min||x.length>max)throw new ApiError(msg);return x;};
  if(data.adult!==true)throw new ApiError('Confirm that the purchaser is 18 or older.');
  // Cash on delivery (rules of 17 Dec 2026): one charge, collected by the courier with the order total; not offered above cod_max.
  const method=data.method||'prepaid',cod=method==='cod';
  if(!['prepaid','cod'].includes(method))throw new ApiError('Choose online payment or cash on delivery.');
  // COD_ENABLED=off (a function secret) pauses cash on delivery on the hosted site; the admin switch does it locally.
  if(cod&&codOff)throw new ApiError('Cash on delivery is paused for now. Choose online payment.',409,{field:'method'});
  // Quick delivery (rules of 17 Dec 2026): prepaid only, for the pincodes on the quick-delivery list; its charge replaces the standard one. Stored as speed 'fast'; staff book an air courier.
  const speed=data.speed||'standard',fast=speed==='fast';
  if(!['standard','fast'].includes(speed))throw new ApiError('Choose standard or quick delivery.');
  if(fast&&cod)throw new ApiError('Quick delivery is available on prepaid orders.',409,{field:'speed'});
  const c=data.contact&&typeof data.contact==='object'?data.contact:{};
  const contact={name:text(c.name,2,120,'Enter your full name.'),mobile:String(c.mobile||'').replace(/\D/g,''),email:typeof c.email==='string'?c.email.trim():'',whatsapp_updates:c.whatsapp_updates===true,
   address:text(c.address,5,300,'Enter your full delivery address.'),city:text(c.city,2,80,'Enter your city.'),state:stateName(text(c.state,2,80,'Enter your state.'),(m,st,extra)=>new ApiError(m,st,extra)),pincode:String(c.pincode||'').trim()};
  if(!/^[6-9][0-9]{9}$/.test(contact.mobile))throw new ApiError('Enter a valid 10-digit mobile number.');
  if(!/^[1-9][0-9]{5}$/.test(contact.pincode))throw new ApiError('Enter a valid 6-digit pincode.');
  if(contact.email&&(contact.email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)))throw new ApiError('Enter a valid email address, or leave it blank.');
  const gstin=String(data.gstin||'').trim().toUpperCase(),legal=String(data.legal_name||'').trim();
  if(gstin&&(!/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(gstin)||legal.length<2||legal.length>200))throw new ApiError('Enter a valid GSTIN and legal name, or leave both blank.');
  if(gstin){contact.gstin=gstin;contact.legal_name=legal;}
  contact.email_consent=data.email_consent===true;contact.whatsapp_consent=data.whatsapp_consent===true;
  const key=String(data.idempotency_key||'');if(!/^[A-Za-z0-9-]{8,100}$/.test(key))throw new ApiError('Refresh the page and retry.');
  if(!Array.isArray(data.items)||!data.items.length||data.items.length>30)throw new ApiError('Your bag is empty.');
  const merged=new Map();for(const it of data.items){if(!it||typeof it.id!=='string'||!Number.isInteger(it.quantity)||it.quantity<1||it.quantity>10)throw new ApiError('Choose a quantity between 1 and 10.');merged.set(it.id,(merged.get(it.id)||0)+it.quantity);}
  if([...merged.values()].some(q=>q>10))throw new ApiError('You can order up to 10 of each product.');
  const items=[...merged].map(([id,quantity])=>({id,quantity})),discount=String(data.discount||'').trim().toUpperCase();
  // The bag must be what the customer reviewed: same stock and prices, and (when sent) the same total.
  const q=await quote({items,discount});
  if(q.lines.some(l=>l.status!=='ok'))throw new ApiError('Your bag changed: an item is no longer available in that quantity. Review your bag and try again.',409);
  if(q.discount_error)throw new ApiError(q.discount_error);
  // One delivery charge, from the order value, the payment method and the speed (deliveryCharge in shipping.js; bcc_checkout works out the same).
  const rules=q.rules;
  if(fast&&!quickFor(contact.pincode,rules))throw new ApiError('Quick delivery isn’t available for this pincode. Choose standard delivery.',409,{field:'speed'});
  if(cod&&q.value>rules.cod_max)throw new ApiError('Cash on delivery is available on orders up to ₹'+rules.cod_max.toLocaleString('en-IN')+'. Please pay online.',409,{field:'method'});
  if(Number.isInteger(data.expected_total)&&data.expected_total!==q.value+deliveryCharge(q.value,cod,fast,rules))throw new ApiError('Prices in your bag changed. Review the new total and try again.',409);
  // COD only where a connected courier collects cash. A service that can't be reached doesn't block the order: the courier list at booking is the final word.
  if(cod&&anyShip){let list=null;try{list=ship.configured?await ship.rates(contact.pincode,BASE_GRAMS+GRAMS_PER_UNIT,SMALL_BOX,1000,cod):await rocket.rates(contact.pincode,{weight_g:BASE_GRAMS+GRAMS_PER_UNIT,...SMALL_BOX},1000,15000,cod);}catch(e){if(e instanceof ApiError&&/destination_pin|pincode/i.test(e.message))list=[];}
   if(cod&&list&&!list.length)throw new ApiError('Cash on delivery isn’t available for this pincode. Choose online payment.',409,{field:'method'});
  }
  // p_method is sent only for COD and p_speed only for fast delivery, so an ordinary checkout also works on a database without their migrations.
  try{return await rpc('checkout',{p_user:user.id,p_key:key,p_items:items,p_contact:contact,p_discount:discount,...(cod?{p_method:'cod'}:{}),...(fast?{p_speed:'fast'}:{})});}
  catch(e){const m=String(e.message||'');
   if(/Cash on delivery is paused/i.test(m))throw new ApiError('Cash on delivery is paused for now. Choose online payment.',409,{field:'method'});
   if(/Too many cash on delivery/i.test(m))throw new ApiError('You already have cash on delivery orders on the way. Pay online for this one, or wait until one is delivered.',409,{field:'method'});
   if(/Quick delivery/i.test(m))throw new ApiError('Quick delivery isn’t available for this order. Choose standard delivery.',409,{field:'speed'});
   if(/Cash on delivery limit/i.test(m))throw new ApiError('Cash on delivery is available on orders up to ₹'+rules.cod_max.toLocaleString('en-IN')+'. Please pay online.',409,{field:'method'});
   if(fast&&/bcc_checkout|function .* does not exist|PGRST202/i.test(m))throw new ApiError('Quick delivery isn’t available yet. Choose standard delivery.',409,{field:'speed'});
   if(cod&&/bcc_checkout|function .* does not exist|PGRST202/i.test(m))throw new ApiError('Cash on delivery isn’t available yet. Choose online payment.',409,{field:'method'});
   if(/paused/i.test(m))throw new ApiError('Checkout is paused for a moment. Your bag is saved.',409);
   if(/Not enough released stock/i.test(m))throw new ApiError('One of your items just sold out. Review your bag and try again.',409);
   if(/Product unavailable|price unavailable/i.test(m))throw new ApiError('One of your items isn’t available right now. Review your bag and try again.',409);
   if(/Discount unavailable/i.test(m))throw new ApiError('This code is unavailable.');
   throw e;}
 }
 async function quote(data){let [cat,rules]=await Promise.all([catalog(),rulesNow()]),items=data.items;if(!Array.isArray(items)||items.length>30)throw new ApiError('Invalid bag.');let seen=new Set(),changes=[];let lines=items.map(it=>{if(seen.has(it.id)||!Number.isInteger(it.quantity)||it.quantity<1||it.quantity>99)throw new ApiError('Invalid bag quantity.');seen.add(it.id);let p=cat.products.find(x=>x.id===it.id),max=p?Math.min(10,p.stock):0,q=Math.min(it.quantity,max),status=!p?'unknown':!max?'unavailable':it.quantity>max?'reduced':'ok',priceChanged=Number.isInteger(it.price)&&p&&it.price!==p.price;if(status!=='ok')changes.push({id:it.id,kind:status,from:it.quantity,to:q});if(priceChanged)changes.push({id:it.id,kind:'price',from:it.price,to:p.price});return {id:it.id,name:p?.name||null,quantity:it.quantity,payable_quantity:q,status,available:p?.stock||0,max,limit:10,unit_price:p?.price??null,line_total:(p?.price||0)*q,pack_pct:packPct(q),pack_saving:packSaving(p?.price||0,q),price_changed:!!priceChanged,seen_price:it.price??null,color:p?.color};});let subtotal=lines.reduce((a,l)=>a+l.line_total,0),pack_saving=lines.reduce((a,l)=>a+l.pack_saving,0),code=String(data.discount||'').trim().toUpperCase(),discount=code==='PREVIEW10'?Math.floor((subtotal-pack_saving+5)/10):0,value=subtotal-pack_saving-discount,shipping=subtotal===0?0:deliveryCharge(value,false,false,rules),short=rules.free_from-value,rs=n=>'₹'+n.toLocaleString('en-IN');const out={value,delivery:publicRules(rules),lines,changes,subtotal,pack_saving,discount,discount_applied:discount?{code,label:'Sample 10% discount'}:null,discount_error:code&&code!=='PREVIEW10'?'This code is unavailable.':'',shipping,shipping_rule:{fee:rules.fee,free_from:rules.free_from,note:value&&short>0?'Add '+rs(short)+' more for free shipping.':'Free on prepaid orders of '+rs(rules.free_from)+' and above.'},tax_note:'Prices are MRP, inclusive of all taxes.',total:subtotal-pack_saving-discount+shipping,ready:!!cat.flags.checkout_enabled&&lines.length>0&&lines.every(l=>l.status==='ok'&&!l.price_changed),sample:true};Object.defineProperty(out,'rules',{value:rules});return out;}
 async function getMedia(id,kind,user){let m=(await db('media','id=eq.'+encodeURIComponent(id)))[0];if(!m||m.kind!==kind)throw new ApiError('File not found.',404);let allowed=user.role==='admin';if(kind==='catalog'){let cat=await catalog();allowed||=cat.products.some(p=>(p.gallery||[]).some(g=>g.src==='/api/catalog-media/'+id));}else if(kind==='report'){let report=(await db('lot_reports','id=eq.'+encodeURIComponent(m.report_id)))[0];allowed||=report&&['published','superseded'].includes(report.state);}else {allowed||=m.owner_id===user.id;if(kind==='review'&&m.data.state==='approved'&&m.data.review_id){const review=(await db('reviews','id=eq.'+encodeURIComponent(m.data.review_id)))[0];allowed||=review?.data.state==='published';}}if(!allowed)throw new ApiError('File not found.',404);let r=await fetcher(base+'/storage/v1/object/bcc-private/'+m.object_key,{headers:serviceHeaders});if(!r.ok)throw new ApiError('File not found.',404);let bytes=await r.arrayBuffer();if(hex(await crypto.subtle.digest('SHA-256',bytes))!==m.sha256)throw new ApiError('File integrity check failed.',409);return new Response(bytes,{headers:{'Content-Type':m.mime,'X-Content-Type-Options':'nosniff','Cache-Control':'private, no-store','Content-Security-Policy':"sandbox; default-src 'none'",'X-Document-SHA256':m.sha256}});}
 async function upload(req,path,query,user){
  const kind=path==='/admin/catalog-image'?'catalog':path==='/case-media'?'case':path==='/review-media'?'review':'report',pdf=path==='/admin-lot-document';
  if(['catalog','report'].includes(kind)&&user.role!=='admin')throw new ApiError('Admin access required.',403);
  if(kind==='review')throw new ApiError('Sign in and verify a delivered purchase before adding review photos.',403);
  if(Number(req.headers.get('Content-Length')||0)>(pdf?15:5)*1024*1024)throw new ApiError('The file exceeds the upload limit.',413);let raw=new Uint8Array(await req.arrayBuffer());if(!raw.length||raw.length>(pdf?15:5)*1024*1024)throw new ApiError('The file is empty or exceeds the upload limit.',413);
  let file;
  if(pdf){let text=new TextDecoder('latin1').decode(raw);if(!/^%PDF-1\.[0-9]/.test(text)||!text.slice(-2048).includes('%%EOF')||/\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia|Encrypt)\b/.test(text))throw new ApiError('Use an unencrypted PDF without active content.');file={bytes:raw,mime:'application/pdf',ext:'.pdf'};}
  else {try{file=sanitiseImage(raw);}catch(e){throw new ApiError(e.message,415);}}
  let reportId=null,title='',caption='';
  if(kind==='report'){reportId=query.get('report');let report=(await db('lot_reports','id=eq.'+encodeURIComponent(reportId||'')))[0];if(!report||report.state!=='draft')throw new ApiError('Choose a draft report.');title=clean(query.get('title')||'',160);caption=clean(query.get('caption')||'',600);if(title.length<3)throw new ApiError('Add a document title.');}
  const id=(kind==='catalog'?'CM-':kind==='report'?'DOC-':'IMG-')+random().slice(0,16),objectKey=kind+'/'+id+file.ext;
  const response=await fetcher(base+'/storage/v1/object/bcc-private/'+objectKey,{method:'POST',headers:{...serviceHeaders,'Content-Type':file.mime},body:file.bytes});if(!response.ok)throw new ApiError('The file could not be stored.',503);
  const meta={id,kind,object_key:objectKey,mime:file.mime,bytes:file.bytes.length,sha256:hex(await crypto.subtle.digest('SHA-256',file.bytes)),owner_id:user.id,report_id:reportId,created:now(),data:{title,caption,ext:file.ext,width:file.width,height:file.height,kind:query.get('kind')||'original',redacted:query.get('redacted')==='1',redaction_note:query.get('note')||'',state:kind==='case'?'case_uploaded':'uploaded'}};
  try{await db('media','','POST',meta);}catch(e){await fetcher(base+'/storage/v1/object/bcc-private',{method:'DELETE',headers:serviceHeaders,body:JSON.stringify({prefixes:[objectKey]})});throw e;}
  return kind==='catalog'?{src:'/api/catalog-media/'+id,alt:'Product image',w:file.width,h:file.height}:{id,mime:file.mime,bytes:file.bytes.length,width:file.width,height:file.height};
 }
 return async function handler(req){
  if(req.method==='POST'&&/\/razorpay\/webhook\/?$/.test(new URL(req.url).pathname))return payWebhook(req); // signed by Razorpay (razorpay.js)
  if(req.method==='POST'&&/\/hooks\/send-sms\/?$/.test(new URL(req.url).pathname))return msg.smsHook(req); // signed by Supabase Auth (msg91.js)
 let headers=new Headers({'Content-Type':'application/json','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});const cookie=(name,value,age=28800)=>headers.append('Set-Cookie',`${name}=${value}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${age}`),json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
  try{let u=new URL(req.url),start=u.pathname.indexOf('/api/'),path=start<0?u.pathname:u.pathname.slice(start+4),cookies=Object.fromEntries((req.headers.get('Cookie')||'').split(';').map(p=>p.trim().split('=')).filter(p=>p.length===2)),adminRoute=path.startsWith('/admin')||!!cookies.bcc_admin&&/^\/(catalog-media|lots\/documents|review-media)\//.test(path),s=await current(cookies,adminRoute),user=s.user;if(s.refreshed)cookie('bcc_customer',s.refreshed,2592000);
   if(cookies.bcc_guest!==s.guest.token)cookie('bcc_guest',s.guest.token,86400*30);if(!cookies.bcc_csrf)cookie('bcc_csrf',s.csrf);
   const mustAdmin=()=>{if(user.role!=='admin')throw new ApiError('An administrator session is required.',403);};
   if(req.method==='GET'){
    if(path==='/health')return json({ok:true,mode:'hosted-preview',release:config.release||'development'});
    if(path==='/session'||path==='/admin/session')return json({user,csrf:s.csrf,preview:true,...(path==='/admin/session'?{configured:(await db('admin')).length===1}:{})});
    if(path==='/tester-feedback'){
     // Tester notes, newest first, for testers to read each other's: one page's (its path, whatever the query), or all.
     const p=(u.searchParams.get('page')||'').split('?')[0];if(p&&!/^\/(?!\/)[A-Za-z0-9/_.~%+-]{0,200}$/.test(p))throw new ApiError('That page reference is not valid.');
     const rows=await db('feedback','kind=eq.tester&order=created.desc&limit=500');
     return json({notes:rows.filter(r=>!p||String(r.data.page||'').split('?')[0]===p).map(r=>({id:r.target,note:r.data.note,name:r.data.name||'',section:r.data.section||'',page:r.data.page,page_name:r.data.page_name||'',status:r.data.status||'open',design:r.data.design||'',pin:r.data.pin||null,created:r.created}))});
    }
    if(path==='/catalog'){const [cat,rules]=await Promise.all([catalog(),rulesNow()]);return json({...cat,delivery:publicRules(rules)});}
    if(path==='/admin'){mustAdmin();const tick=shipTick().catch(()=>0);if(globalThis.EdgeRuntime?.waitUntil)globalThis.EdgeRuntime.waitUntil(tick);{const [snap,rules]=await Promise.all([snapshot(),rulesNow()]);return json({...snap,delivery:rules});}}
    if(path==='/delivery'){
     // Product-page pincode check: Shipneer's free rate check (no order is created), cached per pincode for a day, with an hourly allowance per visitor.
     const pin=(u.searchParams.get('pincode')||'').trim(),rules=await rulesNow(),rule={fee:rules.fee,free_from:rules.free_from,fast:quickFor(pin,rules)};   // quick delivery: the admin's pincode list, read now and never from the day-long pincode cache
     if(!/^[1-9][0-9]{5}$/.test(pin))throw new ApiError('Enter a 6-digit pincode that doesn’t start with 0.',400,{field:'pincode'});
     if(!anyShip)return json({pincode:pin,status:'unknown',...rule});
     const hit=await rpc('delivery_hit',{p_key:user.id,p_pincode:pin,p_limit:CHECK_LIMIT});
     if(hit.cached)return json({...hit.cached,...rule});
     if(!hit.ok)throw new ApiError('You’ve checked a lot of pincodes. Please try again in a while.',429);
     const small={weight_g:BASE_GRAMS+GRAMS_PER_UNIT,...SMALL_BOX};let status,sr=null,first=[];try{status=(first=ship.configured?await ship.rates(pin,BASE_GRAMS+GRAMS_PER_UNIT,SMALL_BOX,1000):(sr=await rocket.rates(pin,small,1000,15000))).length?'yes':'no';}catch(e){if(e instanceof ApiError&&/destination_pin|pincode/i.test(e.message))status='no';else return json({pincode:pin,status:'unknown',...rule});} // Shipneer slow or down: don't cache, don't guess
     // What the customer is told is the slower of two estimates at each end: the regional table and the couriers' own (Shiprocket's, which often lists only air couriers while the parcel goes by surface). Dispatch (the site's "Ships in 3–4 days") is separate.
     if(status==='yes'&&!sr&&rocket.configured)try{sr=await rocket.rates(pin,small,1000,15000);}catch{sr=null;}
     const table=deliveryDays(pin),est=courierDays(sr),answer={pincode:pin,status,...(status==='yes'?{days:est?[Math.max(table[0],est[0]),Math.max(table[1],est[1])]:table,dispatch:[3,4]}:{})};
     // Cash on delivery is offered only where a connected courier collects cash. Unknown (a service down) is left out.
     if(status==='yes'&&codOff)answer.cod=false;else if(status==='yes')try{answer.cod=(ship.configured?await ship.rates(pin,BASE_GRAMS+GRAMS_PER_UNIT,SMALL_BOX,1000,true):await rocket.rates(pin,small,1000,15000,true)).length>0;}catch(e){if(e instanceof ApiError&&/destination_pin|pincode/i.test(e.message))answer.cod=false;}await rpc('delivery_save',{p_pincode:pin,p_data:answer,p_ttl:CHECK_TTL});return json({...answer,...rule});
    }
    if(/^\/admin\/shipping-label\/BCC-[A-F0-9]{8}$/.test(path)){mustAdmin();const id=path.split('/').pop(),o=(await db('orders','id=eq.'+id))[0],ref=o?.data?.shipneer?.ordref;if(!ref)throw new ApiError('This order has no courier booking.',404);const file=await via(ref).label(ref);headers.set('Content-Type',file.mime);headers.set('Content-Disposition','inline; filename="label-'+id+'"');return new Response(file.bytes,{headers});}
    if(path==='/admin/sales'){mustAdmin();let [orders,payments]=await Promise.all([db('orders'),db('payments')]);return json(salesReport(orders,payments,u.searchParams));}
    if(path==='/lots')return json(await lotLookup(u.searchParams.get('product')||'',u.searchParams.get('lot')||''));
    if(path==='/lots/archive'){let cat=await catalog(),product=u.searchParams.get('product')||'',term=(u.searchParams.get('q')||'').trim().toUpperCase();if(product&&!cat.products.some(p=>p.id===product))throw new ApiError('Choose a product.');let batches=await db('batches'),records=await db('lot_reports');let items=batches.filter(b=>(!product||b.product===product)&&b.id.toUpperCase().includes(term)).map(b=>{let r=records.filter(r=>r.product===b.product&&r.lot===b.id&&r.published&&['published','withdrawn'].includes(r.state)).sort((a,b)=>b.version-a.version)[0];return {product:b.product,lot:b.id,availability:r?.state||'unavailable',version:r?.version||null,published:r?.published||null,withdrawn:r?.withdrawn||null,manufactured:b.meta.manufactured||null,expiry:b.expiry,demo:b.id.startsWith('DEMO-'),notice:false};});return json({items,total:items.length});}
    if(/^\/catalog-media\/CM-[a-f0-9]{16}$/.test(path))return await getMedia(path.split('/').pop(),'catalog',user);
    if(/^\/review-media\/IMG-[a-f0-9]{16}$/.test(path)){let m=(await db('media','id=eq.'+path.split('/').pop()))[0];if(!m)throw new ApiError('Image not found.',404);return await getMedia(m.id,m.kind,user);}
    if(/^\/lots\/documents\/DOC-[a-f0-9]{16}$/.test(path))return await getMedia(path.split('/').pop(),'report',user);
    if(/^\/cases\/CASE-[A-F0-9]{8}$/.test(path)){let c=(await db('cases','id=eq.'+path.split('/').pop()+'&user_id=eq.'+encodeURIComponent(user.id)))[0];if(!c)throw new ApiError('Case not found.',404);return json({...publicRecord(c.data),id:c.id,created:c.created});}
    if(/^\/orders\/BCC-[A-F0-9]{8}\/(status|cancel-check)$/.test(path)){let id=path.split('/')[2],o=(await db('orders','id=eq.'+id+'&user_id=eq.'+encodeURIComponent(user.id)))[0];if(!o)throw new ApiError('Order not found.',404);let pay=(await db('payments','order_id=eq.'+id))[0];if(path.endsWith('cancel-check'))return json({id,state:o.state,payment:pay?.status,total:o.data.total,eligible:['pending','paid'].includes(o.state),message:'Cancellation releases reserved stock. Refunds require a connected payment provider.'});return json({...publicRecord(o.data),id,state:o.state,payment:pay?.status,created:o.created});}
    if(path==='/bag'){let row=(await db('bags','user_id=eq.'+encodeURIComponent(user.id)))[0];return json({items:row?.data||[],account:!user.id.startsWith('guest-')});}
    if(path==='/account'){let[orders,cases,addresses,reviews,profiles]=await Promise.all(['orders','cases','addresses','reviews','profiles'].map(t=>db(t,'user_id=eq.'+encodeURIComponent(user.id))));const saved=profiles[0]?.data||{};return json({orders:orders.map(o=>({...publicRecord(o.data),id:o.id,state:o.state,created:o.created})),cases:cases.map(c=>({...publicRecord(c.data),id:c.id,created:c.created})),addresses:addresses.map(a=>({...a.data,id:a.id})),reviews:reviews.map(r=>({...r.data,id:r.id,product:r.product})),profile:{name:saved.name||user.name,mobile:user.mobile,email:user.email||'',contact_email:saved.email||'',has_password:!!user.has_password,preferences:saved.preferences||null},preview:true});}
    if(path==='/reviews'){let product=u.searchParams.get('product');let rows=await db('reviews','product=eq.'+encodeURIComponent(product||''));let reviews=rows.filter(r=>r.data.state==='published').map(r=>{const{request_id,...d}=publicRecord(r.data);return {...d,display_name:d.display_name||'Verified customer',verified:true,id:r.id};}),breakdown=Object.fromEntries([1,2,3,4,5].map(n=>[n,reviews.filter(r=>r.rating===n).length]));return json({product,reviews,summary:{count:reviews.length,average:reviews.length?reviews.reduce((a,r)=>a+r.rating,0)/reviews.length:null,breakdown},page:1,pages:1,total:reviews.length});}
    if(path==='/reviews/eligibility')return json(await reviewEligibility(user,u.searchParams.get('product')||''));
    if(path==='/questions'){let product=u.searchParams.get('product'),cases=await db('cases'),questions=cases.filter(c=>c.data.kind==='product_question'&&c.data.product===product&&c.data.public?.state==='published').map(c=>({id:c.id,question:c.data.public.question||c.data.message,answer:c.data.public.answer,answered:c.data.public.answered,asked:c.created}));return json({product,questions});}
    throw new ApiError('Endpoint not found.',404);
   }
   if(req.method!=='POST')throw new ApiError('Method not allowed.',405);
   let origin=req.headers.get('Origin');if(origin&&!allowedOrigin(origin))throw new ApiError('Cross-origin requests are not allowed.',403);
   if(!cookies.bcc_csrf||req.headers.get('X-CSRF-Token')!==s.csrf)throw new ApiError('Refresh the page and retry.',403);
   if(['/admin/catalog-image','/admin/lot-image','/admin-lot-document','/case-media','/review-media'].includes(path))return json(await upload(req,path,u.searchParams,user));
   let length=Number(req.headers.get('Content-Length')||0);if(length>65536)throw new ApiError('Request too large.',413);
   const rawText=await req.text();if(new TextEncoder().encode(rawText).length>65536)throw new ApiError('Request too large.',413);const data=JSON.parse(rawText);if(!data||typeof data!=='object'||Array.isArray(data))throw new ApiError('Invalid request.');
   if(path==='/chat'){
    // Store assistant (chat.js). Guests may ask; each question counts against an hourly limit per visitor and a daily limit for the store.
    if(!config.anthropicKey)throw new ApiError('The assistant is not switched on yet.',503);
    const fail=(m,status)=>new ApiError(m,status),messages=chatMessages(data.messages,fail);
    const ip=(req.headers.get('x-forwarded-for')||'').split(',')[0].trim()||'unknown',ipKey='ip-'+hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ip+'|'+config.serviceKey))).slice(0,32);
    const hit=await rpc('chat_hit',{p_keys:[user.id,ipKey],p_hour_limit:CHAT_LIMITS.perHour,p_day_limit:CHAT_LIMITS.perDay});
    if(!hit||!hit.ok)throw new ApiError(hit&&hit.reason==='day'?'The assistant has answered all it can today. Please contact us instead.':'You have asked a lot in the last hour. Please try again a little later.',429);
    const stream=await chatStream({fetcher,key:config.anthropicKey,url:config.chatUrl,messages,products:(await catalog()).products,fail});
    headers.set('Content-Type','text/plain; charset=utf-8');headers.set('X-Accel-Buffering','no');return new Response(stream,{headers});
   }
   if(path==='/admin/login'){
    const row=(await db('admin'))[0];if(!row||String(data.username||'').trim().toLowerCase()!==row.username)throw new ApiError('Check your username and password.',403);
    let account=await remote('/auth/v1/admin/users/'+row.auth_user_id),auth;try{auth=await remote('/auth/v1/token?grant_type=password',{method:'POST',body:{email:account.email,password:data.password}});}catch{throw new ApiError('Check your username and password.',403);}if(auth.user.id!==row.auth_user_id)throw new ApiError('Admin access required.',403);
    cookie('bcc_admin',await seal({token:auth.access_token,version:row.session_version||0,expires:now()+Math.min(auth.expires_in||3600,28800)}),Math.min(auth.expires_in||3600,28800));cookie('bcc_csrf',random());return json({ok:true});
   }
   if(path==='/admin/password'){
    mustAdmin();clean(data.new_password||'',256);const password=typeof data.new_password==='string'?data.new_password:'';if(password.length<12)throw new ApiError('Use a replacement password of at least twelve characters.');
    const row=(await db('admin','auth_user_id=eq.'+user.id))[0],account=await remote('/auth/v1/admin/users/'+user.id);
    try{await remote('/auth/v1/token?grant_type=password',{method:'POST',body:{email:account.email,password:data.current_password}});}catch{throw new ApiError('Current password is incorrect.',403);}
    // Revoke app cookies atomically before changing the credential; fail closed on provider errors.
    await rpc('revoke_admin_sessions',{p_actor:user.id});
    await remote('/auth/v1/user',{method:'PUT',headers:{Authorization:'Bearer '+s.token},body:{password}});
    await remote('/auth/v1/logout?scope=global',{method:'POST',headers:{Authorization:'Bearer '+s.token}}).catch(()=>{});
    cookie('bcc_admin','',0);cookie('bcc_csrf',random());return json({ok:true});
   }
   if(path==='/admin/logout'||path==='/logout'){if(adminRoute&&user.role==='admin')await rpc('revoke_admin_sessions',{p_actor:user.id});if(s.token)await remote('/auth/v1/logout',{method:'POST',headers:{Authorization:'Bearer '+s.token}}).catch(()=>{});cookie(adminRoute?'bcc_admin':'bcc_customer','',0);cookie('bcc_csrf',random());return json({ok:true});}
   /* Customer accounts (6 Nov 2026): email codes and passwords through Supabase Auth. Codes by text message wait for an
      SMS provider. A successful sign-in seals the session into bcc_customer and moves this browser's guest orders into
      the account. */
   const emailOk=e=>typeof e==='string'&&e.length<=254&&/^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,24}$/.test(e);
   const emailOf=x=>String(x||'').trim().toLowerCase();
   const masked=e=>{const[a,b]=e.split('@');return a.slice(0,2)+'•••@'+b;};
   const sent=e=>({destination:masked(e),channel:'email',mode:'live',expires_in:3600,resend_in:60});
   const authFail=e=>{const m=String(e&&e.message||'');if(/rate|too many|security purposes|seconds/i.test(m))return new ApiError('Please wait a minute before asking for another code.',429,{reason:'resend_wait'});return e;};
   const passwordOk=p=>typeof p==='string'&&p.length>=8&&p.length<=72&&/[A-Za-z]/.test(p)&&/[0-9]/.test(p);
   const mustCustomer=()=>{if(!user.id.startsWith('customer-'))throw new ApiError('Sign in to your account first.',403);};
   async function signedIn(r,created){
    const cid='customer-'+r.user.id;
    cookie('bcc_customer',await seal({token:r.access_token,refresh:r.refresh_token,exp:now()+(r.expires_in||3600),expires:now()+2592000}),2592000);cookie('bcc_csrf',random());
    let claimed=0;
    if(s.guest&&/^guest-/.test(s.guest.id)){const rows=await db('orders','user_id=eq.'+encodeURIComponent(s.guest.id)+'&select=id');if(rows.length){await db('orders','user_id=eq.'+encodeURIComponent(s.guest.id),'PATCH',{user_id:cid});claimed=rows.length;}}
    return json({ok:true,created:!!created,claimed_orders:claimed,user:{id:cid,name:r.user.user_metadata?.name||'Customer',email:r.user.email||''}});
   }
   if(path==='/auth/otp'){
    if(data.mobile&&!data.email)throw new ApiError('Sign in with your email address for now. Codes by text message come later.',400,{reason:'sms_unavailable'});
    const email=emailOf(data.email||data.identifier);if(!emailOk(email))throw new ApiError('Enter a valid email address.');
    try{await remote('/auth/v1/otp',{method:'POST',body:{email,create_user:false}});}
    catch(e){if(/signup|not found|not allowed/i.test(String(e.message)))throw new ApiError('No account uses this email yet. Create one instead.',400,{reason:'unknown_email'});throw authFail(e);}
    return json(sent(email));
   }
   if(path==='/auth/signup'){
    const name=String(data.name||'').trim(),email=emailOf(data.email),mobile=String(data.mobile||'').replace(/\D/g,''),password=typeof data.password==='string'?data.password:'';
    if(name.length<2||name.length>80)throw new ApiError('Enter your name.',400,{reason:'invalid',fields:{name:'Enter your name.'}});
    if(!emailOk(email))throw new ApiError('Enter your email address. Your sign-in code is sent there.',400,{reason:'invalid',fields:{email:'Enter your email address. Your sign-in code is sent there.'}});
    if(mobile&&!/^[6-9][0-9]{9}$/.test(mobile))throw new ApiError('Enter a 10-digit Indian mobile number, or leave it blank.',400,{reason:'invalid',fields:{mobile:'Enter a 10-digit Indian mobile number.'}});
    if(!password)throw new ApiError('Choose a password.',400,{reason:'invalid',fields:{password:'Choose a password.'}});
    if(!passwordOk(password))throw new ApiError('Use at least 8 characters, with a letter and a number.',400,{reason:'invalid',fields:{password:'Use at least 8 characters, with a letter and a number.'}});
    const meta={name,...(mobile?{mobile}:{}),has_password:true};
    try{
     // A password is required (16 Nov 2026); Supabase emails the code that confirms the address.
     const r=await remote('/auth/v1/signup',{method:'POST',body:{email,password,data:meta}});
     // Supabase answers an email that already has an account with an empty identities list rather than an error.
     if(r&&r.identities&&!r.identities.length||r&&r.user&&r.user.identities&&!r.user.identities.length)throw new ApiError('An account already uses this email.',409,{reason:'exists',fields:{email:'An account already uses this email.'}});
    }catch(e){if(e instanceof ApiError&&e.extra)throw e;if(/already|registered|exists/i.test(String(e.message)))throw new ApiError('An account already uses this email.',409,{reason:'exists',fields:{email:'An account already uses this email.'}});throw authFail(e);}
    return json({...sent(email),created:true});
   }
   if(path==='/auth/verify'){
    const email=emailOf(data.email||data.identifier),code=String(data.code||'').replace(/\D/g,'');
    if(data.mobile&&!data.email)throw new ApiError('Sign in with your email address for now.',400,{reason:'sms_unavailable'});
    if(!emailOk(email))throw new ApiError('Enter a valid email address.');if(!/^[0-9]{6}$/.test(code))throw new ApiError('Enter all 6 digits of the code.');
    let r=null;
    for(const type of['email','signup']){try{r=await remote('/auth/v1/verify',{method:'POST',body:{type,email,token:code}});break;}catch(e){if(/rate|too many/i.test(String(e.message)))throw authFail(e);}}
    if(!r||!r.access_token)throw new ApiError('That code didn’t work. Check it, or ask for a new one.',400,{reason:'expired'});
    return await signedIn(r,false);
   }
   if(path==='/auth/password'){
    const email=emailOf(data.identifier||data.email);
    if(!emailOk(email))throw new ApiError('Sign in with your email address and password.',400,{reason:'sms_unavailable'});
    let r;try{r=await remote('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password:String(data.password||'')}});}catch(e){const f=authFail(e);if(f instanceof ApiError&&f.status===429)throw f;throw new ApiError('Check your email and password.',403,{reason:'invalid'});}
    return await signedIn(r,false);
   }
   if(path==='/profile/password'){
    mustCustomer();if(!passwordOk(data.password))throw new ApiError('Use at least 8 characters, with a letter and a number.',400,{fields:{password:'Use at least 8 characters, with a letter and a number.'}});
    if(data.current){try{await remote('/auth/v1/token?grant_type=password',{method:'POST',body:{email:user.email,password:String(data.current)}});}catch{throw new ApiError('Your current password is incorrect.',403,{fields:{current:'Your current password is incorrect.'}});}}
    await remote('/auth/v1/user',{method:'PUT',headers:{Authorization:'Bearer '+s.token},body:{password:data.password,data:{has_password:true}}});
    return json({ok:true});
   }
   if(path==='/profile/email-code'){
    mustCustomer();const email=emailOf(data.email);if(!emailOk(email))throw new ApiError('Enter a valid email address.',400,{fields:{email:'Enter a valid email address.'}});
    if(email===String(user.email||'').toLowerCase())throw new ApiError('That’s already your email address.',400,{fields:{email:'That’s already your email address.'}});
    try{await remote('/auth/v1/user',{method:'PUT',headers:{Authorization:'Bearer '+s.token},body:{email}});}catch(e){throw authFail(e);}
    return json(sent(email));
   }
   if(path==='/profile/email-verify'){
    mustCustomer();const email=emailOf(data.email),code=String(data.code||'').replace(/\D/g,'');
    if(!emailOk(email)||!/^[0-9]{6}$/.test(code))throw new ApiError('Enter all 6 digits of the code.');
    try{await remote('/auth/v1/verify',{method:'POST',body:{type:'email_change',email,token:code}});}catch{throw new ApiError('That code didn’t work. Check it, or ask for a new one.',400,{reason:'expired'});}
    return json({ok:true,email});
   }
   // A customer can cancel their own order while it is unpaid; the hold is released. Paid orders need a refund (contact us).
   if(/^\/orders\/BCC-[A-F0-9]{8}\/cancel$/.test(path)){
    const id=path.split('/')[2],o=(await db('orders','id=eq.'+id+'&user_id=eq.'+encodeURIComponent(user.id)))[0];
    if(!o)throw new ApiError('Order not found.',404);
    if(o.state==='cancelled'||o.state==='expired')return json({ok:true,state:o.state});
    // A cash-on-delivery order has taken no money, so the customer can cancel it until we start packing.
    const codWaiting=o.state==='paid'&&isCod(o.data);
    if(o.state!=='pending'&&!codWaiting)throw new ApiError(isCod(o.data)?'This order is already being packed or shipped. Contact us to cancel it.':'This order is already paid. Contact us to cancel it and we’ll arrange the refund.',409);
    await rpc('order_transition',{p_id:id,p_target:'cancelled',p_actor:user.id,p_note:codWaiting?'Cash on delivery order cancelled by the customer':'Cancelled by the customer before payment',p_public_note:'You cancelled this order. Nothing was charged.'});
    return json({ok:true,state:'cancelled'});
   }
   if(path.startsWith('/auth/'))throw new ApiError('This sign-in option isn’t available.',404);
   if(path==='/bag/quote')return json(await quote(data));
   if(path==='/orders')return json(await placeOrder(data,user));
   if(!pay.configured&&/\/orders\/[^/]+\/(pay|pay\/verify|reconcile)$/.test(path))throw new ApiError('Online payment isn’t connected yet. Nothing was charged.',503);
   if(/^\/orders\/BCC-[A-F0-9]{8}\/pay$/.test(path))return json(await payStart(path.split('/')[2],user));
   if(/^\/orders\/BCC-[A-F0-9]{8}\/pay\/verify$/.test(path))return json(await payVerify(path.split('/')[2],user,data));
   if(/\/orders\/[^/]+\/(pay|reconcile)$/.test(path))throw new ApiError('That payment action isn’t available.',404);
   if(path==='/bag'){
    await quote(data);await remote('/rest/v1/bcc_bags?on_conflict=user_id',{method:'POST',body:{user_id:user.id,data:data.items,updated:now()},headers:{Prefer:'resolution=merge-duplicates'}});return json({ok:true,account:!user.id.startsWith('guest-')});
   }
   if(path==='/reviews'){
    const product=String(data.product||''),cat=await catalog();
    if(cat.flags.reviews===false)throw new ApiError('Review submissions are temporarily paused.',409);
    if(!cat.products.some(p=>p.id===product))throw new ApiError('Choose a product.');
    if(!String(user.id).startsWith('customer-'))throw new ApiError('Sign in to write a review.',401);
    const rating=data.rating,text=reviewText(data.text,2000),title=reviewText(data.title,120),name=reviewText(data.display_name,40),incentive=data.incentive||'none',requestId=String(data.request_id||'').slice(0,64);
    if(!Number.isInteger(rating)||rating<1||rating>5)throw new ApiError('Choose a rating from 1 to 5 stars.');
    if(text.length<10||text.length>2000)throw new ApiError('Write your review in 10–2000 characters.');
    if(title&&(title.length<3||title.length>120))throw new ApiError('Give your review a title of 3–120 characters.');
    if(name&&(name.length<2||name.length>40))throw new ApiError('Use a display name of 2–40 characters.');
    if(!['none','free_product','other'].includes(incentive))throw new ApiError('Tell us whether you received this product free or with another incentive.');
    if(data.media!==undefined&&(!Array.isArray(data.media)||data.media.length))throw new ApiError('Photos can’t be added to reviews yet.');
    const own=(await db('reviews','user_id=eq.'+encodeURIComponent(user.id)+'&product=eq.'+encodeURIComponent(product)))[0];
    if(own){if(requestId&&own.data.request_id===requestId)return json({ok:true,id:own.id,state:own.data.state,idempotent:true});throw new ApiError('You’ve already reviewed this product. Each customer can review a product once.',409);}
    const orders=(await db('orders','user_id=eq.'+encodeURIComponent(user.id)+'&state=eq.delivered&order=created.desc')).filter(o=>hasItem(o,product));
    const order=data.order_id?orders.find(o=>o.id===data.order_id):orders[0];
    if(!order)throw new ApiError('Reviews require your own delivered order for this product.',403);
    const id='REV-'+random().slice(0,10),payload={rating,text,title,display_name:name||'Verified customer',incentive,media:[],state:'pending_moderation',created:now(),request_id:requestId,preview:true,reply:null};
    await db('reviews','','POST',{id,user_id:user.id,product,order_id:order.id,data:payload});
    return json({ok:true,id,state:'pending_moderation'});
   }
   if(path==='/cases'||path==='/questions'){
    const cat=await catalog(),isQuestion=path==='/questions',kind=isQuestion?'product_question':clean(data.kind||'general',40),message=clean(isQuestion?data.question:data.message,isQuestion?600:6000);
    if(message.length<10)throw new ApiError('Write at least ten characters.');
    if(isQuestion&&(!cat.flags.questions||!cat.products.some(p=>p.id===data.product)))throw new ApiError('Questions are unavailable for this product.');
    if(!isQuestion){
     if(!['general','brand','learn','report','delivery','return','replacement','safety','cancellation','product','business'].includes(kind))throw new ApiError('Choose a valid support topic.');
     const contact=data.contact||{};contact.name=clean(contact.name||'',80);contact.email=clean(contact.email||'',254);contact.mobile=clean(contact.mobile||'',20).replace(/[\s-]/g,'').replace(/^\+91/,'');
     if(contact.name.length<2||contact.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(contact.email)||contact.mobile&&!/^[6-9][0-9]{9}$/.test(contact.mobile)||!contact.email&&!contact.mobile&&user.id.startsWith('guest-'))throw new ApiError('Check your name and contact details.');
     data.contact=contact;if(data.media&&(!Array.isArray(data.media)||data.media.length>2))throw new ApiError('Attach up to two photos.');
    }
    let id='CASE-'+random().slice(0,8).toUpperCase(),payload={...data,kind,message,state:'open',owner:'Unassigned',subject:clean(data.subject||'Customer support',200),history:[],internal:[],preview:true};delete payload.internal_notes;
    if(isQuestion)payload.public={state:'private',answer:null,answered:null};
    // Never accept caller-supplied publication, owner, history, or internal fields.
    payload={kind,message,product:data.product||'',order_id:data.order_id||'',subject:payload.subject,contact:data.contact||{},state:'open',owner:'Unassigned',history:[{state:'open',at:now(),note:'Case received'}],internal:[],media:[],preview:true,queue:kind==='safety'?'Product safety · priority':'Customer support',sla:kind==='safety'?'Priority review':'Response time not yet confirmed',topic:clean(data.topic||'',200),lot:clean(data.lot||'',40),...(isQuestion?{public:payload.public}:{})};
    const recent=await db('cases','user_id=eq.'+encodeURIComponent(user.id)+'&created=gt.'+(now()-86400));if(recent.length>=10)throw new ApiError('You have sent several requests today. Please wait.',429);
    if(payload.order_id){let order=(await db('orders','id=eq.'+encodeURIComponent(payload.order_id)+'&user_id=eq.'+encodeURIComponent(user.id)))[0];if(!order)throw new ApiError('Order not found.',404);}
    for(let mid of(data.media||[])){let m=(await db('media','id=eq.'+encodeURIComponent(mid)))[0];if(!m||m.owner_id!==user.id||m.kind!=='case')throw new ApiError('An attachment is unavailable.');payload.media.push(mid);}
    await db('cases','','POST',{id,user_id:user.id,data:payload,created:now()});return json({id,state:'open',kind,queue:payload.queue,sla:payload.sla,public:'private'});
   }
   if(/^\/cases\/CASE-[A-F0-9]{8}\/reply$/.test(path))return json(await rpc('customer_action',{p_user:user.id,p_action:'case_reply',p_data:{id:path.split('/')[2],message:data.message}}));
   if(path==='/tester-feedback/status'){
    // Open, in progress or resolved, like a bug list. Anyone testing can move a note along.
    const id=String(data.id??''),status=String(data.status??'');
    if(!['open','in_progress','resolved'].includes(status))throw new ApiError('Choose open, in progress or resolved.');
    const row=/^[a-f0-9]{16}$/.test(id)?(await db('feedback','kind=eq.tester&target=eq.'+id))[0]:null;
    if(!row)throw new ApiError('That note was not found.',404);
    await db('feedback','kind=eq.tester&target=eq.'+id,'PATCH',{data:{...row.data,status}});
    return json({ok:true,id,status});
   }
   if(path==='/tester-feedback'){
    // A tester's note about the page they are on (17 Nov 2026), kept in bcc_feedback as kind 'tester'. Same rules as app/server.py.
    const t=k=>String(data[k]??'').trim(),note=t('note'),name=t('name'),page=t('page'),design=t('design'),screen=t('screen');
    if(note.length<3||note.length>2000)throw new ApiError('Write a note of 3 to 2000 characters.');
    if(name.length>60)throw new ApiError('Keep the name under 60 characters.');
    if(!/^\/(?!\/)[A-Za-z0-9/_.~%?&=+-]{0,200}$/.test(page))throw new ApiError('That page reference is not valid.');
    const section=t('section').replace(/[\x00-\x1f<>]/g,' ').trim(),page_name=t('page_name').replace(/[\x00-\x1f<>]/g,' ').trim();
    if(section.length>80||page_name.length>80)throw new ApiError('That note could not be saved.');
    if(!/^[A-Za-z0-9 ·-]{0,30}$/.test(design)||!/^(\d{2,5}×\d{2,5})?$/.test(screen))throw new ApiError('That note could not be saved.');
    // A comment pinned to a spot on the page (18 Nov 2026): the element it sits on, where inside it (0 to 1), and the words it quotes.
    let pin=data.pin??null;
    if(pin!==null){
     if(typeof pin!=='object'||Array.isArray(pin))throw new ApiError('That comment could not be pinned.');
     const sel=String(pin.sel??''),text=String(pin.text??'').replace(/[\x00-\x1f<>]/g,' ').trim(),ok=v=>typeof v==='number'&&v>=0&&v<=1;
     if(!ok(pin.x)||!ok(pin.y)||!/^[A-Za-z0-9 #>:()_-]{0,400}$/.test(sel)||text.length>200||!(sel||text))throw new ApiError('That comment could not be pinned.');
     pin={sel,x:Math.round(pin.x*1000)/1000,y:Math.round(pin.y*1000)/1000,text,hl:!!pin.hl};
    }
    const recent=await db('feedback','user_id=eq.'+encodeURIComponent(user.id)+'&kind=eq.tester&created=gt.'+(now()-3600)+'&select=target');
    if(recent.length>=30)throw new ApiError('That is a lot of notes in one hour. Please try again a little later.',429);
    await db('feedback','','POST',{user_id:user.id,kind:'tester',target:random().slice(0,16),data:{note,name,page,page_name,section,design,screen,...(pin?{pin}:{})},created:now()});
    return json({ok:true});
   }
   if(path==='/soon'){
    // A Coming Soon sign-up (22 Dec 2026): the visitor's email address, kept in bcc_feedback as kind 'soon', once per
    // address however often it is sent. The admin lists them under Customers > Coming soon sign-ups. Same rules as app/server.py.
    const email=String(data.email??'').trim();
    if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email))throw new ApiError('Please enter a valid email address.');
    const target=hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(email.toLowerCase()))).slice(0,32);
    if((await db('feedback','kind=eq.soon&target=eq.'+target+'&select=target')).length)return json({ok:true});
    const recent=await db('feedback','user_id=eq.'+encodeURIComponent(user.id)+'&kind=eq.soon&created=gt.'+(now()-3600)+'&select=target');
    if(recent.length>=5)throw new ApiError('That is a lot of sign-ups in one hour. Please try again a little later.',429);
    await db('feedback','','POST',{user_id:user.id,kind:'soon',target,data:{email},created:now()});
    return json({ok:true});
   }
   if(['/profile','/preferences','/addresses','/help/feedback','/learn/feedback'].includes(path)){let action={'/profile':'profile','/preferences':'preferences','/addresses':'address_save','/help/feedback':'help_feedback','/learn/feedback':'learn_feedback'}[path];return json(await rpc('customer_action',{p_user:user.id,p_action:action,p_data:data}));}
   if(/^\/addresses\/ADDR-[a-f0-9]{10}\/(delete|default)$/.test(path))return json(await rpc('customer_action',{p_user:user.id,p_action:path.endsWith('delete')?'address_delete':'address_default',p_data:{id:path.split('/')[2]}}));
   if(path==='/events'){
    // Analytics events (28 Nov 2026), sent only when the visitor has turned analytics on. Kept in bcc_feedback as kind
    // 'event' (no migration): a name from this list, the page's path and one short detail. Same rules as app/server.py.
    const name=String(data.name||''),page=String(data.page||'').split('?')[0],detail=String(data.detail??'').trim();
    if(!EVENT_NAMES.includes(name))throw new ApiError('Unknown event.');
    if(page&&!/^\/(?!\/)[A-Za-z0-9/_.~%+-]{0,200}$/.test(page))throw new ApiError('That page reference is not valid.');
    if(!/^[A-Za-z0-9 ?'&.:\/_-]{0,60}$/.test(detail))throw new ApiError('That event detail is not valid.');
    const recent=await db('feedback','user_id=eq.'+encodeURIComponent(user.id)+'&kind=eq.event&created=gt.'+(now()-3600)+'&select=target');
    if(recent.length>=300)throw new ApiError('Too many events. Please try again later.',429);
    await db('feedback','','POST',{user_id:user.id,kind:'event',target:random().slice(0,16),data:{name,page,detail},created:now()});
    return json({ok:true});
   }
   if(path.startsWith('/admin/')){mustAdmin();let action=path.split('/').pop();if(['request','approve','lot_submit','lot_notice_request','lot_notice_retire_request','lot_withdraw_request'].includes(action))throw new ApiError('Endpoint removed.',404);if(action==='lot_update')data.record=validateReport(data.record);if(action==='product_save'){validateProduct(data.product);if(!(await db('products','id=eq.'+encodeURIComponent(data.product.id))).length)throw new ApiError('Adding products is disabled. Choose an existing product.',403);for(let g of data.product.gallery)if(g.src.startsWith('/api/catalog-media/')&&!(await db('media','id=eq.'+g.src.split('/').pop())).length)throw new ApiError('An uploaded image is missing.');}
    if(action==='order_update'&&!['note','packing','shipped','delivered','cancelled'].includes(data.state))throw new ApiError('Choose a supported fulfillment action.');
    if(action==='refund')throw new ApiError('Live refunds require a connected payment provider.',503);
    if(SHIP_ACTIONS.includes(action)){
     const id=String(data.id||''),act=(a,d={})=>shipAct(user.id,a,id,d);if(!/^BCC-[A-F0-9]{8}$/.test(id))throw new ApiError('Order not found.',404);
     if(!anyShip)throw new ApiError('No courier service is connected. Add SHIPNEER_API_KEY, or SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD, to the server settings.',503);
     if(action==='ship_quote'){const b=await act('quote_begin'),parcel=cleanParcel(data,b.order.items,fail),errors=[];let couriers=[],weight=null;
      // Prices from every connected service, in one list. One service failing doesn't hide the other's prices.
      if(ship.configured)try{const q=await ship.addOrder(orderPayload(id,b.order,parcel,b.created,b.ship_id,ship.pickupId,fail));couriers=couriers.concat(q.couriers);weight=q.chargeable_weight;}catch(e){errors.push(e);}
      if(rocket.configured)try{couriers=couriers.concat(await rocket.rates(b.order.contact?.pincode,parcel,b.order.total,30000,isCod(b.order)));}catch(e){errors.push(e);}
      if(!couriers.length)throw errors[0]||new ApiError('No courier is available for this pincode and parcel.',502);
      couriers.sort((x,y)=>(x.rate===null)-(y.rate===null)||(x.rate||0)-(y.rate||0));shareDays(couriers);for(const x of couriers)if(isAir(x))x.air=true; // the admin marks air couriers; a fast order is booked with one
      // COD: Shipneer is asked again for the prepaid price of the same parcel (a draft number of its own, never booked), so each row can show shipping and the courier's COD fee apart. A failure only leaves the split out.
      if(isCod(b.order)){let plain=[];if(ship.configured)try{const b2=await act('quote_begin');plain=(await ship.addOrder(orderPayload(id,{...b.order,method:'prepaid',total:b.order.total-('cod_fee' in b.order?b.order.cod_fee:b.order.shipping||0)},parcel,b.created,b2.ship_id,ship.pickupId,fail))).couriers;}catch{}codSplit(couriers,plain);}
      await act('quote_save',{ship_id:b.ship_id,parcel,couriers,chargeable_weight:weight});return json({ok:true,couriers,...(errors.length?{warning:String(errors[0].message||'')}:{})});}
     if(action==='ship_book'){
      // book_begin leaves a two-minute claim on the order, so a second click can't book a second parcel while Shipneer answers.
      const b=await act('book_begin',{code:String(data.code||'')});let booked;
      const sr=b.courier.via==='shiprocket',service=sr?'Shiprocket':'Shipneer';
      try{
       if(sr){const o=(await db('orders','id=eq.'+id))[0];if(!o)throw new ApiError('Order not found.',404);
        // A fresh reference per attempt: Shiprocket never accepts the same order id twice.
        booked=await rocket.book(`${b.ship_id}-${Math.floor(Date.now()/1000)%1000000}`,id,o.data,o.data?.shipneer?.parcel||defaultParcel(o.data?.items),o.created,b.courier.code);}
       else booked=await ship.book(b.ship_id,b.courier.code);
      }catch(e){await act('book_fail').catch(()=>{});throw e;}
      const done={ordref:booked.ordref,awb:booked.awb,courier:booked.courier||b.courier.name,charge:booked.charge??b.courier.rate,rate:b.courier.rate};
      try{await act('book_done',done);}catch{try{await act('book_done',done);}catch{throw new ApiError(`Booked with ${done.courier} (tracking ${done.awb}, ${service} reference ${done.ordref}), but the order could not be updated. Do not book again: note these details and contact support.`,502);}}
      await later(notifyOrder(id,'order_shipped'));
      return json({ok:true,awb:done.awb,courier:done.courier,...(sr?{via:'shiprocket',pickup:booked.pickup!==false}:{})});
     }
     if(action==='ship_track'){const o=(await db('orders','id=eq.'+id))[0],ref=o?.data?.shipneer?.ordref;if(!o)throw new ApiError('Order not found.',404);if(!ref)throw new ApiError('This order has no courier booking.',409);const t=await act('track',{ordref:ref,...await via(ref).track(ref)});if(t?.state==='delivered')await later(notifyOrder(id,'order_delivered'));return json(t);}
     if(action==='ship_cancel'){const remarks=String(data.remarks||''),b=await act('cancel_begin',{remarks});await via(b.ordref).cancel(b.ordref);await act('cancel_done',{remarks,ordref:b.ordref});return json({ok:true});}
     await act('restock',{remarks:String(data.remarks||'')});return json({ok:true});
    }
    if(action==='order_update'&&['cancelled','shipped','packing'].includes(data.state)&&(await db('orders','id=eq.'+encodeURIComponent(String(data.id||''))))[0]?.data?.shipneer?.ordref)throw new ApiError('This order has a courier booking. Cancel the booking first.',409);
    if(action==='delivery_update')return json(await rpc('delivery_rules_set',{p_actor:user.id,p_data:{...cleanRules(data,(m,st,extra)=>new ApiError(m,st,extra)),remarks:String(data.remarks||'')}}));
    if(action==='batch_adjust')return json(await rpc('adjust_stock',{p_batch:data.id,p_quantity:data.quantity,p_kind:data.kind||'count_correction',p_reason:data.remarks,p_actor:user.id,p_request:data.request_id}));
    const done=await rpc('admin_action',{p_actor:user.id,p_action:action,p_data:data});
    if(action==='order_update'&&['shipped','delivered','cancelled'].includes(data.state))await later(notifyOrder(String(data.id||''),'order_'+data.state));
    return json(done);
   }
   throw new ApiError('This hosted workflow is still being migrated.',503);
  }catch(e){return json({...(e instanceof ApiError&&e.extra?e.extra:{}),error:e instanceof ApiError?e.message:e instanceof SyntaxError?'Invalid request data.':'The store could not complete that action. Please retry.'},e instanceof ApiError?e.status:e instanceof SyntaxError?400:500);}
 };
}

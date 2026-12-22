import assert from 'node:assert/strict';
import {createHandler,allocate,salesReport,validateProduct,validateReport} from '../../supabase/functions/operations/core.js';
import {sanitiseImage} from '../../supabase/functions/operations/media.js';
let checks=0;
const product={id:'test-product',name:'Test product',sku:'TEST',price:100,color:'#35306f',published:true,gallery:[{src:'/web/media/test.webp',alt:'Product',visible:true}]};
assert.equal(validateProduct(structuredClone(product)).name,'Test product');checks++;
for(const patch of[{price:0.5},{gallery:[{src:'https://bad.example/image.png',alt:'Bad'}]},{sources:[{title:'Bad source',url:'javascript:alert(1)'}]},{related_product_ids:['test-product']},{faqs:[{question:'Q',answer:''}]}]){assert.throws(()=>validateProduct({...structuredClone(product),...patch}));checks++;}
for(const amount of[0,1,2,5,100])assert.equal(allocate(amount,[1,1,1]).reduce((a,b)=>a+b,0),amount);checks++;
const orders=[{id:'ONE',data:{items:[{id:'test-product',name:'Test',quantity:1,unit_price:100},{id:'other',name:'Other',quantity:2,unit_price:50}],discount:5,shipping:75}}];
const payments=[{order_id:'ONE',captured:Date.parse('2026-10-27T20:00:00Z')/1000,amount:270,status:'captured'}];
let report=salesReport(orders,payments,new URLSearchParams('from=2026-10-28&to=2026-10-28'));
assert.equal(report.totals.orders,1);assert.equal(report.totals.net_sales,270);assert.equal(report.products.reduce((a,p)=>a+p.net_sales,0),270);checks++;
report=salesReport(orders,[{...payments[0],refunded:Date.parse('2026-10-29T00:00:00Z')/1000,status:'refunded_preview'}],new URLSearchParams('from=2026-10-29&to=2026-10-29'));
assert.equal(report.totals.net_sales,-270);assert.equal(report.totals.orders,0);checks++;
assert.throws(()=>salesReport([],[],new URLSearchParams('from=2026-02-30')));checks++;
const normalReport=validateReport({title:'Laboratory report',presentation:{show_documents:true,show_summary:false,show_results:false,show_lab:false,show_dates:false},results:[]});assert.equal(normalReport.presentation.show_summary,false);checks++;
for(const r of [{lab:{accreditation:{verify_url:'javascript:alert(1)'}}},{dates:{issued:'2026-02-30'}},{results:[{parameter:'Lead',result:'ND',assessment:'meets'}]},{sample:{type:'made_up'}}]){assert.throws(()=>validateReport(r));checks++;}
const uid='00000000-0000-4000-8000-000000000001',admin={auth_user_id:uid,username:'bodycafe.com'};
let testerRows=[],reviewRows=[],custOrders=[];let calls=[],fixtureReports=[],checkoutCalls=[],authCalls=[],orderPatches=[],transitions=[];
const fn=createHandler({url:'https://test.supabase.co',serviceKey:'test-service-secret',origin:'https://body-cafe-co-website.netlify.app,https://body-cafe-co-website.vercel.app',previewOrigin:/^https:\/\/body-cafe-co-website-[a-z0-9-]+-dharmik123\.vercel\.app$/,fetch:async(url,opts)=>{
 calls.push({url,opts});const u=new URL(url),name=u.pathname.split('/').pop();let result=[];
 if(u.pathname.startsWith('/auth/v1/admin/users/'))result={id:uid,email:'admin@example.test'};
 else if(u.pathname==='/auth/v1/otp'){const b=JSON.parse(opts.body);authCalls.push(['otp',b]);if(b.email==='slow@example.com')return new Response(JSON.stringify({msg:'For security purposes, you can only request this after 42 seconds.'}),{status:429});if(b.email==='nobody@example.com'&&b.create_user===false)return new Response(JSON.stringify({msg:'Signups not allowed for otp'}),{status:422});result={};}
 else if(u.pathname==='/auth/v1/signup'){const b=JSON.parse(opts.body);authCalls.push(['signup',b]);result=b.email==='taken@example.com'?{id:'x',identities:[]}:{id:'cust-1',identities:[{id:'i'}]};}
 else if(u.pathname==='/auth/v1/verify'){const b=JSON.parse(opts.body);authCalls.push(['verify',b]);if(b.token!=='123456'||b.type!=='email')return new Response(JSON.stringify({msg:'Token has expired or is invalid'}),{status:403});result={access_token:'cust-token',refresh_token:'r1',expires_in:3600,user:{id:'cust-1',email:b.email,user_metadata:{name:'Test Buyer'}}};}
 else if(u.pathname==='/auth/v1/token'&&u.searchParams.get('grant_type')==='refresh_token'){const b=JSON.parse(opts.body);authCalls.push(['refresh',b]);if(b.refresh_token!=='r1')return new Response('{}',{status:400});result={access_token:'cust-token',refresh_token:'r2',expires_in:3600};}
 else if(u.pathname==='/auth/v1/token'&&JSON.parse(opts.body).email==='buyer@example.com'){const b=JSON.parse(opts.body);authCalls.push(['password',b.email]);if(b.password!=='right-pass1')return new Response(JSON.stringify({msg:'Invalid login credentials'}),{status:400});result={access_token:'cust-token',refresh_token:'r1',expires_in:3600,user:{id:'cust-1',email:'buyer@example.com',user_metadata:{name:'Test Buyer'}}};}
 else if(u.pathname==='/auth/v1/user'&&opts.headers.Authorization==='Bearer cust-token'){if(opts.method==='PUT'){authCalls.push(['user-put',JSON.parse(opts.body)]);result={};}else result={id:'cust-1',email:'buyer@example.com',user_metadata:{name:'Test Buyer',mobile:'9876543210',has_password:true}};}
 else if(name==='bcc_orders'&&opts.method==='PATCH'){orderPatches.push([u.searchParams.get('user_id'),JSON.parse(opts.body)]);result=null;}
 else if(name==='bcc_orders'&&(u.searchParams.get('user_id')||'').startsWith('eq.guest-'))result=[{id:'BCC-AAAA0001'}];
 else if(name==='bcc_orders'&&u.searchParams.get('id')==='eq.BCC-AAAA0001'&&u.searchParams.get('user_id')==='eq.customer-cust-1')result=[{id:'BCC-AAAA0001',state:'pending',data:{}}];
 else if(name==='bcc_orders'&&u.searchParams.get('user_id')==='eq.customer-cust-1'&&!u.searchParams.has('id'))result=custOrders.filter(o=>!u.searchParams.has('state')||u.searchParams.get('state')==='eq.'+o.state);
 else if(name==='bcc_reviews'){if(opts.method==='POST'){const b=JSON.parse(opts.body);reviewRows.push(b);result=[b];}else{const q=k=>(u.searchParams.get(k)||'').slice(3);result=reviewRows.filter(r=>(!u.searchParams.has('user_id')||r.user_id===q('user_id'))&&(!u.searchParams.has('product')||r.product===q('product')));}}
 else if(name==='bcc_profiles'&&u.searchParams.get('user_id')==='eq.customer-cust-1')result=[{user_id:'customer-cust-1',data:{name:'Saved Name',email:'contact@example.com'}}];
 else if(name==='bcc_order_transition'){transitions.push(JSON.parse(opts.body));result={ok:true};}
 else if(u.pathname==='/auth/v1/token'){let input=JSON.parse(opts.body);if(input.password!=='qa-current-password')return new Response(JSON.stringify({msg:'Invalid credentials'}),{status:403});result={access_token:'good-admin',expires_in:3600,user:{id:uid}};}
 else if(name==='bcc_revoke_admin_sessions'){admin.session_version=(admin.session_version||0)+1;result=null;}
 else if(u.pathname==='/auth/v1/user')result=opts.headers.Authorization==='Bearer good-admin'?{id:uid,user_metadata:{}}:{id:'customer-user',user_metadata:{role:'admin'}};
 else if(name==='bcc_admin')result=u.searchParams.get('auth_user_id')==='eq.customer-user'?[]:[admin];
 else if(name==='bcc_lot_reports')result=fixtureReports;
 else if(name==='bcc_products')result=u.searchParams.has('id')&&u.searchParams.get('id')!=='eq.test-product'?[]:[{id:'test-product',data:product,draft:null,version:1}];
 else if(name==='bcc_batches')result=[{id:'LOT',product:'test-product',available:3,expiry:Math.floor(Date.now()/1000)+86400,state:'released',proof:true,meta:{damaged:1}}];
 else if(name==='bcc_feedback'){const tg=(u.searchParams.get('target')||'').slice(3);if(opts.method==='POST')testerRows.unshift(JSON.parse(opts.body));if(opts.method==='PATCH'){Object.assign(testerRows.find(r=>r.target===tg),JSON.parse(opts.body));result=null;}else{const kd=(u.searchParams.get('kind')||'').slice(3);result=(tg?testerRows.filter(r=>r.target===tg):testerRows).filter(r=>!kd||r.kind===kd);}}
 else if(name==='bcc_reservations')result=[];
 else if(name==='bcc_settings')result=[{id:'flags',data:{checkout_enabled:false}}];
 else if(name==='bcc_expire_holds')result=null;
 else if(name==='bcc_checkout'){const b=JSON.parse(opts.body);checkoutCalls.push(b);result={id:'BCC-0000TEST',state:'pending',total:100,items:b.p_items};}
 return new Response(JSON.stringify(result),{headers:{'Content-Type':'application/json'}});
}});
const signedPart=Buffer.from(JSON.stringify({token:'good-admin',version:0,expires:Math.floor(Date.now()/1000)+3600})).toString('base64url');
const signing=await crypto.subtle.importKey('raw',new TextEncoder().encode('test-service-secret'),{name:'HMAC',hash:'SHA-256'},false,['sign']);
const adminCookie='bcc_admin='+signedPart+'.'+Buffer.from(await crypto.subtle.sign('HMAC',signing,new TextEncoder().encode(signedPart))).toString('hex');
const request=(path,opts={})=>fn(new Request('https://test.supabase.co/functions/v1/operations/api'+path,opts));
let response=await request('/admin');assert.equal(response.status,403);checks++;
response=await request('/admin',{headers:{Cookie:'bcc_admin=pretend-admin'}});assert.equal(response.status,403);checks++;
response=await request('/admin',{headers:{Cookie:adminCookie}});assert.equal(response.status,200);let snap=await response.json();assert.equal(snap.inventory_summary.on_hand,4);assert.equal(snap.inventory_summary.available,3);assert.ok(!('approvals'in snap));assert.ok(!('audit'in snap));checks++;
testerRows=[{user_id:'guest-x',kind:'tester',target:'abcd',data:{note:'Seen by the admin',name:'Asha',page:'/shop'},created:5}];response=await request('/admin',{headers:{Cookie:adminCookie}});snap=await response.json();assert.deepEqual(snap.tester_notes,[{status:'open',note:'Seen by the admin',name:'Asha',page:'/shop',id:'abcd',created:5}]);testerRows=[];checks++;
// Coming Soon sign-ups (22 Dec 2026): the admin gets the addresses, newest first, apart from the tester notes.
{const keep=testerRows;testerRows=[{user_id:'guest-y',kind:'soon',target:'ef01',data:{email:'asha@example.com'},created:9},...keep];response=await request('/admin',{headers:{Cookie:adminCookie}});const sn=await response.json();assert.deepEqual(sn.soon_signups,[{email:'asha@example.com',created:9}]);assert.equal(sn.tester_notes.length,keep.length);testerRows=keep;checks++;}
// Page events (28 Nov 2026): the admin gets the last 30 days counted by name, page and detail; tester notes stay apart.
{const ev=(name,page,detail,created=Math.floor(Date.now()/1000))=>({user_id:'guest-x',kind:'event',target:Math.random().toString(16).slice(2,18),data:{name,page,detail},created});
const keep=testerRows;testerRows=[ev('pdp_section','/omega3-fishoil','Description: Why this amount?'),ev('pdp_section','/omega3-fishoil','Description: Why this amount?'),ev('pdp_view','/omega3-fishoil',''),...keep];
response=await request('/admin',{headers:{Cookie:adminCookie}});const es=await response.json();
assert.deepEqual(es.events,[{name:'pdp_section',page:'/omega3-fishoil',detail:'Description: Why this amount?',count:2},{name:'pdp_view',page:'/omega3-fishoil',detail:null,count:1}]);assert.equal(es.tester_notes.length,keep.length);testerRows=keep;checks++;}
response=await request('/catalog');let catalog=await response.json();assert.equal(catalog.products[0].stock,3);assert.equal(catalog.flags.checkout_enabled,false);checks++;
response=await request('/admin/session');let session=await response.json();assert.equal(session.user.role,'customer');assert.equal(session.configured,true);assert.equal(session.csrf.length,32);checks++;
const cookies=response.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
response=await request('/admin/product_archive',{method:'POST',headers:{Cookie:cookies,'Content-Type':'application/json','X-CSRF-Token':session.csrf,Origin:'https://evil.example'},body:'{}'});assert.equal(response.status,403);checks++;
response=await request('/admin/product_archive',{method:'POST',headers:{Cookie:cookies,'Content-Type':'application/json'},body:'{}'});assert.equal(response.status,403);checks++;
response=await request('/admin/approve',{method:'POST',headers:{Cookie:cookies+'; '+adminCookie,'Content-Type':'application/json','X-CSRF-Token':session.csrf},body:'{}'});assert.equal(response.status,404);checks++;
// Storefront origins: the Vercel site and its branch previews are accepted; lookalikes are not.
const post=(path,body,origin)=>request(path,{method:'POST',headers:{Cookie:cookies,'Content-Type':'application/json','X-CSRF-Token':session.csrf,...(origin?{Origin:origin}:{})},body:JSON.stringify(body)});
response=await post('/bag/quote',{items:[{id:'test-product',quantity:1}]},'https://body-cafe-co-website.vercel.app');assert.equal(response.status,200);let bagQuote=await response.json();assert.match(bagQuote.shipping_rule.note,/more for free shipping/);assert.deepEqual([bagQuote.shipping,bagQuote.shipping_rule.free_from,bagQuote.delivery.cod_fee,bagQuote.delivery.cod_max],[85,1000,130,2500]);assert.ok(!('quick_pins' in bagQuote.delivery));assert.match(bagQuote.tax_note,/inclusive/);checks++;
response=await post('/bag/quote',{items:[{id:'test-product',quantity:1}]},'https://body-cafe-co-website-git-design-concepts-dharmik123.vercel.app');assert.equal(response.status,200);checks++;
response=await post('/bag/quote',{items:[{id:'test-product',quantity:1}]},'https://body-cafe-co-website.vercel.app.evil.example');assert.equal(response.status,403);checks++;
// Guest orders: details are checked before any stock is reserved.
const order={adult:true,method:'prepaid',idempotency_key:'test-order-key-01',items:[{id:'test-product',quantity:1},{id:'test-product',quantity:1}],contact:{name:' Test Buyer ',mobile:'98765 43210',email:'',address:'12 Test Road, Adajan',city:'Surat',state:'Gujarat',pincode:'395009'}};
response=await post('/orders',{});assert.equal(response.status,400);assert.match((await response.json()).error,/18 or older/);checks++;
for(const bad of[{contact:{...order.contact,mobile:'12345'}},{contact:{...order.contact,pincode:'012345'}},{items:[{id:'test-product',quantity:11}]},{method:'wallet'},{idempotency_key:'x'}]){response=await post('/orders',{...order,...bad});assert.ok([400,409].includes(response.status));}checks++;
response=await post('/orders',{...order,expected_total:1});assert.equal(response.status,409);assert.match((await response.json()).error,/Prices in your bag changed/);checks++;
assert.equal(checkoutCalls.length,0);checks++;
response=await post('/orders',order,'https://body-cafe-co-website.vercel.app');assert.equal(response.status,200);assert.equal((await response.json()).id,'BCC-0000TEST');
assert.equal(checkoutCalls.length,1);assert.deepEqual(checkoutCalls[0].p_items,[{id:'test-product',quantity:2}]);assert.equal(checkoutCalls[0].p_contact.mobile,'9876543210');assert.equal(checkoutCalls[0].p_contact.name,'Test Buyer');assert.ok(checkoutCalls[0].p_user.startsWith('guest-'));checks++;
response=await post('/orders/BCC-0000TEST/pay',{});assert.equal(response.status,503);checks++;
response=await request('/admin/product_save',{method:'POST',headers:{Cookie:cookies+'; '+adminCookie,'Content-Type':'application/json','X-CSRF-Token':session.csrf},body:JSON.stringify({product:{...product,price:-1}})});assert.equal(response.status,400);checks++;
response=await request('/admin/product_save',{method:'POST',headers:{Cookie:cookies+'; '+adminCookie,'Content-Type':'application/json','X-CSRF-Token':session.csrf},body:JSON.stringify({product:{...product,id:'not-existing'}})});assert.equal(response.status,403);checks++;
const labelFields={headline:'Editable headline',home_highlight:'800 mg Omega-3',label_front:{category:'Nutraceutical'},label_timing:{morning:'Best'},label_badges:['GMP certified'],supplement_facts:{serving:'1 softgel',notes:['Edited note'],rows:[{name:'Omega-3',amount:'800 mg',rda:'#',active:true,level:0}]}};
assert.equal(validateProduct({...structuredClone(product),...structuredClone(labelFields)}).supplement_facts.rows[0].amount,'800 mg');checks++;
for(const patch of [{home_highlight:'This is more than four words'},{label_timing:[]},{label_badges:'invalid'},{supplement_facts:{rows:[{name:'Iron',amount:'',active:true}]}},{supplement_facts:{rows:[{name:'Iron',amount:'29 mg',active:'true'}]}}]){assert.throws(()=>validateProduct({...structuredClone(product),...patch}));checks++;}
assert.throws(()=>sanitiseImage(new TextEncoder().encode('<svg onload="alert(1)"></svg>')));checks++;
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jvXcAAAAASUVORK5CYII=','base64');
let image=sanitiseImage(png);assert.equal(image.mime,'image/png');assert.equal(image.width,1);assert.equal(image.height,1);checks++;
response=await request('/admin/order_update',{method:'POST',headers:{Cookie:cookies+'; '+adminCookie,'X-CSRF-Token':session.csrf},body:JSON.stringify({id:'NOT-A-REAL-ORDER',state:'paid',remarks:'Payment capture must be refused'})});assert.equal(response.status,400);checks++;
admin.session_version=1;response=await request('/admin',{headers:{Cookie:adminCookie}});assert.equal(response.status,403);admin.session_version=0;checks++;
response=await request('/lots/documents/DOC-0000000000000000');assert.equal(response.status,404);checks++;
response=await request('/catalog-media/CM-0000000000000000');assert.equal(response.status,404);checks++;
response=await request('/admin/product_save',{method:'POST',headers:{Cookie:cookies+'; '+adminCookie,'X-CSRF-Token':session.csrf},body:'invalid json'});assert.equal(response.status,400);checks++;
fixtureReports=[{id:'LR-test',product:'test-product',lot:'LOT',state:'published',version:1,published:1,record:{title:'Image-only public report',presentation:{show_documents:true,show_summary:false,show_results:false,show_lab:false,show_dates:false},summary:'Private summary',results:[{parameter:'Test',result:'10',assessment:'meets'}],lab:{name:'Private lab'},lab_sample_ref:'private reference',commissioned_by:'Private commissioner',manufactured:'2026-01-01',expiry:'2027-01-01',dates:{issued:'2026-01-02'}}}];
response=await request('/lots?product=test-product&lot=LOT');const publicLot=await response.json();assert.equal(publicLot.current.assessment.overall,'none');assert.equal(publicLot.current.assessment.total,0);assert.equal(publicLot.current.record.commissioned_by,'');assert.equal(publicLot.current.record.manufactured,null);assert.equal(publicLot.current.record.summary,'');checks++;
response=await request('/admin/login',{method:'POST',headers:{Cookie:cookies,'X-CSRF-Token':session.csrf},body:JSON.stringify({username:'bodycafe.com',password:'wrong-password'})});assert.equal(response.status,403);checks++;
response=await request('/admin/login',{method:'POST',headers:{Cookie:cookies,'X-CSRF-Token':session.csrf},body:JSON.stringify({username:'bodycafe.com',password:'qa-current-password'})});assert.equal(response.status,200);const loginCookies=response.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');checks++;
response=await request('/admin/session',{headers:{Cookie:loginCookies}});let loginSession=await response.json();assert.equal(loginSession.user.role,'admin');checks++;
response=await request('/admin/password',{method:'POST',headers:{Cookie:loginCookies,'X-CSRF-Token':loginSession.csrf},body:JSON.stringify({current_password:'qa-current-password',new_password:'qa-replacement-password-123'})});assert.equal(response.status,200);checks++;
response=await request('/admin',{headers:{Cookie:loginCookies}});assert.equal(response.status,403);checks++;
// Customer accounts: email codes and passwords through Supabase Auth.
const jar=r=>r.headers.getSetCookie().map(c=>c.split(';')[0]).join('; ');
let guestRes=await request('/session'),guest=await guestRes.json(),guestCookies=jar(guestRes);
const cpost=(path,body,ck=guestCookies,csrf=guest.csrf)=>request(path,{method:'POST',headers:{Cookie:ck,'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify(body)});
response=await cpost('/auth/otp',{mobile:'9876543210'});assert.equal(response.status,400);assert.equal((await response.json()).reason,'sms_unavailable');checks++;
response=await cpost('/auth/otp',{email:'nobody@example.com'});assert.equal((await response.json()).reason,'unknown_email');checks++;
response=await cpost('/auth/otp',{email:' Buyer@Example.com '});assert.equal(response.status,200);let otp=await response.json();assert.equal(otp.destination,'bu•••@example.com');assert.equal(otp.channel,'email');assert.deepEqual(authCalls.at(-1),['otp',{email:'buyer@example.com',create_user:false}]);checks++;
response=await cpost('/auth/otp',{email:'slow@example.com'});assert.equal(response.status,429);assert.equal((await response.json()).reason,'resend_wait');checks++;
response=await cpost('/auth/signup',{name:'Test Buyer',mobile:'9876543210',email:''});assert.equal(response.status,400);assert.ok((await response.json()).fields.email);checks++;
response=await cpost('/auth/signup',{name:'Test Buyer',email:'taken@example.com',password:'right-pass1'});assert.equal(response.status,409);assert.equal((await response.json()).reason,'exists');checks++;
response=await cpost('/auth/signup',{name:'New Buyer',mobile:'98765 43210',email:'new@example.com'});assert.equal(response.status,400);assert.deepEqual((await response.json()).fields,{password:'Choose a password.'});checks++; // a password is required (16 Nov 2026)
response=await cpost('/auth/signup',{name:'New Buyer',mobile:'98765 43210',email:'new@example.com',password:'new-pass12'});assert.equal(response.status,200);assert.deepEqual(authCalls.at(-1),['signup',{email:'new@example.com',password:'new-pass12',data:{name:'New Buyer',mobile:'9876543210',has_password:true}}]);checks++;
response=await cpost('/auth/verify',{email:'buyer@example.com',code:'000000'});assert.equal(response.status,400);assert.equal((await response.json()).reason,'expired');checks++;
response=await cpost('/auth/verify',{email:'buyer@example.com',code:'123456'});assert.equal(response.status,200);let signed=await response.json();
assert.equal(signed.claimed_orders,1);assert.equal(orderPatches.at(-1)[1].user_id,'customer-cust-1');assert.ok(orderPatches.at(-1)[0].startsWith('eq.guest-'));
const sealed=response.headers.getSetCookie().find(c=>c.startsWith('bcc_customer='));assert.ok(sealed&&!sealed.includes('cust-token')&&sealed.includes('HttpOnly')&&sealed.includes('Max-Age=2592000'));checks++;
let custCookies=guestCookies+'; '+jar(response);
response=await request('/session',{headers:{Cookie:custCookies}});let custSession=await response.json();assert.equal(custSession.user.id,'customer-cust-1');assert.equal(custSession.user.email,'buyer@example.com');checks++;
// An access token near its end is renewed with the refresh token, and the cookie is replaced.
const stale=Buffer.from(JSON.stringify({token:'old',refresh:'r1',exp:Math.floor(Date.now()/1000)-5,expires:Math.floor(Date.now()/1000)+999})).toString('base64url');
const staleCookie='bcc_customer='+stale+'.'+Buffer.from(await crypto.subtle.sign('HMAC',signing,new TextEncoder().encode(stale))).toString('hex');
response=await request('/session',{headers:{Cookie:staleCookie}});assert.equal((await response.json()).user.id,'customer-cust-1');assert.ok(response.headers.getSetCookie().some(c=>c.startsWith('bcc_customer=')));assert.equal(authCalls.filter(c=>c[0]==='refresh').length,1);checks++;
response=await request('/session',{headers:{Cookie:'bcc_customer=cust-token'}});assert.ok((await response.json()).user.id.startsWith('guest-'));checks++; // raw tokens are not accepted
response=await cpost('/auth/password',{identifier:'buyer@example.com',password:'wrong'});assert.equal(response.status,403);checks++;
response=await cpost('/auth/password',{identifier:'buyer@example.com',password:'right-pass1'});assert.equal(response.status,200);checks++;
response=await cpost('/profile/password',{password:'new-pass12'});assert.equal(response.status,403);checks++; // a guest can't
response=await cpost('/profile/password',{password:'short'},custCookies,custSession.csrf);assert.equal(response.status,400);
response=await cpost('/profile/password',{password:'new-pass12'},custCookies,custSession.csrf);assert.equal(response.status,200);assert.deepEqual(authCalls.at(-1),['user-put',{password:'new-pass12',data:{has_password:true}}]);checks++;
// Reviews: only a signed-in customer with a delivered order for the product, once; held for moderation; never shown until published.
const elig=async(ck)=>(await (await request('/reviews/eligibility?product=test-product',{headers:{Cookie:ck}})).json()).state;
assert.equal(await elig(guestCookies),'sign_in');assert.equal(await elig(custCookies),'no_purchase');checks++;
custOrders=[{id:'BCC-REV00001',state:'shipped',created:1,data:{items:[{id:'test-product',quantity:1}]}}];assert.equal(await elig(custCookies),'not_delivered');checks++;
const goodReview={product:'test-product',rating:2,title:'Fine',text:'Easy to take each morning.',request_id:'rq-1'};
response=await cpost('/reviews',goodReview,custCookies,custSession.csrf);assert.equal(response.status,403);checks++; // not delivered yet
response=await cpost('/reviews',goodReview);assert.equal(response.status,401);checks++; // a guest can't
custOrders[0].state='delivered';assert.equal(await elig(custCookies),'eligible');checks++;
for(const bad of[{rating:0},{rating:4.5},{text:'short'},{title:'ab'},{display_name:'x'},{incentive:'paid'},{media:['IMG-1']},{product:'nope'}]){response=await cpost('/reviews',{...goodReview,...bad},custCookies,custSession.csrf);assert.equal(response.status,400,JSON.stringify(bad));}checks++;
response=await cpost('/reviews',{...goodReview,state:'published'},custCookies,custSession.csrf);assert.equal(response.status,200);let rv=await response.json();assert.equal(rv.state,'pending_moderation');
assert.equal(reviewRows.length,1);assert.equal(reviewRows[0].user_id,'customer-cust-1');assert.equal(reviewRows[0].order_id,'BCC-REV00001');assert.equal(reviewRows[0].data.state,'pending_moderation');assert.equal(reviewRows[0].data.display_name,'Verified customer');checks++;
response=await cpost('/reviews',goodReview,custCookies,custSession.csrf);assert.equal((await response.json()).idempotent,true);checks++; // the same submission again
response=await cpost('/reviews',{...goodReview,request_id:'rq-2'},custCookies,custSession.csrf);assert.equal(response.status,409);assert.equal(reviewRows.length,1);checks++;
assert.equal(await elig(custCookies),'already_reviewed');checks++;
response=await request('/reviews?product=test-product');assert.equal((await response.json()).reviews.length,0);checks++; // waiting for moderation
reviewRows[0].data.state='published';response=await request('/reviews?product=test-product');let pub=(await response.json()).reviews;assert.equal(pub.length,1);assert.equal(pub[0].verified,true);assert.ok(!('request_id'in pub[0]));checks++;
custOrders=[];reviewRows=[];
response=await request('/account',{headers:{Cookie:custCookies}});let acct=await response.json();assert.equal(acct.profile.name,'Saved Name');assert.equal(acct.profile.email,'buyer@example.com');assert.equal(acct.profile.has_password,true);checks++;
response=await cpost('/orders/BCC-AAAA0001/cancel',{},custCookies,custSession.csrf);assert.equal(response.status,200);assert.equal(transitions.at(-1).p_target,'cancelled');assert.equal(transitions.at(-1).p_id,'BCC-AAAA0001');checks++;
response=await cpost('/orders/BCC-BBBB0002/cancel',{},custCookies,custSession.csrf);assert.equal(response.status,404);checks++;
// Tester feedback (17 Nov 2026): a note is saved with its page and shown to the admin; bad input and off-site pages are refused.
response=await cpost('/tester-feedback',{note:'The pack cards are clear.',name:'Asha',page:'/omega3-fishoil?design=e',page_name:'Omega-3 Fish Oil',section:'Frequently <b>bought with',design:'Part 2',screen:'375×812'});assert.equal(response.status,200);assert.equal(testerRows[0].data.section,'Frequently  b bought with');assert.equal(testerRows[0].data.page_name,'Omega-3 Fish Oil');
assert.equal(testerRows[0].kind,'tester');assert.equal(testerRows[0].data.page,'/omega3-fishoil?design=e');assert.match(testerRows[0].target,/^[a-f0-9]{16}$/);checks++;
for(const bad of [{note:'ok',page:'/'},{note:'x'.repeat(2001),page:'/'},{note:'Fine note',page:'//evil.example/x'},{note:'Fine note',page:'https://evil.example'},{note:'Fine note',page:'/',name:'n'.repeat(61)},{note:'Fine note',page:'/',screen:'<b>'},{note:'Fine note',page:'/',section:'s'.repeat(81)}]){response=await cpost('/tester-feedback',bad);assert.equal(response.status,400);checks++;}
assert.equal(testerRows.length,1);
response=await request('/tester-feedback?page='+encodeURIComponent('/omega3-fishoil?part=5'),{headers:{Cookie:guestCookies}});assert.equal(response.status,200);assert.deepEqual((await response.json()).notes.map(n=>[n.note,n.name,n.status,Object.keys(n).length]),[['The pack cards are clear.','Asha','open',10]]);checks++;
response=await request('/tester-feedback',{headers:{Cookie:guestCookies}});const allNotes=(await response.json()).notes;assert.equal(allNotes.length,1);
response=await cpost('/tester-feedback/status',{id:allNotes[0].id,status:'resolved'});assert.equal(response.status,200);assert.equal(testerRows[0].data.status,'resolved');assert.equal(testerRows[0].data.note,'The pack cards are clear.');checks++;
response=await cpost('/tester-feedback/status',{id:allNotes[0].id,status:'done'});assert.equal(response.status,400);response=await cpost('/tester-feedback/status',{id:'0'.repeat(16),status:'open'});assert.equal(response.status,404);checks++;
response=await request('/tester-feedback?page=/shop',{headers:{Cookie:guestCookies}});assert.deepEqual((await response.json()).notes,[]);response=await request('/tester-feedback?page=//evil.example',{headers:{Cookie:guestCookies}});assert.equal(response.status,400);checks++;
// A comment pinned to a spot on the page: saved with its element, its place inside it and the words it quotes; same rules as app/server.py.
response=await cpost('/tester-feedback',{note:'This heading is cut off.',page:'/shop',design:'Part 2',pin:{sel:'#main > section:nth-of-type(2) > h2:nth-of-type(1)',x:0.25,y:0.5,text:'Pick your <b>pack',hl:1,extra:'dropped'}});assert.equal(response.status,200);
assert.deepEqual(testerRows[0].data.pin,{sel:'#main > section:nth-of-type(2) > h2:nth-of-type(1)',x:0.25,y:0.5,text:'Pick your  b pack',hl:true});
response=await request('/tester-feedback?page=/shop',{headers:{Cookie:guestCookies}});{const [n]=(await response.json()).notes;assert.deepEqual([n.design,n.pin],['Part 2',testerRows[0].data.pin]);}checks++;
for(const pin of ['top left',[],{sel:'h2',x:2,y:0},{sel:'h2',x:'0.5',y:0},{sel:'h2',y:0},{sel:'a[href="x"]',x:0,y:0},{sel:'h2,script',x:0,y:0},{sel:'h'.repeat(401),x:0,y:0},{sel:'h2',x:0,y:0,text:'t'.repeat(201)},{sel:'',x:0,y:0,text:''}]){response=await cpost('/tester-feedback',{note:'Fine note',page:'/',pin});assert.equal(response.status,400);checks++;}
assert.equal(testerRows.length,2);testerRows.shift();
// Coming Soon sign-ups (22 Dec 2026): an address is kept in bcc_feedback as kind 'soon', once, whatever its capitals; five new ones an hour.
{const before=testerRows.length;
response=await cpost('/soon',{email:' Asha@Example.com '});assert.equal(response.status,200);assert.deepEqual(await response.json(),{ok:true});
assert.equal(testerRows[0].kind,'soon');assert.deepEqual(testerRows[0].data,{email:'Asha@Example.com'});assert.match(testerRows[0].target,/^[a-f0-9]{32}$/);
response=await cpost('/soon',{email:'asha@example.com'});assert.equal(response.status,200);assert.equal(testerRows.length,before+1);checks++;
for(const bad of ['','asha','asha@','@example.com','asha@example','a b@example.com','a'.repeat(250)+'@example.com',7,null]){response=await cpost('/soon',{email:bad});assert.equal(response.status,400);}
response=await cpost('/soon',{});assert.equal(response.status,400);assert.equal(testerRows.length,before+1);checks++;
response=await request('/soon',{method:'POST',headers:{Cookie:guestCookies,'Content-Type':'application/json'},body:JSON.stringify({email:'nocsrf@example.com'})});assert.equal(response.status,403);
for(let i=0;i<4;i++){response=await cpost('/soon',{email:'p'+i+'@example.com'});assert.equal(response.status,200);}
response=await cpost('/soon',{email:'p5@example.com'});assert.equal(response.status,429);response=await cpost('/soon',{email:'P0@example.com'});assert.equal(response.status,200);
assert.equal(testerRows.filter(r=>r.kind==='soon').length,5);testerRows=testerRows.filter(r=>r.kind!=='soon');assert.equal(testerRows.length,before);checks++;}
for(let i=0;i<29;i++)testerRows.push({...testerRows[0]});response=await cpost('/tester-feedback',{note:'One too many',page:'/'});assert.equal(response.status,429);checks++;
// Page events (28 Nov 2026): kept in bcc_feedback as kind 'event' with the page (no query) and a short detail; counted for the admin.
testerRows.length=0;
response=await cpost('/events',{name:'pdp_view',page:'/omega3-fishoil?design=e&part=5'});assert.equal(response.status,200);
assert.deepEqual([testerRows[0].kind,testerRows[0].data],['event',{name:'pdp_view',page:'/omega3-fishoil',detail:''}]);checks++;
response=await cpost('/events',{name:'pdp_section',page:'/omega3-fishoil',detail:'Description: Why this amount?'});assert.equal(response.status,200);
response=await cpost('/events',{name:'pdp_section',page:'/omega3-fishoil',detail:'Description: Why this amount?'});assert.equal(response.status,200);
for(const bad of [{name:'pdp_unknown'},{name:'pdp_view',page:'//evil.example'},{name:'pdp_view',page:'https://x.test/'},{name:'pdp_section',detail:'<script>'},{name:'pdp_section',detail:'x'.repeat(61)}]){response=await cpost('/events',bad);assert.equal(response.status,400);checks++;}
for(let i=0;i<297;i++)testerRows.push({...testerRows[0]});response=await cpost('/events',{name:'pdp_view',page:'/'});assert.equal(response.status,429);checks++;
testerRows.length=0;
assert.ok(calls.every(c=>!JSON.stringify(c.opts.body||'').includes('test-service-secret')));checks++;
console.log(`${checks} hosted API, authorization, sales and image checks passed.`);

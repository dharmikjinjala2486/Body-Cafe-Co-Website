/* Shipneer and Shiprocket on the hosted API (supabase/functions/operations/shipping.js, the ship_* routes in core.js and
   supabase/migrations/202611120002_shipping.sql). The handler runs against a real in-memory Postgres with every
   migration applied; only Shipneer itself and sign-in are stand-ins. Run: node deploy/supabase-tests/test-shipping.mjs */
import {PGlite} from '@electric-sql/pglite';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHandler} from '../../supabase/functions/operations/core.js';
import {stateCode, stateName, istEpoch, defaultParcel, deliveryDays, orderPayload, srGstSplit, codSplit} from '../../supabase/functions/operations/shipping.js';
let checks = 0;
const fail = (m, s) => Object.assign(new Error(m), {status: s});

// Pure helpers agree with app/shipping.py.
assert.equal(stateCode('gujarat', fail), 'GJ'); assert.equal(stateCode('Jammu & Kashmir', fail), 'JK'); assert.equal(stateCode('MH', fail), 'MH'); assert.equal(stateCode(' New Delhi. ', fail), 'DL');
assert.throws(() => stateCode('Atlantis', fail), /recognised Indian state/); assert.throws(() => stateName('Atlantis', fail), /Choose your state/); assert.equal(stateName('dd', fail), 'Dadra and Nagar Haveli and Daman and Diu'); checks++;
assert.equal(istEpoch('04/11/26 19:29:00'), Date.UTC(2026, 10, 4, 13, 59, 0) / 1000); assert.equal(istEpoch('2026-11-04 19:29:00'), istEpoch('04-11-2026 19:29:00')); assert.equal(istEpoch('soon'), null); checks++;
assert.deepEqual(defaultParcel([{quantity: 2}]), {weight_g: 500, length: 11, width: 7, height: 4}); assert.deepEqual(defaultParcel([{quantity: 3}]), {weight_g: 500, length: 11, width: 7, height: 4}); checks++; // one parcel for every order
assert.deepEqual(deliveryDays('395001'), [2, 3]); assert.deepEqual(deliveryDays('400001'), [3, 5]); assert.deepEqual(deliveryDays('744101'), [5, 8]); assert.deepEqual(deliveryDays('110001'), [4, 6]); checks++;
const long = orderPayload('BCC-1', {contact: {name: 'A', mobile: '9876543210', address: 'Flat 12, Sunrise Residency, Near the old water tank and the municipal garden, Opposite the State Bank branch, Ring Road, Adajan', city: 'Surat', state: 'Gujarat', pincode: '395009'}, items: [{id: 'p', name: 'P', quantity: 2, unit_price: 500}], total: 1000}, {weight_g: 400, length: 15, width: 10, height: 8}, 1793000000, 4242, 'PICK', fail);
assert.ok(long.delivery.address_line1.length <= 100 && long.delivery.address_line2.length > 0); assert.equal(long.order.order_id, 4242); assert.equal(long.order.order_number, 'BCC-1'); assert.equal(long.items[0].weight, 0.2); assert.match(long.order.date, /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d$/); checks++;

// A real database with every migration.
const db = new PGlite();
await db.exec('create role anon;create role authenticated;create role service_role;');
for (const f of (await fs.readdir(new URL('../../supabase/migrations/', import.meta.url))).filter(f => f.endsWith('.sql')).sort()) await db.exec(await fs.readFile(new URL('../../supabase/migrations/' + f, import.meta.url), 'utf8'));
await db.exec(await fs.readFile(new URL('../../supabase/migrations/202611120002_shipping.sql', import.meta.url), 'utf8')); checks++; // repeatable
await db.exec(await fs.readFile(new URL('../../supabase/migrations/202612090001_shiprocket.sql', import.meta.url), 'utf8')); checks++; // the current routine again, also repeatable
const one = async (sql, args = []) => (await db.query(sql, args)).rows[0];
const future = Math.floor(Date.now() / 1000) + 86400 * 90;
await db.query('insert into bcc_products(id,data) values($1,$2)', ['test-product', {id: 'test-product', name: 'Test product', sku: 'TEST-1', price: 899, published: true}]);
await db.query("insert into bcc_batches(id,product,expiry,available,state,proof) values('LOT1','test-product',$1,40,'released',true)", [future]);
await db.query("update bcc_settings set data=jsonb_set(data,'{checkout_enabled}','true') where id='flags'");

// PostgREST, sign-in and Shipneer stand-ins.
const KEY = 'shipneer-secret-key-000', uid = '00000000-0000-4000-8000-000000000001';
let shipCalls = [], shipReply = {}, down = false, srCalls = [], srReply = {}, srLogins = 0;
const SR = {shiprocketEmail: 'api@example.test', shiprocketPassword: 'api-user-password', shiprocketPickup: 'Por'};
const courierList = [{courier_name: ' Delhivery 0.5Kg', courier_code: 'DL5', rate: {price: 50, gst: 9, rate: 59}}, {courier_name: 'Xpressbees 0.5Kg', courier_code: 'XB5', rate: {price: 40, gst: 7.2, rate: 47.2}}, {courier_name: 'No code'}];
const fetchStub = async (url, opts = {}) => {
  const u = new URL(url), name = u.pathname.split('/').pop(), reply = (x, status = 200) => new Response(JSON.stringify(x), {status, headers: {'Content-Type': 'application/json'}});
  if (u.hostname === 'shipneer.com') {
    assert.equal(opts.headers['X-API-KEY'], KEY);
    const body = opts.body ? JSON.parse(opts.body) : null; shipCalls.push({endpoint: name, body, query: Object.fromEntries(u.searchParams)});
    if (down) throw new TypeError('network down');
    const r = shipReply[name]; return typeof r === 'function' ? r(body, u) : reply(r);
  }
  if (u.hostname === 'labels.example') return new Response('%PDF-1.4 shiprocket label', {headers: {'Content-Type': 'application/pdf'}});
  if (u.hostname === 'apiv2.shiprocket.in') {
    const path = u.pathname.split('/v1/external/')[1], body = opts.body ? JSON.parse(opts.body) : null; srCalls.push({path, body, query: Object.fromEntries(u.searchParams), auth: opts.headers.Authorization});
    if (path === 'auth/login') { srLogins++; return body.email === SR.shiprocketEmail && body.password === SR.shiprocketPassword ? reply({token: 'SRTOKEN-' + srLogins}) : reply({message: 'Invalid email and password combination'}, 400); }
    assert.equal(opts.headers.Authorization, 'Bearer SRTOKEN-' + srLogins);
    const r = srReply[path.startsWith('courier/track/awb/') ? 'track' : path]; return typeof r === 'function' ? r(body, u) : r === null ? new Response(null, {status: 204}) : reply(r);
  }
  if (u.pathname === '/auth/v1/user') return reply({id: uid, user_metadata: {}});
  if (u.pathname.startsWith('/auth/v1/admin/users/')) return reply({id: uid, email: 'admin@example.test'});
  if (name === 'bcc_admin') return reply([{auth_user_id: uid, username: 'bodycafe.com'}]);
  if (u.pathname.startsWith('/rest/v1/rpc/')) {
    const args = JSON.parse(opts.body || '{}'), keys = Object.keys(args);
    try { const r = await db.query(`select public.${name}(${keys.map((k, i) => `${k} => $${i + 1}`).join(',')}) r`, keys.map(k => args[k])); return reply(r.rows[0].r ?? null); }
    catch (e) { return reply({message: e.message}, 400); }
  }
  if (u.pathname.startsWith('/rest/v1/bcc_')) {
    const where = [], vals = [];
    for (const [k, v] of u.searchParams) if (v.startsWith('eq.')) { vals.push(v.slice(3)); where.push(`${k}::text=$${vals.length}`); }
    return reply((await db.query(`select * from public.${name}${where.length ? ' where ' + where.join(' and ') : ''}`, vals)).rows);
  }
  return reply([]);
};
const make = (shipneerKey, more = {}) => createHandler({url: 'https://test.supabase.co', serviceKey: 'test-service-secret', origin: 'https://body-cafe-co-website.vercel.app', shipneerKey, ...more, fetch: fetchStub, wait: async () => {}});
const fn = make(KEY), off = make('');
const call = (handler, path, opts = {}) => handler(new Request('https://test.supabase.co/functions/v1/operations/api' + path, opts));

// Sessions: a shopper (guest) and the administrator.
const guestRes = await call(fn, '/session'), guest = await guestRes.json(), guestCookies = guestRes.headers.getSetCookie().map(c => c.split(';')[0]).join('; ');
const signedPart = Buffer.from(JSON.stringify({token: 'good-admin', version: 0, expires: Math.floor(Date.now() / 1000) + 3600})).toString('base64url');
const signing = await crypto.subtle.importKey('raw', new TextEncoder().encode('test-service-secret'), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
const adminCookie = 'bcc_admin=' + signedPart + '.' + Buffer.from(await crypto.subtle.sign('HMAC', signing, new TextEncoder().encode(signedPart))).toString('hex');
const adminRes = await call(fn, '/admin/session', {headers: {Cookie: adminCookie}}), adminSession = await adminRes.json();
assert.equal(adminSession.user.role, 'admin');
const adminCookies = [adminCookie, ...adminRes.headers.getSetCookie().map(c => c.split(';')[0])].join('; ');
const get = (path, cookies = guestCookies, handler = fn) => call(handler, path, {headers: {Cookie: cookies}});
const post = (path, body, cookies = adminCookies, csrf = adminSession.csrf, handler = fn) => call(handler, path, {method: 'POST', headers: {Cookie: cookies, 'Content-Type': 'application/json', 'X-CSRF-Token': csrf, Origin: 'https://body-cafe-co-website.vercel.app'}, body: JSON.stringify(body)});
let seen = '';
const read = async r => { const t = await r.text(); seen += t; try { return JSON.parse(t); } catch { return t; } };

// ---------- Pincode check
shipReply.rate_calculator = {status: 'success', courier_list: courierList};
let r = await get('/delivery?pincode=395001', guestCookies, off), j = await read(r);
assert.equal(j.status, 'unknown'); assert.equal(j.fee, 85); assert.equal(j.free_from, 1000); assert.equal(j.fast, false); assert.equal(shipCalls.length, 0); checks++;
r = await get('/delivery?pincode=012345'); j = await read(r); assert.equal(r.status, 400); assert.equal(j.field, 'pincode'); checks++;
r = await get('/delivery?pincode=395001'); j = await read(r);
assert.equal(r.status, 200); assert.equal(j.status, 'yes'); assert.deepEqual(j.days, [2, 3]); assert.equal(j.fee, 85);
assert.deepEqual(shipCalls[0].body, {pickup_pin: '391243', destination_pin: '395001', weight: 500, length: 11, width: 7, height: 4, shipment_type: 'P', shipment_value: 1000}); checks++;
r = await get('/delivery?pincode=395001'); j = await read(r); assert.equal(j.status, 'yes'); assert.equal(shipCalls.length, 2); assert.equal(shipCalls[1].body.shipment_type, 'C'); assert.equal(j.cod, true); checks++; // one prepaid and one cash-on-delivery check, then answered from the cache
shipReply.rate_calculator = () => new Response(JSON.stringify({status: 'error', message: 'destination_pin is not serviceable'}), {status: 400});
j = await read(await get('/delivery?pincode=999999')); assert.equal(j.status, 'no'); assert.ok(!('days' in j)); checks++;
down = true; j = await read(await get('/delivery?pincode=560001')); assert.equal(j.status, 'unknown'); down = false;
shipReply.rate_calculator = {status: 'success', courier_list: courierList};
j = await read(await get('/delivery?pincode=560001')); assert.equal(j.status, 'yes'); checks++; // an outage is not remembered
await db.query("update bcc_chat_usage set count=30 where scope=$1", ['d:' + guest.user.id]);
r = await get('/delivery?pincode=600001'); assert.equal(r.status, 429); await read(r);
j = await read(await get('/delivery?pincode=395001')); assert.equal(j.status, 'yes'); checks++; // cached answers stay free

// ---------- Orders: placed by the shopper, paid, then booked by staff.
const contact = {name: 'Test Buyer', mobile: '9876543210', email: 'buyer@example.com', address: 'Test address 123', city: 'Surat', state: 'Gujarat', pincode: '395001'};
let n = 0;
const order = async (qty = 2) => { const o = (await one('select bcc_checkout($1,$2,$3,$4) r', [guest.user.id, 'checkout-key-' + String(++n).padStart(2, '0'), [{id: 'test-product', quantity: qty}], contact])).r; await db.query('select bcc_order_transition($1,$2,$3,$4)', [o.id, 'paid', 'store-owner', 'Payment received (test)']); return o.id; };
const row = async id => one('select state,data from bcc_orders where id=$1', [id]);
const A = await order(2);
shipReply.add_order = {status: 'success', chargeable_weight: 0.5, courier_list: courierList};

r = await post('/admin/ship_quote', {id: A}, guestCookies, guest.csrf); assert.equal(r.status, 403); await read(r); checks++;
r = await post('/admin/ship_quote', {id: A}, adminCookies, adminSession.csrf, off); assert.equal(r.status, 503); await read(r); checks++;
r = await post('/admin/ship_quote', {id: A, weight_g: 5}); assert.equal(r.status, 400); await read(r); checks++;
shipCalls = [];
r = await post('/admin/ship_quote', {id: A, weight_g: 420, length: 16, width: 11, height: 9}); j = await read(r);
assert.equal(r.status, 200); assert.deepEqual(j.couriers.map(c => c.code), ['XB5', 'DL5']); assert.equal(j.couriers[1].name, 'Delhivery 0.5Kg');
let sent = shipCalls[0].body, saved = (await row(A)).data.shipneer;
assert.equal(shipCalls[0].endpoint, 'add_order'); assert.equal(typeof sent.order.order_id, 'number'); assert.equal(sent.order.order_number, A); assert.equal(sent.delivery.state, 'GJ'); assert.equal(sent.delivery.phone, '919876543210');
assert.equal(sent.weight, 0.42); assert.equal(sent.pickup_id, '3c87da04d17a04279e35ebfbf6cf44455f4aa3'); assert.equal(sent.items[0].qty, 2); assert.equal(sent.order.cod_collect, 0);
assert.equal(saved.ship_id, sent.order.order_id); assert.equal(saved.couriers.length, 2); assert.equal(saved.parcel.weight_g, 420); assert.ok(saved.quoted > 0); checks++;
r = await post('/admin/ship_quote', {id: A}); await read(r); assert.ok(shipCalls[1].body.order.order_id > sent.order.order_id); checks++; // every price request gets a fresh number

// Booking: a wrong code, a Shipneer refusal that frees the order, a claim in progress, then the booking itself.
shipCalls = [];
r = await post('/admin/ship_book', {id: A, code: 'NOPE'}); j = await read(r); assert.equal(r.status, 400); assert.match(j.error, /Choose a courier/); assert.equal(shipCalls.length, 0); checks++;
shipReply.book_parcel = () => new Response(JSON.stringify({status: 'error', message: 'Insufficient wallet balance'}), {status: 400});
r = await post('/admin/ship_book', {id: A, code: 'XB5'}); j = await read(r); assert.equal(r.status, 502); assert.match(j.error, /Insufficient wallet balance/);
assert.equal((await row(A)).state, 'paid'); assert.ok(!('booking' in (await row(A)).data.shipneer)); checks++;
await db.query("update bcc_orders set data=jsonb_set(data,'{shipneer,booking}',to_jsonb(extract(epoch from now())::bigint)) where id=$1", [A]);
r = await post('/admin/ship_book', {id: A, code: 'XB5'}); j = await read(r); assert.match(j.error, /already in progress/); checks++;
await db.query("update bcc_orders set data=data #- '{shipneer,booking}' where id=$1", [A]);
shipReply.book_parcel = {status: 'success', awb_number: 14344000111, courier_name: 'Xpressbees ', shipneer_ordref: 'ORDREF-A', courier_charge: 47.2};
shipCalls = []; const latestShipId = (await row(A)).data.shipneer.ship_id;
r = await post('/admin/ship_book', {id: A, code: 'XB5'}); j = await read(r);
assert.equal(r.status, 200); assert.deepEqual(j, {ok: true, awb: '14344000111', courier: 'Xpressbees'}); assert.deepEqual(shipCalls[0].body, {order_id: latestShipId, book_code: 'XB5'});
let a = await row(A);
assert.equal(a.state, 'shipped'); assert.equal(a.data.provider, 'Xpressbees'); assert.equal(a.data.tracking, '14344000111'); assert.equal(a.data.tracking_status, 'Booked');
assert.equal(a.data.shipneer.ordref, 'ORDREF-A'); assert.ok(!('couriers' in a.data.shipneer) && !('booking' in a.data.shipneer)); assert.equal(a.data.shipneer.rate, 47.2);
assert.equal(a.data.history.at(-1).state, 'shipped'); assert.match(a.data.internal_notes.at(-1).text, /Shipneer booking ORDREF-A/); checks++;
r = await post('/admin/ship_book', {id: A, code: 'XB5'}); j = await read(r); assert.equal(r.status, 400); assert.match(j.error, /Only paid or packing|already booked/); assert.equal(shipCalls.length, 1); checks++;
r = await post('/admin/ship_quote', {id: A}); await read(r); assert.equal(r.status, 400); checks++;
r = await post('/admin/order_update', {id: A, state: 'cancelled', remarks: 'Cancel by hand'}); j = await read(r); assert.equal(r.status, 409); assert.match(j.error, /Cancel the booking first/); checks++;

// The shopper sees tracking, never the Shipneer record or staff notes.
j = await read(await get('/orders/' + A + '/status'));
assert.equal(j.state, 'shipped'); assert.equal(j.tracking, '14344000111'); assert.ok(!('shipneer' in j) && !('internal_notes' in j)); checks++;
j = await read(await get('/account')); assert.ok(JSON.stringify(j).includes(A)); assert.ok(!JSON.stringify(j).includes('ORDREF-A')); checks++;

// Label: staff only, fetched here so the key stays on the server.
shipReply.print_label = () => new Response(new Uint8Array([37, 80, 68, 70, 45]), {headers: {'Content-Type': 'application/pdf; charset=binary'}});
r = await get('/admin/shipping-label/' + A); assert.equal(r.status, 403); await read(r);
shipCalls = []; r = await get('/admin/shipping-label/' + A, adminCookies);
assert.equal(r.status, 200); assert.equal(r.headers.get('Content-Type'), 'application/pdf'); assert.deepEqual([...new Uint8Array(await r.arrayBuffer())], [37, 80, 68, 70, 45]); assert.deepEqual(shipCalls[0].query, {u: KEY, ord: 'ORDREF-A'}); checks++;
const B = await order(1);
r = await get('/admin/shipping-label/' + B, adminCookies); assert.equal(r.status, 404); await read(r); checks++;

// Tracking: in transit, then delivered (the order closes itself).
const tracking = (status, events) => ({status: 'success', data: {awb: '14344000111', courier: 'Xpressbees', status, tracking: events}});
shipReply.track_parcel = tracking('In Transit', [{datetime: '11/11/26 09:00:00', location: 'SURAT HUB', notes: 'In Transit'}, {datetime: '10/11/26 18:00:00', location: 'vadodara', notes: 'Picked Up'}, {datetime: '', notes: ''}]);
r = await post('/admin/ship_track', {id: A}); j = await read(r);
assert.equal(j.state, 'shipped'); assert.equal(j.status, 'In Transit'); assert.equal(j.events.length, 2); assert.equal(j.events[0].location, 'Surat Hub'); assert.ok(j.events[0].at > j.events[1].at); checks++;
shipReply.track_parcel = tracking('Delivered', [{datetime: '12/11/26 13:15:00', location: 'Surat', notes: 'Delivered'}, {datetime: '11/11/26 09:00:00', location: 'Surat Hub', notes: 'In Transit'}]);
r = await post('/admin/ship_track', {id: A}); j = await read(r); a = await row(A);
assert.equal(j.state, 'delivered'); assert.equal(a.state, 'delivered'); assert.equal(a.data.history.at(-1).at, istEpoch('12/11/26 13:15:00')); assert.ok(a.data.shipneer.tracking_checked > 0); checks++;
r = await post('/admin/ship_track', {id: B}); assert.equal(r.status, 409); await read(r); checks++;

// Cancelling a booking puts the order back in packing and clears the courier.
const book = async (id, ordref) => { await read(await post('/admin/ship_quote', {id})); shipReply.book_parcel = {status: 'success', awb_number: 'AWB-' + ordref, courier_name: 'Delhivery', shipneer_ordref: ordref, courier_charge: 59}; const res = await post('/admin/ship_book', {id, code: 'DL5'}); await read(res); assert.equal(res.status, 200); };
await book(B, 'ORDREF-B');
shipReply.cancel_shipment = {status: 'success'};
r = await post('/admin/ship_cancel', {id: B, remarks: 'no'}); assert.equal(r.status, 400); await read(r);
shipCalls = []; r = await post('/admin/ship_cancel', {id: B, remarks: 'Customer changed the address'}); j = await read(r); let b = await row(B);
assert.equal(r.status, 200); assert.deepEqual(shipCalls[0].body, {cancel_order: 'ORDREF-B'}); assert.equal(b.state, 'packing'); assert.equal(b.data.tracking, null); assert.equal(b.data.provider, null);
assert.ok(!('ordref' in b.data.shipneer)); assert.equal(b.data.shipneer.cancelled.ordref, 'ORDREF-B'); checks++;
await book(B, 'ORDREF-B2'); assert.equal((await row(B)).data.shipneer.ordref, 'ORDREF-B2'); checks++; // and it can be booked again

// A parcel that comes back: flagged by tracking, restocked by staff, order cancelled with a refund to make.
const before = (await one("select available from bcc_batches where id='LOT1'")).available;
r = await post('/admin/ship_restock', {id: B, remarks: 'Box intact, seal unbroken'}); j = await read(r); assert.match(j.error, /hasn’t reported/); checks++;
shipReply.track_parcel = tracking('RTO Initiated', [{datetime: '12/11/26 10:00:00', location: 'Surat', notes: 'RTO Initiated'}]);
j = await read(await post('/admin/ship_track', {id: B})); b = await row(B);
assert.equal(b.state, 'shipped'); assert.ok(b.data.shipneer.returned > 0); assert.match(b.data.internal_notes.at(-1).text, /return to origin/); checks++;
shipReply.track_parcel = tracking('Delivered', [{datetime: '12/11/26 15:00:00', location: 'Vadodara', notes: 'Delivered'}]);
await read(await post('/admin/ship_track', {id: B})); assert.equal((await row(B)).state, 'shipped'); checks++; // "delivered" back to us is not a delivery
r = await post('/admin/ship_restock', {id: B, remarks: 'Box intact, seal unbroken'}); j = await read(r); b = await row(B);
assert.equal(r.status, 200); assert.equal(b.state, 'cancelled'); assert.equal(b.data.refund, 'pending_refund'); assert.ok(b.data.shipneer.restocked > 0);
assert.equal((await one("select available from bcc_batches where id='LOT1'")).available, before + 1);
assert.equal((await one("select count(*)::integer n from bcc_reservations where order_id=$1 and state='consumed'", [B])).n, 0);
assert.equal((await one("select kind,quantity from bcc_stock_moves order by id desc limit 1")).kind, 'return'); checks++;

// Lots that can no longer be sold stop a booking before Shipneer is asked.
const C = await order(1);
await db.query("update bcc_batches set state='quarantined' where id='LOT1'");
shipCalls = []; r = await post('/admin/ship_quote', {id: C}); j = await read(r); assert.match(j.error, /quarantined, expired or unreleased/); assert.equal(shipCalls.length, 0); checks++;
await db.query("update bcc_batches set state='released' where id='LOT1'");

// Opening the portal checks booked parcels that have not been checked for an hour, and shows Shipping as connected.
await book(C, 'ORDREF-C');
shipReply.track_parcel = tracking('Out For Delivery', [{datetime: '12/11/26 08:00:00', location: 'Surat', notes: 'Out For Delivery'}]);
shipCalls = []; r = await get('/admin', adminCookies); j = await read(r);
assert.equal(r.status, 200); assert.equal(j.integrations.find(i => i.id === 'shipping').state, 'connected'); assert.ok(j.orders.find(o => o.id === C).shipneer.ordref);
for (let i = 0; i < 50 && (await row(C)).data.tracking_status !== 'Out For Delivery'; i++) await new Promise(res => setTimeout(res, 20));
assert.equal((await row(C)).data.tracking_status, 'Out For Delivery'); assert.deepEqual(shipCalls.map(c => c.query.ord), ['ORDREF-C']); checks++;
shipCalls = []; await read(await get('/admin', adminCookies)); await new Promise(res => setTimeout(res, 60)); assert.equal(shipCalls.length, 0); checks++; // not again within the hour
j = await read(await get('/admin', adminCookies, off)); assert.equal(j.integrations.find(i => i.id === 'shipping').state, 'not_connected'); checks++;

// Checkout stores a real state name, so every order can be booked later.
r = await post('/orders', {adult: true, request_id: 'order-request-0001', items: [{id: 'test-product', quantity: 1}], contact: {...contact, state: 'Atlantis'}}, guestCookies, guest.csrf); j = await read(r);
assert.equal(r.status, 400); assert.equal(j.field, 'state'); checks++;

// ---------- Shiprocket beside Shipneer (9 Dec 2026): prices from both, booking, label, tracking and cancel.
const both = make(KEY, SR), rocketOnly = make('', SR), bpost = (path, body, handler = both) => post(path, body, adminCookies, adminSession.csrf, handler);
const srCouriers = {status: 200, data: {available_courier_companies: [{courier_company_id: 43, courier_name: 'Delhivery Surface', rate: 62.4, estimated_delivery_days: '4', blocked: 0}, {courier_company_id: 51, courier_name: ' Xpressbees Surface', rate: 41, estimated_delivery_days: '3', blocked: 0, etd: 'Dec 19, 2026', rating: 4.82, is_surface: true, cutoff_time: '11:00', suppress_date: 'Dec 17, 2026', rto_charges: 44, charge_weight: 0.5}, {courier_company_id: 99, courier_name: 'Blocked', rate: 1, blocked: 1}]}};
Object.assign(srReply, {'courier/serviceability/': srCouriers, 'orders/create/adhoc': {order_id: 16161616, shipment_id: 15151515, status: 'NEW'}, 'courier/generate/pickup': {pickup_status: 1}, 'courier/generate/label': {label_created: 1, label_url: 'https://labels.example/label.pdf'}, 'orders/cancel': null,
  'courier/assign/awb': body => new Response(JSON.stringify({awb_assign_status: 1, response: {data: {awb_code: '321055706540', courier_name: 'Xpressbees Surface', courier_company_id: body.courier_id}}}), {headers: {'Content-Type': 'application/json'}})});
let srStatus = 'In Transit';
srReply.track = () => new Response(JSON.stringify({tracking_data: {shipment_track: [{awb_code: '321055706540', current_status: srStatus, courier_name: 'Xpressbees Surface'}], shipment_track_activities: [{date: '2026-11-04 19:29:00', activity: srStatus, location: 'MADANPALLI, ANDHRA PRADESH'}, {date: '2026-11-02 10:46:27', activity: 'Shipment Booked', location: 'NA'}]}}), {headers: {'Content-Type': 'application/json'}});
shipReply.add_order = {status: 'success', chargeable_weight: 0.5, courier_list: courierList};
const S = await order(2);
r = await bpost('/admin/ship_quote', {id: S}); j = await read(r);
assert.equal(r.status, 200); assert.deepEqual(j.couriers.map(c => [c.code, c.via || 'shipneer']), [['sr:51', 'shiprocket'], ['XB5', 'shipneer'], ['DL5', 'shipneer'], ['sr:43', 'shiprocket']]); assert.equal(j.couriers[0].days, 3); assert.equal(j.couriers[0].name, 'Xpressbees Surface');
// Shipneer gives no delivery estimate: its rows take Shiprocket's for the same carrier and mode, and say so.
assert.deepEqual(j.couriers.map(c => [c.days, c.days_via]), [[3, undefined], [3, 'shiprocket'], [4, 'shiprocket'], [4, undefined]]); checks++;
// Shiprocket sends one figure and no GST field: the split follows SHIPROCKET_GST, and without it is worked back as if included, and marked.
assert.deepEqual(srGstSplit(118, ''), {price: 100, gst: 18, rate: 118, gst_assumed: true}); assert.deepEqual(srGstSplit(118, 'included'), {price: 100, gst: 18, rate: 118}); assert.deepEqual(srGstSplit(100, 'excluded'), {price: 100, gst: 18, rate: 118}); assert.deepEqual([j.couriers[0].price, j.couriers[0].gst, j.couriers[0].rate, j.couriers[0].gst_assumed], [34.75, 6.25, 41, true]); assert.equal(j.couriers[1].gst, 7.2); checks++;
// Shiprocket's other details ride along for staff, and the delivery date travels with the borrowed days.
{ const {etd, rating, mode, cutoff, pickup, rto, weight} = j.couriers[0]; assert.deepEqual({etd, rating, mode, cutoff, pickup, rto, weight}, {etd: 'Dec 19, 2026', rating: 4.8, mode: 'surface', cutoff: '11:00', pickup: 'Dec 17, 2026', rto: 44, weight: 0.5}); assert.equal(j.couriers[1].etd, 'Dec 19, 2026'); assert.ok(!('etd' in j.couriers[3])); checks++; }
let q = srCalls.find(c => c.path === 'courier/serviceability/').query;
assert.deepEqual(q, {pickup_postcode: '391243', delivery_postcode: '395001', cod: '0', weight: '0.5', length: '11', breadth: '7', height: '4', declared_value: String((await row(S)).data.total)}); assert.ok(!srCalls.some(c => c.path === 'orders/create/adhoc')); checks++;
// A courier that can't be assigned: the half-made Shiprocket order is cancelled and ours is free to book again.
const assignOk = srReply['courier/assign/awb']; srReply['courier/assign/awb'] = {awb_assign_status: 0, response: {data: {awb_assign_error: 'Wallet balance is low'}}}; srCalls = [];
r = await bpost('/admin/ship_book', {id: S, code: 'sr:51'}); j = await read(r); assert.equal(r.status, 502); assert.match(j.error, /Wallet balance is low/);
assert.deepEqual(srCalls.at(-1).body, {ids: [16161616]}); assert.equal((await row(S)).state, 'paid'); assert.ok(!('booking' in (await row(S)).data.shipneer)); checks++;
srReply['courier/assign/awb'] = assignOk; srCalls = []; shipCalls = [];
r = await bpost('/admin/ship_book', {id: S, code: 'sr:51'}); j = await read(r);
assert.equal(r.status, 200); assert.deepEqual(j, {ok: true, awb: '321055706540', courier: 'Xpressbees Surface', via: 'shiprocket', pickup: true}); assert.equal(shipCalls.length, 0);
let made = srCalls.find(c => c.path === 'orders/create/adhoc').body;
assert.match(made.order_id, /^\d+-\d+$/); assert.equal(made.pickup_location, 'Por'); assert.equal(made.comment, S); assert.equal(made.billing_state, 'Gujarat'); assert.equal(made.billing_phone, '9876543210'); assert.equal(made.payment_method, 'Prepaid'); assert.equal(made.shipping_is_billing, true);
assert.equal(made.weight, 0.5); assert.equal(made.breadth, 7); assert.equal(made.order_items[0].units, 2); assert.match(made.order_date, /^\d{4}-\d\d-\d\d \d\d:\d\d$/);
assert.deepEqual(srCalls.find(c => c.path === 'courier/assign/awb').body, {shipment_id: 15151515, courier_id: 51}); assert.deepEqual(srCalls.find(c => c.path === 'courier/generate/pickup').body, {shipment_id: [15151515]});
let sv = await row(S);
assert.equal(sv.state, 'shipped'); assert.equal(sv.data.provider, 'Xpressbees Surface'); assert.equal(sv.data.tracking, '321055706540'); assert.equal(sv.data.shipneer.ordref, 'sr:16161616:15151515:321055706540'); assert.equal(sv.data.shipneer.via, 'shiprocket'); assert.equal(sv.data.shipneer.charge, 41);
assert.match(sv.data.internal_notes.at(-1).text, /^Shiprocket booking sr:16161616/); checks++;
r = await bpost('/admin/ship_quote', {id: S}); assert.equal(r.status, 400); await read(r); checks++; // already booked
// Tracking, label and cancel go to Shiprocket for this order.
r = await bpost('/admin/ship_track', {id: S}); j = await read(r);
assert.equal(j.status, 'In Transit'); assert.equal(j.events[0].location, 'Madanpalli, Andhra Pradesh'); assert.equal(j.events[0].at, Date.UTC(2026, 10, 4, 13, 59, 0) / 1000); assert.equal(j.events[1].location, ''); assert.equal(srCalls.at(-1).path, 'courier/track/awb/321055706540'); checks++;
r = await get('/admin/shipping-label/' + S, adminCookies, both); assert.equal(r.status, 200); assert.equal(r.headers.get('Content-Type'), 'application/pdf'); assert.equal(await r.text(), '%PDF-1.4 shiprocket label'); assert.deepEqual(srCalls.find(c => c.path === 'courier/generate/label').body, {shipment_id: [15151515]}); checks++;
r = await bpost('/admin/ship_cancel', {id: S, remarks: 'Wrong parcel size'}); j = await read(r); assert.equal(r.status, 200); assert.deepEqual(srCalls.at(-1).body, {ids: [16161616]});
sv = await row(S); assert.equal(sv.state, 'packing'); assert.ok(!('via' in sv.data.shipneer) && !('ordref' in sv.data.shipneer)); assert.match(sv.data.internal_notes.at(-1).text, /^Shiprocket booking cancelled/); checks++;
// Booked again through Shipneer: the same order, the other service.
shipReply.book_parcel = {status: 'success', awb_number: 14344000999, courier_name: 'Xpressbees', shipneer_ordref: 'ORDREF-S', courier_charge: 47.2};
await read(await bpost('/admin/ship_quote', {id: S})); r = await bpost('/admin/ship_book', {id: S, code: 'XB5'}); j = await read(r);
assert.deepEqual(j, {ok: true, awb: '14344000999', courier: 'Xpressbees'}); sv = await row(S); assert.equal(sv.data.shipneer.via, 'shipneer'); assert.match(sv.data.internal_notes.at(-1).text, /^Shipneer booking ORDREF-S/); checks++;
// Shiprocket alone: prices, a pickup that could not be scheduled, delivery closing the order, the pincode check, the portal's status.
const T = await order(1); srCalls = []; shipCalls = [];
r = await bpost('/admin/ship_quote', {id: T}, rocketOnly); j = await read(r); assert.deepEqual(j.couriers.map(c => c.code), ['sr:51', 'sr:43']); assert.equal(shipCalls.length, 0);
srReply['courier/generate/pickup'] = () => new Response(JSON.stringify({message: 'Pickup could not be scheduled'}), {status: 400});
r = await bpost('/admin/ship_book', {id: T, code: 'sr:43'}, rocketOnly); j = await read(r); assert.equal(r.status, 200); assert.equal(j.pickup, false); assert.equal((await row(T)).state, 'shipped'); checks++;
srStatus = 'Delivered'; r = await bpost('/admin/ship_track', {id: T}, rocketOnly); j = await read(r); assert.equal(j.state, 'delivered'); checks++;
await db.query("delete from bcc_delivery_cache"); await db.query("delete from bcc_chat_usage where scope=$1", ['d:' + guest.user.id]);
j = await read(await get('/delivery?pincode=395001', guestCookies, rocketOnly)); assert.equal(j.status, 'yes'); assert.deepEqual(j.days, [3, 4]); // the couriers' own estimates, fastest to slowest checks++;
j = await read(await get('/admin', adminCookies, rocketOnly)); assert.deepEqual(j.integrations.find(i => i.id === 'shipping').providers, ['Shiprocket']);
j = await read(await get('/admin', adminCookies, both)); assert.deepEqual(j.integrations.find(i => i.id === 'shipping').providers, ['Shipneer', 'Shiprocket']); checks++;
assert.ok(srLogins >= 1 && srLogins <= 2); checks++; // one sign-in per API user, reused
for (const secret of [SR.shiprocketPassword, 'SRTOKEN-', 'labels.example']) assert.ok(!seen.includes(secret)); checks++;

// ---------- Cash on delivery (rules of 17 Dec 2026): one ₹130 charge (the shipping fee is not added), the order is confirmed with no online payment, the courier collects the total.
{
  const cod = (key, extra = {}) => post('/orders', {adult: true, idempotency_key: key, method: 'cod', items: [{id: 'test-product', quantity: 1}], contact: {...contact, mobile: '9123456780'}, ...extra}, guestCookies, guest.csrf);
  const pay = async id => (await one('select status,captured from bcc_payments where order_id=$1', [id]));
  const stock = async () => (await one("select available from bcc_batches where id='LOT1'")).available;
  shipReply.rate_calculator = {status: 'success', courier_list: courierList};
  const before = await stock();
  r = await cod('cod-order-key-0001', {expected_total: 984}); j = await read(r); assert.equal(r.status, 409); assert.match(j.error, /Prices in your bag changed/); checks++; // the total shown must include the fee
  shipCalls = [];
  r = await cod('cod-order-key-0001', {expected_total: 1029}); j = await read(r);
  assert.equal(r.status, 200); assert.deepEqual([j.state, j.method, 'cod_fee' in j, j.total, j.shipping], ['paid', 'cod', false, 1029, 130]); assert.match(j.history[0].note, /Pay ₹1,029 to the courier/);
  assert.equal(shipCalls[0].body.shipment_type, 'C'); // the pincode was checked for COD before the order was taken
  const C1 = j.id; assert.equal((await pay(C1)).status, 'cod_pending'); assert.equal(await stock(), before - 1);
  assert.deepEqual((await db.query('select state from bcc_reservations where order_id=$1', [C1])).rows.map(x => x.state), ['consumed']); checks++;
  // Staff book it as a COD parcel: the courier is told to collect the order total.
  shipCalls = []; r = await post('/admin/ship_quote', {id: C1}); j = await read(r); assert.equal(r.status, 200);
  assert.deepEqual([shipCalls[0].body.order.shipment_type, shipCalls[0].body.order.cod_collect], ['C', 1029]); checks++;
  // Shipneer is asked a second time for the prepaid price (its own draft number), so each row shows shipping and the COD fee apart.
  assert.deepEqual([shipCalls[1].body.order.shipment_type, shipCalls[1].body.order.cod_collect, shipCalls[1].body.order.shipment_value], ['P', 0, 899]); assert.notEqual(shipCalls[1].body.order.order_id, shipCalls[0].body.order.order_id);
  assert.equal((await row(C1)).data.shipneer.ship_id, shipCalls[0].body.order.order_id); checks++; // the COD draft is the one that gets booked
  { const rows = [{code: 'D1', name: 'DTDC  0.5Kg', rate: 103.9}, {code: 'X9', name: 'New', rate: 90}, {code: 'sr:5', name: 'DTDC 0.5Kg', rate: 122.2, via: 'shiprocket', cod_charge: 52.48}]; codSplit(rows, [{code: 'other-token', name: 'dtdc 0.5kg', rate: 54.2}]);
    assert.deepEqual(rows.map(r => [r.freight, r.cod_charge]), [[54.2, 49.7], [undefined, undefined], [69.72, 52.48]]); checks++; }
  // The customer may cancel a COD order until packing starts; nothing is owed back.
  r = await cod('cod-order-key-0002'); j = await read(r); assert.equal(r.status, 200); const C2 = j.id;
  r = await cod('cod-order-key-0003'); j = await read(r); assert.equal(r.status, 409); assert.equal(j.field, 'method'); assert.match(j.error, /already have cash on delivery orders/); checks++; // two may wait per mobile number
  r = await post('/orders/' + C2 + '/cancel', {}, guestCookies, guest.csrf); j = await read(r); assert.equal(r.status, 200);
  assert.equal((await row(C2)).state, 'cancelled'); assert.equal((await pay(C2)).status, 'cod_cancelled'); assert.ok(!(await row(C2)).data.refund); assert.equal(await stock(), before - 1); checks++;
  // Delivered: the courier has the cash, so it becomes a captured sale. Prepaid payments are untouched by the trigger.
  await db.query("select bcc_order_transition($1,'shipped','store-owner','Sent by hand (test)','', $2)", [C1, {courier: 'Test courier', tracking: 'AWB123'}]);
  assert.equal((await pay(C1)).status, 'cod_pending');
  await db.query("select bcc_order_transition($1,'delivered','store-owner','Delivered (test)')", [C1]);
  const done = await pay(C1); assert.equal(done.status, 'captured'); assert.ok(Number(done.captured) > 0); assert.equal((await pay(A)).status, 'captured'); checks++;
  // A pincode where no courier collects cash: COD is refused, prepaid still works. The pause flag refuses it everywhere.
  shipReply.rate_calculator = body => new Response(JSON.stringify({status: 'success', courier_list: body.shipment_type === 'C' ? [] : courierList}), {headers: {'Content-Type': 'application/json'}});
  r = await cod('cod-order-key-0004'); j = await read(r); assert.equal(r.status, 409); assert.match(j.error, /isn’t available for this pincode/); checks++;
  shipReply.rate_calculator = {status: 'success', courier_list: courierList};
  await db.query("update bcc_settings set data=data||'{\"cod_enabled\":false}' where id='flags'");
  r = await cod('cod-order-key-0005'); j = await read(r); assert.equal(r.status, 409); assert.match(j.error, /paused for now/); checks++;
  await db.query("update bcc_settings set data=data-'cod_enabled' where id='flags'");
  r = await post('/orders', {adult: true, idempotency_key: 'prepaid-order-key-01', items: [{id: 'test-product', quantity: 1}], contact}, guestCookies, guest.csrf); j = await read(r);
  assert.equal(r.status, 200); assert.deepEqual([j.state, j.method, j.total, j.shipping], ['pending', 'prepaid', 984, 85]); checks++;
  // Above the maximum order value (₹2,500) cash on delivery is refused; exactly at a changed maximum it is taken.
  const big = {items: [{id: 'test-product', quantity: 3}], contact: {...contact, mobile: '9123456782'}};
  r = await cod('cod-order-key-0006', {...big, items: [{id: 'test-product', quantity: 4}]}); j = await read(r); assert.equal(r.status, 409); assert.equal(j.field, 'method'); assert.match(j.error, /orders up to ₹2,500\. Please pay online/); checks++;
  r = await cod('cod-order-key-0007', big); j = await read(r); assert.equal(r.status, 200); assert.deepEqual([j.subtotal - j.pack_saving, j.shipping], [2427, 130]); checks++;
  r = await post('/orders', {adult: true, idempotency_key: 'prepaid-order-key-02', ...big}, guestCookies, guest.csrf); j = await read(r); assert.equal(r.status, 200); assert.equal(j.shipping, 0); checks++; // ₹1,000 and above ships free on prepaid
}

// ---------- Quick delivery (rules of 17 Dec 2026): prepaid only, for the pincodes on the admin's list; ₹170 under ₹1,000, ₹85 from it, in place of the standard charge.
{
  const fast = (key, extra = {}) => post('/orders', {adult: true, idempotency_key: key, speed: 'fast', items: [{id: 'test-product', quantity: 1}], contact: {...contact, mobile: '9123456781'}, ...extra}, guestCookies, guest.csrf);
  const rules = {free_from: 1000, fee: 85, cod_fee: 130, cod_max: 2500, quick_fee: 170, quick_fee_free: 85};
  shipReply.rate_calculator = {status: 'success', courier_list: courierList};
  r = await fast('fast-order-key-0001'); j = await read(r); assert.equal(r.status, 409); assert.equal(j.field, 'speed'); assert.match(j.error, /Quick delivery isn’t available for this pincode/); checks++; // the list is empty until the owner supplies it
  // The admin saves the settings: amounts and the pincode list (text or a list), with a reason.
  r = await post('/admin/delivery_update', {...rules, quick_pins: contact.pincode + ', 400001', remarks: 'Owner supplied the list.'}); j = await read(r); assert.equal(r.status, 200, JSON.stringify(j)); assert.deepEqual(j, {ok: true});
  assert.deepEqual((await one("select data from bcc_settings where id='delivery'")).data.quick_pins, [contact.pincode, '400001'].sort()); checks++;
  r = await post('/admin/delivery_update', {...rules, quick_pins: '39500', remarks: 'A bad pincode.'}); assert.equal(r.status, 400);
  r = await post('/admin/delivery_update', {...rules, fee: -5, quick_pins: [], remarks: 'A bad amount.'}); assert.equal(r.status, 400);
  r = await post('/admin/delivery_update', {...rules, quick_pins: []}); assert.notEqual(r.status, 200); checks++; // a reason is required
  j = await read(await get('/delivery?pincode=' + contact.pincode)); assert.equal(j.fast, true); j = await read(await get('/delivery?pincode=560001')); assert.equal(j.fast, false); checks++;
  r = await fast('fast-order-key-0002', {expected_total: 984}); j = await read(r); assert.equal(r.status, 409); assert.match(j.error, /Prices in your bag changed/); checks++; // the total shown must carry the quick charge
  r = await fast('fast-order-key-0002', {expected_total: 1069}); j = await read(r);
  assert.equal(r.status, 200); assert.deepEqual([j.state, j.method, j.speed, j.shipping, j.total, 'fast_fee' in j], ['pending', 'prepaid', 'fast', 170, 1069, false]); const F = j.id; checks++;
  r = await fast('fast-order-key-0005', {items: [{id: 'test-product', quantity: 2}]}); j = await read(r); assert.equal(r.status, 200, JSON.stringify(j)); assert.deepEqual([j.shipping, j.total], [85, 1708 + 85]); checks++; // ₹1,000 and above: ₹85
  r = await fast('fast-order-key-0003', {method: 'cod'}); j = await read(r); assert.equal(r.status, 409); assert.equal(j.field, 'speed'); assert.match(j.error, /available on prepaid orders/); checks++;
  r = await fast('fast-order-key-0004', {speed: 'overnight'}); j = await read(r); assert.equal(r.status, 400); assert.match(j.error, /standard or quick/); checks++;
  // The admin's courier list marks the air couriers, so staff can book one for a quick order.
  const withAir = [...courierList.slice(0, 2), {courier_name: 'Delhivery Air 0.5Kg', courier_code: 'DA5', rate: {price: 70, gst: 12.6, rate: 82.6}}];
  shipReply.add_order = {status: 'success', chargeable_weight: 0.5, courier_list: withAir};
  await db.query("update bcc_orders set state='paid' where id=$1", [F]); // as if it had been paid online
  r = await post('/admin/ship_quote', {id: F}); j = await read(r); assert.equal(r.status, 200, JSON.stringify(j)); assert.deepEqual(j.couriers.filter(c => c.air).map(c => c.code), ['DA5']); checks++;
  // Changed settings change the charges at once, and the bag quote carries them (never the pincode list).
  r = await post('/admin/delivery_update', {...rules, fee: 90, free_from: 1200, quick_pins: [], remarks: 'Courier rates changed.'}); assert.equal(r.status, 200);
  j = await read(await post('/bag/quote', {items: [{id: 'test-product', quantity: 1}]}, guestCookies, guest.csrf)); assert.deepEqual([j.shipping, j.value, j.delivery.free_from, 'quick_pins' in j.delivery], [90, 899, 1200, false]); assert.match(j.shipping_rule.note, /Add ₹301 more for free shipping/); checks++;
  j = await read(await get('/admin', adminCookies)); assert.deepEqual([j.delivery.fee, j.delivery.quick_pins.length], [90, 0]); checks++;
  await post('/admin/delivery_update', {...rules, quick_pins: [], remarks: 'Back to the defaults.'});
}

assert.ok(!seen.includes(KEY)); checks++; // the key never appears in anything the API returned
console.log(checks + ' hosted courier checks passed (Shipneer and Shiprocket).');

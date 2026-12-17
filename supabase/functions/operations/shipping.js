/* Courier booking for the hosted API: Shipneer (12 Nov 2026) and, beside it, Shiprocket (9 Dec 2026, at the end of this file). The hosted twin of app/shipping.py: keep the two in step.
   The API key is a function secret (SHIPNEER_API_KEY) and never reaches a browser: Shipneer's own label and tracking
   links carry the key in their query string, so labels are fetched here and served to the signed-in administrator,
   and customers see our own tracking timeline.
   Flow (staff-driven): ship_quote sends the order and returns couriers and prices; ship_book books the chosen one;
   then the label, ship_track, ship_cancel and ship_restock. Every change to an order is one locked database routine
   (bcc_ship_action, supabase/migrations/202611120002_shipping.sql); this file only talks to Shipneer. */
export const SHIPNEER_BASE = 'https://shipneer.com/apiv2/';
// Vebe life care, Plot 6,7,8, Por Industrial Park Phase 2, Por, Vadodara 391243 (chosen by the owner, 12 Nov 2026).
export const DEFAULT_PICKUP_ID = '3c87da04d17a04279e35ebfbf6cf44455f4aa3', DEFAULT_PICKUP_PIN = '391243';
// Standard parcels until real packed sizes are measured; staff can change them per order.
// One parcel for every order (owner, 16 Dec 2026): 500 g, 11 x 7 x 4 cm, however many bottles. Staff can change it per order.
export const SMALL_BOX = {length: 11, width: 7, height: 4}, BOX = {...SMALL_BOX}, BASE_GRAMS = 500, GRAMS_PER_UNIT = 0;
export const SHIP_ACTIONS = ['ship_quote', 'ship_book', 'ship_track', 'ship_cancel', 'ship_restock'];
export const CHECK_TTL = 24 * 3600, CHECK_LIMIT = 30, TRACK_EVERY = 3600;

const STATES = {AN: 'Andaman and Nicobar Islands', AP: 'Andhra Pradesh', AR: 'Arunachal Pradesh', AS: 'Assam', BR: 'Bihar', CH: 'Chandigarh', DN: 'Dadra and Nagar Haveli', DD: 'Daman and Diu', DL: 'Delhi', GA: 'Goa', GJ: 'Gujarat', HR: 'Haryana', HP: 'Himachal Pradesh', JK: 'Jammu and Kashmir', KA: 'Karnataka', KL: 'Kerala', LD: 'Lakshadweep', MP: 'Madhya Pradesh', MH: 'Maharashtra', MN: 'Manipur', ML: 'Meghalaya', MZ: 'Mizoram', NL: 'Nagaland', OR: 'Odisha', PY: 'Puducherry', PB: 'Punjab', RJ: 'Rajasthan', SK: 'Sikkim', TN: 'Tamil Nadu', TR: 'Tripura', UP: 'Uttar Pradesh', WB: 'West Bengal', TS: 'Telangana', JH: 'Jharkhand', UK: 'Uttarakhand', CG: 'Chhattisgarh', LA: 'Ladakh'};
const ALIASES = {orissa: 'OR', pondicherry: 'PY', uttaranchal: 'UK', chattisgarh: 'CG', 'new delhi': 'DL', 'nct of delhi': 'DL', 'jammu & kashmir': 'JK', 'andaman & nicobar islands': 'AN', telengana: 'TS', 'dadra and nagar haveli and daman and diu': 'DN', 'the dadra and nagar haveli and daman and diu': 'DN', 'j&k': 'JK', 'delhi ncr': 'DL'};
const BY_NAME = {...Object.fromEntries(Object.entries(STATES).map(([k, v]) => [v.toLowerCase(), k])), ...ALIASES};
const DELIVERED = new Set(['delivered']), RETURNED = new Set(['rto delivered', 'rto', 'returned', 'return to origin', 'rto in transit', 'rto initiated']);

const NAMES = {AN: 'Andaman and Nicobar Islands', DN: 'Dadra and Nagar Haveli and Daman and Diu', DD: 'Dadra and Nagar Haveli and Daman and Diu'};
/* The canonical state name for an order address, or an error asking the customer to choose from the list. */
export function stateName(value, fail) { let code; try { code = stateCode(value, fail); } catch { throw fail('Choose your state from the list.', 400, {field: 'state'}); } return NAMES[code] || STATES[code]; }
/* Exact names (any case), two-letter codes and a few official alternatives. Nothing is guessed. */
export function stateCode(name, fail) {
  const s = String(name || '').trim().replace(/^[.,]+|[.,]+$/g, '').replace(/\s+/g, ' '), low = s.toLowerCase();
  if (STATES[s.toUpperCase()]) return s.toUpperCase();
  const code = BY_NAME[low.replace(/ & /g, ' and ')] || BY_NAME[low];
  if (!code) throw fail(`Shipneer needs a recognised Indian state; “${s}” is not one. Correct the order address first.`, 400);
  return code;
}

export function defaultParcel(items) {
  const units = (items || []).reduce((a, i) => a + (parseInt(i.quantity, 10) || 0), 0);
  return {weight_g: BASE_GRAMS + GRAMS_PER_UNIT * Math.max(units, 1), ...(units <= 2 ? SMALL_BOX : BOX)};
}
export function cleanParcel(data, items, fail) {
  const d = defaultParcel(items), out = {};
  for (const [k, lo, hi] of [['weight_g', 10, 30000], ['length', 1, 150], ['width', 1, 150], ['height', 1, 150]]) {
    let v = data[k] ?? d[k];
    if (typeof v === 'string' && /^\d+$/.test(v.trim())) v = Number(v);
    if (typeof v !== 'number' || !Number.isFinite(v) || v < lo || v > hi) throw fail('Enter the parcel weight in grams and its size in cm.', 400);
    out[k] = Math.round(v);
  }
  return out;
}

const pad = n => String(n).padStart(2, '0');
// Shipneer reads dates as India time (UTC+5:30).
const istStamp = epoch => { const t = new Date((epoch + 19800) * 1000); return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())} ${pad(t.getUTCHours())}:${pad(t.getUTCMinutes())}:${pad(t.getUTCSeconds())}`; };
/* Shipneer times look like 04/11/26 19:29:00 (day/month/year, India time). */
export function istEpoch(text) {
  const s = String(text ?? '').trim();
  let m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2}|\d{4}) (\d{1,2}):(\d{2}):(\d{2})$/), y, mo, d;
  if (m) { d = +m[1]; mo = +m[2]; y = +m[3]; if (y < 100) y += 2000; }
  else { m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2}) (\d{1,2}):(\d{2}):(\d{2})$/); if (!m) return null; y = +m[1]; mo = +m[2]; d = +m[3]; }
  const ms = Date.UTC(y, mo - 1, d, +m[4], +m[5], +m[6]);
  return Number.isFinite(ms) && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? Math.floor(ms / 1000) - 19800 : null;
}

export const isCod = order => !!order && order.method === 'cod';
// Delivery charges (owner's "Shipping and COD rules for website checkout", 17 Dec 2026). An order carries ONE delivery
// charge, decided by its value (products after savings and discounts), how it is paid and its speed:
//   prepaid, standard   fee below free_from, else free
//   cash on delivery    cod_fee, a single charge (the shipping fee is not added); not offered above cod_max
//   prepaid, quick      quick_fee below free_from, else quick_fee_free; it replaces the standard charge
//   quick + COD         not offered
// Quick delivery is shown only for the pincodes in quick_pins. These are admin settings (the bcc_settings row
// 'delivery'); the figures here are the defaults. Keep in step with app/shipping.py and bcc_checkout. Inside an order
// the quick speed is still stored as speed 'fast', and staff book it with an air courier.
export const DELIVERY_RULES = { free_from: 1000, fee: 85, cod_fee: 130, cod_max: 2500, quick_fee: 170, quick_fee_free: 85, quick_pins: [] };
export const RULE_AMOUNTS = ['free_from', 'fee', 'cod_fee', 'cod_max', 'quick_fee', 'quick_fee_free'];
const PIN = /^[1-9][0-9]{5}$/, QUICK_PINS_MAX = 5000;
export function deliveryRules(stored) {
  const out = { ...DELIVERY_RULES };
  if (stored && typeof stored === 'object') {
    for (const k of RULE_AMOUNTS) if (Number.isInteger(stored[k]) && stored[k] >= 0 && stored[k] <= 100000) out[k] = stored[k];
    if (Array.isArray(stored.quick_pins)) out.quick_pins = stored.quick_pins.filter(p => typeof p === 'string' && PIN.test(p)).slice(0, QUICK_PINS_MAX);
  }
  return out;
}
// What the admin form sent, checked. Pincodes may come as a list or as text split by commas, spaces or lines.
export function cleanRules(data, fail) {
  const out = {};
  for (const k of RULE_AMOUNTS) {
    let v = data[k]; if (typeof v === 'string' && /^[0-9]+$/.test(v.trim())) v = Number(v.trim());
    if (!Number.isInteger(v) || v < 0 || v > 100000) throw fail('Enter each amount as whole rupees, from 0 to 1,00,000.', 400, { field: k });
    out[k] = v;
  }
  let pins = data.quick_pins ?? [];
  if (typeof pins === 'string') pins = pins.split(/[\s,;]+/).filter(Boolean);
  if (!Array.isArray(pins)) throw fail('Enter the quick-delivery pincodes separated by commas.', 400, { field: 'quick_pins' });
  const bad = pins.find(p => typeof p !== 'string' || !PIN.test(p));
  if (bad !== undefined) throw fail('This is not a 6-digit pincode: ' + String(bad).slice(0, 20), 400, { field: 'quick_pins' });
  pins = [...new Set(pins)].sort();
  if (pins.length > QUICK_PINS_MAX) throw fail('The quick-delivery list can hold up to 5,000 pincodes.', 400, { field: 'quick_pins' });
  out.quick_pins = pins;
  return out;
}
export const publicRules = rules => Object.fromEntries(RULE_AMOUNTS.map(k => [k, rules[k]]));
// The one delivery charge for an order of this value, or null when that combination is not offered.
export function deliveryCharge(value, cod, quick, rules) {
  if (cod) return quick || value > rules.cod_max ? null : rules.cod_fee;
  if (quick) return value >= rules.free_from ? rules.quick_fee_free : rules.quick_fee;
  return value >= rules.free_from ? 0 : rules.fee;
}
export const quickFor = (pincode, rules) => rules.quick_pins.includes(String(pincode || '').trim());
export const isFast = order => !!order && order.speed === 'fast';
// An air courier is one the service itself calls air: Shiprocket's mode, or "Air" in the courier name Shipneer sends.
export const isAir = x => x.mode === 'air' || x.mode === 'surface' ? x.mode === 'air' : /\bair\b/i.test(String(x.name || ''));

export function orderPayload(oid, order, parcel, created, shipId, pickupId, fail) {
  const c = order.contact || {}, address = String(c.address || '').replace(/\s+/g, ' ').trim();
  let line1 = address, line2 = '';
  if (address.length > 100) { // split long single-line addresses at a comma near the middle
    let cut = address.lastIndexOf(',', 99); cut = cut > 20 ? cut : 100;
    line1 = address.slice(0, cut).replace(/^[ ,]+|[ ,]+$/g, ''); line2 = address.slice(cut).replace(/^[ ,]+|[ ,]+$/g, '');
  }
  const items = order.items || [], units = items.reduce((a, i) => a + i.quantity, 0) || 1, perUnit = Math.round(parcel.weight_g / units) / 1000;
  return {
    order: {order_id: shipId ?? oid, order_number: oid, date: istStamp(created), shipment_type: isCod(order) ? 'C' : 'P', shipment_value: Math.trunc(order.total), cod_collect: isCod(order) ? Math.trunc(order.total) : 0},
    delivery: {name: c.name, phone: '91' + String(c.mobile), email: c.email || '', address_line1: line1, address_line2: line2 || c.city || '', city: c.city, state: stateCode(c.state, fail), pincode: String(c.pincode), country: 'IN'},
    pickup_id: pickupId,
    weight: Math.round(parcel.weight_g) / 1000, length: parcel.length, width: parcel.width, height: parcel.height,
    items: items.map(i => ({sku: i.sku || i.id, name: i.name, qty: i.quantity, price: i.unit_price, weight: perUnit})),
  };
}

export function deliveryDays(pincode) {
  const p = String(pincode), two = p.slice(0, 2);
  if (['36', '37', '38', '39'].includes(two)) return [2, 3];                               // Gujarat, Daman and Diu
  if (['744', '737'].includes(p.slice(0, 3)) || p.slice(0, 4) === '6825' || ['18', '19', '78', '79'].includes(two)) return [5, 8]; // islands, J&K, Ladakh, the North East, Sikkim
  if (['30', '31', '32', '33', '34', '40', '41', '42', '43', '44', '45', '46', '47', '48', '49'].includes(two)) return [3, 5];   // Rajasthan, Maharashtra, MP, Chhattisgarh, Goa
  return [4, 6];
}

/* Delivery days (16 Dec 2026). Shipneer's replies carry no delivery estimate; Shiprocket's give one per courier. Both book the same
   carriers, so a Shipneer row takes Shiprocket's estimate for the same carrier and mode (air / surface) when there is one, marked
   days_via so the admin says whose estimate it is. A carrier Shiprocket doesn't list for the pincode gets none. */
const carrier = name => { const s = String(name || '').toLowerCase().replace(/\d+(\.\d+)?\s*kgs?\b/g, ' '); return s.replace(/\b(air|surface)\b/g, ' ').replace(/[^a-z]/g, '') + (/\bair\b/.test(s) ? '|air' : '|surface'); };
// Split each cash-on-delivery price into shipping and the courier's COD fee, in place (cod_split in app/shipping.py).
// Shipneer rows are matched to their prepaid price by courier name: its courier codes are one-time tokens.
export function codSplit(couriers, prepaid) {
  const key = x => String(x.name || '').toLowerCase().split(/\s+/).filter(Boolean).join(' ');
  const plain = new Map((prepaid || []).filter(x => typeof x.rate === 'number').map(x => [key(x), x.rate])), r2 = n => Math.round(n * 100) / 100;
  for (const x of couriers) {
    if (typeof x.rate !== 'number') continue;
    if (x.via === 'shiprocket') { if (typeof x.cod_charge === 'number') x.freight = r2(x.rate - x.cod_charge); }
    else if (plain.has(key(x)) && x.rate > plain.get(key(x))) { x.freight = plain.get(key(x)); x.cod_charge = r2(x.rate - plain.get(key(x))); }
  }
  return couriers;
}

export function shareDays(list) {
  const known = new Map();
  for (const x of list) if (x.via === 'shiprocket' && x.days) { const k = carrier(x.name); if (x.days > (known.get(k)?.days || 0)) known.set(k, {days: x.days, etd: x.etd}); } // two weight slabs of one carrier: the slower
  for (const x of list) if (x.via !== 'shiprocket' && !x.days && known.get(carrier(x.name))) { const k = known.get(carrier(x.name)); x.days = k.days; x.days_via = 'shiprocket'; if (k.etd) x.etd = k.etd; }
  return list;
}
/* What else Shiprocket says about a courier (16 Dec 2026), each kept only when it is well-formed: the expected delivery date, its
   rating out of 5, air or surface, today's pickup cut-off and the next pickup date, the charge if the parcel comes back, the weight
   it bills, and whether it is Shiprocket's own pick. Shown to staff; never to customers. */
export function srExtra(x, recommended) {
  const out = {}, num = v => typeof v === 'number' && Number.isFinite(v), text = k => String(x[k] ?? '').trim();
  if (text('etd') && text('etd').length <= 24) out.etd = text('etd');
  if (num(x.rating) && x.rating > 0 && x.rating <= 5) out.rating = Math.round(x.rating * 10) / 10;
  if (typeof x.is_surface === 'boolean') out.mode = x.is_surface ? 'surface' : 'air';
  if (/^\d{1,2}:\d{2}$/.test(text('cutoff_time'))) out.cutoff = text('cutoff_time');
  if (text('suppress_date') && text('suppress_date').length <= 24) out.pickup = text('suppress_date');
  if (num(x.rto_charges) && x.rto_charges > 0) out.rto = x.rto_charges;
  if (num(x.charge_weight) && x.charge_weight > 0) out.weight = x.charge_weight;
  if (recommended != null && recommended !== '' && String(x.courier_company_id) === String(recommended)) out.recommended = true;
  return out;
}
export function courierDays(list) { const d = (list || []).map(x => x.days).filter(Boolean); return d.length ? [Math.min(...d), Math.max(...d)] : null; }

const couriers = body => (body.courier_list || []).filter(x => x && x.courier_code).map(x => { const r = x.rate || {}; return {name: String(x.courier_name || '').trim(), code: String(x.courier_code), price: r.price ?? null, gst: r.gst ?? null, rate: r.rate ?? null}; })
  .sort((a, b) => (a.rate === null) - (b.rate === null) || (a.rate || 0) - (b.rate || 0));
const ok = body => !!body && typeof body === 'object' && (body.status === 'success' || body.success === true);

/* The client. fail(message, status) builds the API's own error; fetcher is replaceable in tests. */
export function shipneer({key, pickupId = DEFAULT_PICKUP_ID, pickupPin = DEFAULT_PICKUP_PIN, fetcher = fetch, fail, base = SHIPNEER_BASE, wait = ms => new Promise(r => setTimeout(r, ms))}) {
  const refuse = (body, fallback) => { let msg = body && typeof body === 'object' ? body.message || body.error || body.msg : null; if (msg && typeof msg === 'object') msg = JSON.stringify(msg); throw fail('Shipneer: ' + (msg ? String(msg).slice(0, 300) : fallback), 502); };
  async function request(method, endpoint, {payload, query, raw = false, timeout = 30000} = {}) {
    if (!key) throw fail('Shipneer is not connected. Add SHIPNEER_API_KEY to the server settings.', 503);
    let url = base + endpoint, r, bytes;
    if (query) url += '?' + new URLSearchParams({u: key, ...query});
    try {
      r = await fetcher(url, {method, headers: {'X-API-KEY': key, 'Content-Type': 'application/json', Accept: '*/*', 'User-Agent': 'BodyCafeCo-Operations/1.0'}, body: payload === undefined ? undefined : JSON.stringify(payload), signal: AbortSignal.timeout(timeout)});
      bytes = new Uint8Array(await r.arrayBuffer());
    } catch { throw fail('Shipneer could not be reached. Try again in a minute.', 502); }
    const ctype = r.headers.get('Content-Type') || '', parse = () => JSON.parse(new TextDecoder().decode(bytes));
    if (!r.ok) { let body; try { body = parse(); } catch { throw fail(`Shipneer: request failed (${r.status}).`, 502); } refuse(body, `request failed (${r.status}).`); }
    if (raw) return {bytes, ctype};
    try { return parse(); } catch { throw fail('Shipneer sent an unexpected reply. Try again, or check the order in the Shipneer dashboard.', 502); }
  }
  return {
    configured: !!key, pickupId, pickupPin,
    async addOrder(payload) { const body = await request('POST', 'add_order', {payload}); if (!ok(body)) refuse(body, 'the order could not be sent.'); const list = couriers(body); if (!list.length) throw fail('Shipneer returned no couriers for this pincode and parcel.', 502); return {chargeable_weight: body.chargeable_weight ?? null, couriers: list}; },
    /* cod asks for cash-on-delivery prices (shipment type C): fewer couriers, each price including the courier's COD charge. */
    async rates(pin, weightG, box, value, cod = false) { const body = await request('POST', 'rate_calculator', {payload: {pickup_pin: pickupPin, destination_pin: String(pin), weight: weightG, ...box, shipment_type: cod ? 'C' : 'P', shipment_value: value}, timeout: 15000}); if (!ok(body)) refuse(body, 'rates are unavailable.'); return couriers(body); },
    async book(shipId, code) { const body = await request('POST', 'book_parcel', {payload: {order_id: shipId, book_code: code}}); if (!ok(body) || !body.shipneer_ordref) refuse(body, 'the courier could not be booked.'); return {awb: String(body.awb_number || ''), courier: String(body.courier_name || '').trim(), ordref: String(body.shipneer_ordref), charge: body.courier_charge ?? null}; },
    async cancel(ordref) { const body = await request('POST', 'cancel_shipment', {payload: {cancel_order: ordref}}); if (!ok(body)) refuse(body, 'the shipment could not be cancelled.'); return true; },
    /* Tries twice: Shipneer sometimes needs a moment after booking before the label exists. */
    async label(ordref) {
      let got = null, last = null;
      for (let attempt = 0; attempt < 2; attempt++) {
        try { got = await request('GET', 'print_label', {query: {ord: ordref}, raw: true}); if (got.bytes.length) break; } catch (e) { last = e; }
        if (attempt === 0) await wait(2000);
      }
      if (!got || !got.bytes.length) { if (last && !String(last.message).includes('request failed')) throw last; throw fail('Shipneer couldn’t produce the label just now. Try again in a minute, or print it from the Shipneer dashboard.', 502); }
      if (got.ctype.includes('json')) { let body = null; try { body = JSON.parse(new TextDecoder().decode(got.bytes)); } catch { /* not JSON after all: serve it */ } if (body) refuse(body, 'the label is unavailable.'); }
      return {mime: got.ctype.split(';')[0].trim() || 'application/octet-stream', bytes: got.bytes};
    },
    async track(ordref, timeout = 30000) {
      const body = await request('GET', 'track_parcel', {query: {ord: ordref}, timeout}); if (!ok(body)) refuse(body, 'tracking is unavailable.');
      const d = body.data || {}, events = [];
      for (const e of d.tracking || []) { const note = String(e.notes || '').trim(); if (note) events.push({at: istEpoch(e.datetime), text: String(e.datetime || ''), location: String(e.location || '').trim().toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()), note}); }
      events.sort((a, b) => (b.at || 0) - (a.at || 0));
      const status = String(d.status || (events[0] ? events[0].note : '')).trim(), low = status.toLowerCase();
      const outcome = DELIVERED.has(low) ? 'delivered' : RETURNED.has(low) || low.startsWith('rto') ? 'returned' : null;
      const delivered = events.find(e => e.note.toLowerCase() === 'delivered' && e.at);
      return {awb: String(d.awb || ''), courier: String(d.courier || ''), status, outcome, events: events.slice(0, 60), delivered_at: delivered ? delivered.at : null};
    },
  };
}

/* ---------------------------------------------------------------- Shiprocket (9 Dec 2026, beside Shipneer)
   The hosted twin of the Shiprocket part of app/shipping.py. It signs in with an API user (function secrets
   SHIPROCKET_EMAIL / SHIPROCKET_PASSWORD; created in Shiprocket's panel under Settings > API, not the panel login) and
   needs the pickup location's nickname (SHIPROCKET_PICKUP, default "Primary"). Prices are a serviceability check (no
   order is made); book creates the order there, assigns the chosen courier (AWB) and asks for pickup, and a booking that
   fails half-way is cancelled there again. A Shiprocket booking's reference is sr:<order id>:<shipment id>:<AWB>, and
   its courier codes are sr:<courier id>, so the order record and the database routine stay the ones Shipneer uses. */
export const SHIPROCKET_BASE = 'https://apiv2.shiprocket.in/v1/external/', SR_TOKEN_TTL = 9 * 86400;
const srTokens = new Map(); // base|email -> {value, expires}; Shiprocket's token lasts 10 days
export const isRocket = ref => String(ref || '').startsWith('sr:');
export function srParts(ordref, fail) {
  const bits = String(ordref).split(':'), awb = bits.slice(3).join(':');
  if (bits.length < 4 || bits[0] !== 'sr' || !/^\d+$/.test(bits[1]) || !/^\d+$/.test(bits[2])) throw fail('This Shiprocket booking reference is not readable.', 409);
  return {order: Number(bits[1]), shipment: Number(bits[2]), awb};
}
const pad2 = n => String(n).padStart(2, '0');
const istMinute = epoch => { const t = new Date((epoch + 19800) * 1000); return `${t.getUTCFullYear()}-${pad2(t.getUTCMonth() + 1)}-${pad2(t.getUTCDate())} ${pad2(t.getUTCHours())}:${pad2(t.getUTCMinutes())}`; };
export function srOrderPayload(ref, oid, order, parcel, created, pickup, fail) {
  const c = order.contact || {}, address = String(c.address || '').replace(/\s+/g, ' ').trim();
  let line1 = address, line2 = '';
  if (address.length > 100) { let cut = address.lastIndexOf(',', 99); cut = cut > 20 ? cut : 100; line1 = address.slice(0, cut).replace(/^[ ,]+|[ ,]+$/g, ''); line2 = address.slice(cut).replace(/^[ ,]+|[ ,]+$/g, ''); }
  return {
    order_id: String(ref), order_date: istMinute(created), pickup_location: pickup, comment: oid,
    billing_customer_name: c.name, billing_last_name: '', billing_address: line1, billing_address_2: line2, billing_city: String(c.city || '').slice(0, 30), billing_pincode: String(c.pincode),
    billing_state: STATES[stateCode(c.state, fail)], billing_country: 'India', billing_email: c.email || '', billing_phone: String(c.mobile), shipping_is_billing: true,
    order_items: (order.items || []).map(i => ({name: i.name, sku: i.sku || i.id, units: i.quantity, selling_price: i.unit_price})),
    payment_method: isCod(order) ? 'COD' : 'Prepaid', sub_total: Math.trunc(order.total),
    length: parcel.length, breadth: parcel.width, height: parcel.height, weight: Math.round(parcel.weight_g) / 1000,
  };
}
/* (price, gst, total) for a Shiprocket price. Its reply gives one figure and no GST field, so SHIPROCKET_GST says what the figure is:
   'included' (the figure is the total) or 'excluded' (18% is added, and the total is what the list sorts by). Unset: worked back as if
   included, so the total stays the figure Shiprocket sent, and the row is marked gst_assumed so the admin says the split is an assumption. */
export const GST_RATE = 0.18;
const r2 = n => Math.round(n * 100) / 100;
export function srGstSplit(rate, mode) {
  if (rate === null) return {price: null, gst: null, rate};
  if (mode !== 'excluded') { const price = r2(rate / (1 + GST_RATE)); return {price, gst: r2(rate - price), rate, ...(mode === 'included' ? {} : {gst_assumed: true})}; }
  const gst = r2(rate * GST_RATE); return {price: rate, gst, rate: r2(rate + gst)};
}
export function shiprocket({email, password, pickup = 'Primary', pickupPin = DEFAULT_PICKUP_PIN, fetcher = fetch, fail, gst = '', base = SHIPROCKET_BASE}) {
  const configured = !!(email && password), slot = base + '|' + email;
  const message = (body, fallback) => {
    let msg = null;
    if (body && typeof body === 'object') {
      msg = body.message || body.error || null;
      const errs = body.errors;
      if (errs && typeof errs === 'object' && Object.keys(errs).length) { const first = Object.values(errs)[0]; msg = (Array.isArray(first) ? first[0] : first) || msg; }
      if (msg && typeof msg === 'object') msg = JSON.stringify(msg);
    }
    return 'Shiprocket: ' + (msg ? String(msg).slice(0, 300) : fallback);
  };
  async function send(method, path, {payload, query, token, timeout = 30000} = {}) {
    let url = base + path, r, text;
    if (query) url += '?' + new URLSearchParams(Object.fromEntries(Object.entries(query).map(([k, v]) => [k, String(v)])));
    const headers = {'Content-Type': 'application/json', Accept: 'application/json', 'User-Agent': 'BodyCafeCo-Operations/1.0'};
    if (token) headers.Authorization = 'Bearer ' + token;
    try { r = await fetcher(url, {method, headers, body: payload === undefined ? undefined : JSON.stringify(payload), signal: AbortSignal.timeout(timeout)}); text = await r.text(); }
    catch { throw fail('Shiprocket could not be reached. Try again in a minute.', 502); }
    let body = null; try { body = text && text.trim() ? JSON.parse(text) : null; } catch { body = null; }
    return {status: r.status, body};
  }
  async function login() {
    if (!configured) throw fail('Shiprocket is not connected. Add SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD (an API user) to the server settings.', 503);
    const hit = srTokens.get(slot); if (hit && hit.expires > Date.now() / 1000) return hit.value;
    const {status, body} = await send('POST', 'auth/login', {payload: {email, password}}), token = body && typeof body === 'object' ? body.token : null;
    if (status >= 400 || !token) throw fail(message(body, 'sign-in failed. Check the API user’s email and password.'), 502);
    srTokens.set(slot, {value: String(token), expires: Date.now() / 1000 + SR_TOKEN_TTL}); return String(token);
  }
  async function request(method, path, {payload, query, timeout, fallback = 'request failed.'} = {}) {
    let got = {status: 401, body: null};
    for (let attempt = 0; attempt < 2; attempt++) {
      got = await send(method, path, {payload, query, timeout, token: await login()});
      if (got.status !== 401) break;
      srTokens.delete(slot); // the token was withdrawn early: sign in once more
    }
    if (got.status >= 400) throw fail(message(got.body, `${fallback} (${got.status})`), 502);
    return got.body && typeof got.body === 'object' && !Array.isArray(got.body) ? got.body : {};
  }
  const num = v => typeof v === 'number' && Number.isFinite(v);
  return {
    configured, pickup, pickupPin,
    /* Couriers and prices between our pickup pincode and the customer's. No order is created. */
    async rates(pin, parcel, value, timeout = 30000, cod = false) { // cod: only couriers that collect cash there, each price including its COD charge (kept as cod_charge)
      const body = await request('GET', 'courier/serviceability/', {query: {pickup_postcode: pickupPin, delivery_postcode: String(pin), cod: cod ? 1 : 0, weight: Math.round(parcel.weight_g) / 1000, length: parcel.length, breadth: parcel.width, height: parcel.height, declared_value: Math.trunc(value)}, timeout, fallback: 'prices are unavailable.'});
      const list = body.data && typeof body.data === 'object' && Array.isArray(body.data.available_courier_companies) ? body.data.available_courier_companies : [];
      return list.filter(x => x && typeof x === 'object' && x.courier_company_id != null && x.courier_company_id !== '' && !x.blocked && (!cod || x.cod === 1 || x.cod === '1' || x.cod === true)).map(x => {
        const rate = num(x.rate) ? x.rate : num(x.freight_charge) ? x.freight_charge : null, days = String(x.estimated_delivery_days ?? '').trim();
        return {name: String(x.courier_name || '').trim(), code: 'sr:' + x.courier_company_id, ...srGstSplit(rate, String(gst || '').trim().toLowerCase()), via: 'shiprocket', ...(cod && num(x.cod_charges) && x.cod_charges > 0 ? {cod_charge: x.cod_charges} : {}), ...(/^\d+$/.test(days) ? {days: Number(days)} : {}), ...srExtra(x, body.data?.recommended_courier_company_id)};
      }).sort((a, b) => (a.rate === null) - (b.rate === null) || (a.rate || 0) - (b.rate || 0));
    },
    /* ref must be new each time: Shiprocket refuses an order id it has seen, even a cancelled one. */
    async book(ref, oid, order, parcel, created, code) {
      const courierId = String(code).slice(3);
      if (!String(code).startsWith('sr:') || !/^\d+$/.test(courierId)) throw fail('Choose a courier from the list.', 409);
      const made = await request('POST', 'orders/create/adhoc', {payload: srOrderPayload(ref, oid, order, parcel, created, pickup, fail), fallback: 'the order could not be sent.'});
      if (!made.order_id || !made.shipment_id) throw fail(message(made, 'the order could not be sent.'), 502);
      let data, awb;
      try {
        const got = await request('POST', 'courier/assign/awb', {payload: {shipment_id: made.shipment_id, courier_id: Number(courierId)}, fallback: 'the courier could not be booked.'});
        data = got.response && typeof got.response === 'object' && got.response.data && typeof got.response.data === 'object' ? got.response.data : {};
        awb = String(data.awb_code || '').trim();
        if (!awb || got.awb_assign_status === 0 || got.awb_assign_status === '0') throw fail(message({message: data.awb_assign_error || got.message}, 'the courier could not be booked.'), 502);
      } catch (e) { await request('POST', 'orders/cancel', {payload: {ids: [made.order_id]}}).catch(() => {}); throw e; } // don't leave a half-made order behind
      let pickupOk = true;
      try { const asked = await request('POST', 'courier/generate/pickup', {payload: {shipment_id: [made.shipment_id]}}); pickupOk = [1, '1', true].includes(asked.pickup_status); }
      catch { pickupOk = false; } // the parcel is booked; pickup can be asked for from the Shiprocket panel
      return {awb, courier: String(data.courier_name || '').trim(), ordref: `sr:${made.order_id}:${made.shipment_id}:${awb}`, charge: null, pickup: pickupOk};
    },
    async cancel(ordref) { await request('POST', 'orders/cancel', {payload: {ids: [srParts(ordref, fail).order]}, fallback: 'the shipment could not be cancelled.'}); return true; },
    async label(ordref) {
      const sorry = 'Shiprocket couldn’t produce the label just now. Try again in a minute, or print it from the Shiprocket panel.';
      const body = await request('POST', 'courier/generate/label', {payload: {shipment_id: [srParts(ordref, fail).shipment]}, fallback: 'the label is unavailable.'}), url = String(body.label_url || '');
      if (!url.startsWith('https://')) throw fail(sorry, 502);
      let r, bytes; try { r = await fetcher(url, {headers: {'User-Agent': 'BodyCafeCo-Operations/1.0'}, signal: AbortSignal.timeout(30000)}); bytes = new Uint8Array(await r.arrayBuffer()); } catch { throw fail(sorry, 502); }
      if (!r.ok || !bytes.length) throw fail(sorry, 502);
      return {mime: (r.headers.get('Content-Type') || '').split(';')[0].trim() || 'application/pdf', bytes};
    },
    async track(ordref, timeout = 30000) {
      const {awb} = srParts(ordref, fail), body = await request('GET', 'courier/track/awb/' + encodeURIComponent(awb), {timeout, fallback: 'tracking is unavailable.'});
      const d = body.tracking_data && typeof body.tracking_data === 'object' ? body.tracking_data : {}, first = (Array.isArray(d.shipment_track) ? d.shipment_track : []).find(x => x && typeof x === 'object') || {}, events = [];
      for (const e of Array.isArray(d.shipment_track_activities) ? d.shipment_track_activities : []) {
        if (!e || typeof e !== 'object') continue;
        const note = String(e.activity || '').trim(), loc = String(e.location || '').trim(); if (!note) continue;
        events.push({at: istEpoch(e.date), text: String(e.date || ''), location: loc.toUpperCase() === 'NA' ? '' : loc.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase()), note});
      }
      events.sort((a, b) => (b.at || 0) - (a.at || 0));
      const status = String(first.current_status || (events[0] ? events[0].note : '')).trim(), low = status.toLowerCase();
      const outcome = DELIVERED.has(low) ? 'delivered' : RETURNED.has(low) || low.startsWith('rto') ? 'returned' : null, delivered = events.find(e => e.note.toLowerCase() === 'delivered' && e.at);
      return {awb: String(first.awb_code || awb), courier: String(first.courier_name || ''), status, outcome, events: events.slice(0, 60), delivered_at: delivered ? delivered.at : null};
    },
  };
}

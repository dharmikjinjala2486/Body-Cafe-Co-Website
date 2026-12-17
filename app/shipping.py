"""Courier booking through Shipneer (https://shipneer.com/apiv2) and Shiprocket (https://apidocs.shiprocket.in).

Two courier services sit side by side (owner, 9 Dec 2026): staff get prices from whichever are connected in one list,
and book with either. The order keeps one booking record, data['shipneer'] (the name is historical); a Shiprocket
booking is marked via='shiprocket' and its reference reads sr:<Shiprocket order id>:<shipment id>:<AWB>.
Shiprocket signs in with an API user (SHIPROCKET_EMAIL / SHIPROCKET_PASSWORD, created in its panel under
Settings > API; not the panel login) and needs the pickup location's nickname (SHIPROCKET_PICKUP, default "Primary").
Shiprocket flow: prices are a serviceability check (no order is made); Book creates the order there, assigns the
chosen courier (AWB) and asks for pickup; a booking that fails half-way is cancelled there again.

Shipneer:

The API key is read from the environment (SHIPNEER_API_KEY) or the git-ignored .env file at the repository root.
It never reaches a browser: Shipneer's own label and tracking links carry the key in their query string (u=...),
so labels are fetched here and served to signed-in staff, and customers see our own tracking timeline.

Flow (staff-driven): "Get courier prices" calls add_order (sends the order, returns couriers and prices for it);
staff pick one and "Book" calls book_parcel (returns the AWB and shipneer_ordref); then print_label / track_parcel /
cancel_shipment, each keyed by shipneer_ordref. Tracking is checked hourly in the background.
"""
import calendar
import json
import threading
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

try:
    from app.errors import Error
except ImportError:
    from errors import Error

BASE = 'https://shipneer.com/apiv2/'
ROOT = Path(__file__).resolve().parent.parent

# Vebe life care, Plot 6,7,8, Por Industrial Park Phase 2, Por, Vadodara 391243 (chosen by the owner, 12 Nov 2026).
DEFAULT_PICKUP_ID = '3c87da04d17a04279e35ebfbf6cf44455f4aa3'
DEFAULT_PICKUP_PIN = '391243'

# Standard parcels until real packed sizes are measured; staff can change them per order.
# Couriers charge by size as well as weight (L x W x H / 5000 kg), so small orders get a small box.
# One parcel for every order (owner, 16 Dec 2026: "in all order use this size"): 500 g, 11 x 7 x 4 cm, however many bottles.
# Staff can still change it per order before getting prices. The two box names and the per-unit weight stay so the
# code that reads them is unchanged.
SMALL_BOX = {'length': 11, 'width': 7, 'height': 4}
BOX = dict(SMALL_BOX)
BASE_GRAMS, GRAMS_PER_UNIT = 500, 0

STATES = {
    'AN': 'Andaman and Nicobar Islands', 'AP': 'Andhra Pradesh', 'AR': 'Arunachal Pradesh', 'AS': 'Assam', 'BR': 'Bihar',
    'CH': 'Chandigarh', 'DN': 'Dadra and Nagar Haveli', 'DD': 'Daman and Diu', 'DL': 'Delhi', 'GA': 'Goa', 'GJ': 'Gujarat',
    'HR': 'Haryana', 'HP': 'Himachal Pradesh', 'JK': 'Jammu and Kashmir', 'KA': 'Karnataka', 'KL': 'Kerala',
    'LD': 'Lakshadweep', 'MP': 'Madhya Pradesh', 'MH': 'Maharashtra', 'MN': 'Manipur', 'ML': 'Meghalaya', 'MZ': 'Mizoram',
    'NL': 'Nagaland', 'OR': 'Odisha', 'PY': 'Puducherry', 'PB': 'Punjab', 'RJ': 'Rajasthan', 'SK': 'Sikkim',
    'TN': 'Tamil Nadu', 'TR': 'Tripura', 'UP': 'Uttar Pradesh', 'WB': 'West Bengal', 'TS': 'Telangana',
    'JH': 'Jharkhand', 'UK': 'Uttarakhand', 'CG': 'Chhattisgarh', 'LA': 'Ladakh',
}
_ALIASES = {'orissa': 'OR', 'pondicherry': 'PY', 'uttaranchal': 'UK', 'chattisgarh': 'CG', 'new delhi': 'DL',
            'nct of delhi': 'DL', 'jammu & kashmir': 'JK', 'andaman & nicobar islands': 'AN', 'telengana': 'TS',
            'dadra and nagar haveli and daman and diu': 'DN', 'the dadra and nagar haveli and daman and diu': 'DN'}
_BY_NAME = {v.lower(): k for k, v in STATES.items()} | _ALIASES

# Shipneer tracking notes -> our order states. Anything else is kept as an event for staff to read.
DELIVERED = {'delivered'}
RETURNED = {'rto delivered', 'rto', 'returned', 'return to origin', 'rto in transit', 'rto initiated'}


_SHORT = {'j&k': 'JK', 'delhi ncr': 'DL'}
NAMES = {'AN': 'Andaman and Nicobar Islands', 'DN': 'Dadra and Nagar Haveli and Daman and Diu', 'DD': 'Dadra and Nagar Haveli and Daman and Diu'}


def state_name(value):
    """The canonical state name for an order or saved address, or an Error asking the customer to choose from the list."""
    try: code = state_code(value)
    except Error: raise Error('Choose your state from the list.', 400, field='state')
    return NAMES.get(code) or STATES[code]


def state_code(name):
    """Exact names (any case), two-letter codes and a few official alternatives. Checkout offers a list, so nothing is guessed."""
    s = re.sub(r'\s+', ' ', str(name or '').strip().strip('.,'))
    low = s.lower().replace(' & ', ' and ')
    if s.upper() in STATES: return s.upper()
    code = _BY_NAME.get(low) or _SHORT.get(low) or _SHORT.get(s.lower())
    if not code: raise Error(f'Shipneer needs a recognised Indian state; “{s}” is not one. Correct the order address first.')
    return code


def _env_file():
    path = ROOT / '.env'
    out = {}
    if path.is_file():
        for line in path.read_text().splitlines():
            m = re.match(r'\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$', line)
            if m and not line.lstrip().startswith('#'): out[m.group(1)] = m.group(2).strip('"\'')
    return out


def config():
    env = _env_file()
    get = lambda k, d='': os.getenv(k) or env.get(k) or d
    return {'key': get('SHIPNEER_API_KEY'), 'pickup_id': get('SHIPNEER_PICKUP_ID', DEFAULT_PICKUP_ID),
            'pickup_pin': get('SHIPNEER_PICKUP_PIN', DEFAULT_PICKUP_PIN),
            'sr_email': get('SHIPROCKET_EMAIL'), 'sr_password': get('SHIPROCKET_PASSWORD'),
            'sr_gst': get('SHIPROCKET_GST').strip().lower(), 'sr_pickup': get('SHIPROCKET_PICKUP', 'Primary'), 'sr_pickup_pin': get('SHIPROCKET_PICKUP_PIN', DEFAULT_PICKUP_PIN)}


def shipneer_configured():
    return bool(config()['key'])


def shiprocket_configured():
    c = config()
    return bool(c['sr_email'] and c['sr_password'])


def configured():
    """True when at least one courier service is connected."""
    return shipneer_configured() or shiprocket_configured()


def providers():
    return [n for n, on in (('Shipneer', shipneer_configured()), ('Shiprocket', shiprocket_configured())) if on]


def _key():
    k = config()['key']
    if not k: raise Error('Shipneer is not connected. Add SHIPNEER_API_KEY to the server settings.', 503)
    return k


def _ok(body):
    return isinstance(body, dict) and (body.get('status') == 'success' or body.get('success') is True)


def _fail(body, fallback):
    msg = body.get('message') or body.get('error') or body.get('msg') if isinstance(body, dict) else None
    if isinstance(msg, (list, dict)): msg = json.dumps(msg)
    raise Error('Shipneer: ' + (str(msg)[:300] if msg else fallback), 502)


def _request(method, endpoint, payload=None, query=None, raw=False, opener=None, timeout=30):
    key = _key()
    url = BASE + endpoint
    if query: url += '?' + urllib.parse.urlencode({'u': key, **query})
    req = urllib.request.Request(url, method=method, headers={'X-API-KEY': key, 'Content-Type': 'application/json', 'Accept': '*/*',
                                                              'User-Agent': 'BodyCafeCo-Operations/1.0'},
                                 data=json.dumps(payload).encode() if payload is not None else None)
    try:
        with (opener or urllib.request.urlopen)(req, timeout=timeout) as r:
            body, ctype = r.read(), r.headers.get('Content-Type', '')
    except urllib.error.HTTPError as e:
        body, ctype = e.read(), e.headers.get('Content-Type', '')
        try: _fail(json.loads(body), f'request failed ({e.code}).')
        except ValueError: raise Error(f'Shipneer: request failed ({e.code}).', 502)
    except (urllib.error.URLError, TimeoutError, OSError):
        raise Error('Shipneer could not be reached. Try again in a minute.', 502)
    if raw: return body, ctype
    try: return json.loads(body)
    except ValueError: raise Error('Shipneer sent an unexpected reply. Try again, or check the order in the Shipneer dashboard.', 502)


def default_parcel(items):
    units = sum(int(i.get('quantity', 0)) for i in items)
    return {'weight_g': BASE_GRAMS + GRAMS_PER_UNIT * max(units, 1), **(SMALL_BOX if units <= 2 else BOX)}


def clean_parcel(data, items):
    d = default_parcel(items)
    out = {}
    for k, lo, hi in (('weight_g', 10, 30000), ('length', 1, 150), ('width', 1, 150), ('height', 1, 150)):
        v = data.get(k, d[k])
        if isinstance(v, str) and v.strip().isdigit(): v = int(v)
        if type(v) not in (int, float) or not lo <= v <= hi: raise Error('Enter the parcel weight in grams and its size in cm.')
        out[k] = int(round(v))
    return out


def _address_lines(c):
    address = re.sub(r'\s+', ' ', str(c.get('address', ''))).strip()
    line1, line2 = address, ''
    if len(address) > 100:  # split long single-line addresses at a comma near the middle
        cut = address.rfind(',', 0, 100)
        cut = cut if cut > 20 else 100
        line1, line2 = address[:cut].strip(' ,'), address[cut:].strip(' ,')
    return line1, line2


COD_OPEN_LIMIT = 2   # COD orders one mobile number may have on the way at a time


def is_cod(order):
    return (order or {}).get('method') == 'cod'


# Delivery charges (owner's "Shipping and COD rules for website checkout", 17 Dec 2026). An order carries ONE delivery
# charge, decided by its value (products after savings and discounts), how it is paid and its speed:
#   prepaid, standard   fee below free_from, else free
#   cash on delivery    cod_fee, a single charge (the shipping fee is not added); not offered above cod_max
#   prepaid, quick      quick_fee below free_from, else quick_fee_free; it replaces the standard charge
#   quick + COD         not offered
# Quick delivery is shown only for the pincodes in quick_pins. These are admin settings (the 'delivery' settings row,
# edited under Settings > Delivery charges); the figures here are the defaults a missing row or key falls back to.
# The hosted copies are DELIVERY_RULES in shipping.js and the defaults written out in bcc_checkout. Inside an order the
# quick speed is still stored as speed 'fast' (the name the first version used), and staff book it with an air courier.
DELIVERY_RULES = {'free_from': 1000, 'fee': 85, 'cod_fee': 130, 'cod_max': 2500, 'quick_fee': 170, 'quick_fee_free': 85, 'quick_pins': []}
RULE_AMOUNTS = ('free_from', 'fee', 'cod_fee', 'cod_max', 'quick_fee', 'quick_fee_free')
QUICK_PINS_MAX = 5000


def delivery_rules(stored=None):
    """The rules in force: the stored settings over the defaults, anything malformed ignored."""
    out = dict(DELIVERY_RULES)
    if isinstance(stored, dict):
        for k in RULE_AMOUNTS:
            if type(stored.get(k)) == int and 0 <= stored[k] <= 100000: out[k] = stored[k]
        if isinstance(stored.get('quick_pins'), list):
            out['quick_pins'] = [p for p in stored['quick_pins'] if isinstance(p, str) and re.fullmatch(r'[1-9][0-9]{5}', p)][:QUICK_PINS_MAX]
    return out


def clean_rules(data):
    """What the admin form sent, checked. Pincodes may come as a list or as text split by commas, spaces or lines."""
    out = {}
    for k in RULE_AMOUNTS:
        v = data.get(k)
        if isinstance(v, str) and v.strip().isdigit(): v = int(v.strip())
        if type(v) != int or not 0 <= v <= 100000: raise Error('Enter each amount as whole rupees, from 0 to 1,00,000.', field=k)
        out[k] = v
    pins = data.get('quick_pins', [])
    if isinstance(pins, str): pins = [p for p in re.split(r'[\s,;]+', pins) if p]
    if not isinstance(pins, list): raise Error('Enter the quick-delivery pincodes separated by commas.', field='quick_pins')
    bad = [p for p in pins if not (isinstance(p, str) and re.fullmatch(r'[1-9][0-9]{5}', p))]
    if bad: raise Error('This is not a 6-digit pincode: ' + str(bad[0])[:20], field='quick_pins')
    pins = sorted(set(pins))
    if len(pins) > QUICK_PINS_MAX: raise Error('The quick-delivery list can hold up to 5,000 pincodes.', field='quick_pins')
    out['quick_pins'] = pins
    return out


def public_rules(rules):
    """The amounts a shopper's page needs; the pincode list stays on the server."""
    return {k: rules[k] for k in RULE_AMOUNTS}


def delivery_charge(value, cod, quick, rules):
    """The one delivery charge for an order of this value, or None when that combination is not offered."""
    if cod: return None if quick or value > rules['cod_max'] else rules['cod_fee']
    if quick: return rules['quick_fee_free'] if value >= rules['free_from'] else rules['quick_fee']
    return 0 if value >= rules['free_from'] else rules['fee']


def quick_for(pincode, rules):
    return str(pincode or '').strip() in rules['quick_pins']


def is_fast(order):
    return (order or {}).get('speed') == 'fast'


def is_air(x):
    if x.get('mode') in ('air', 'surface'): return x['mode'] == 'air'
    return bool(re.search(r'\bair\b', str(x.get('name') or ''), re.I))


def order_payload(oid, order, parcel, created, ship_id=None):
    c = order['contact']
    line1, line2 = _address_lines(c)
    value = int(order['total'])
    cod = is_cod(order)   # cash on delivery: the courier collects the order total at the door
    units = sum(i['quantity'] for i in order['items']) or 1
    per_unit_kg = round(parcel['weight_g'] / 1000 / units, 3)
    return {
        'order': {'order_id': ship_id if ship_id is not None else oid, 'order_number': oid, 'date': time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(created)),
                  'shipment_type': 'C' if cod else 'P', 'shipment_value': value, 'cod_collect': value if cod else 0},
        'delivery': {'name': c['name'], 'phone': '91' + str(c['mobile']), 'email': c.get('email') or '',
                     'address_line1': line1, 'address_line2': line2 or c.get('city', ''), 'city': c['city'],
                     'state': state_code(c.get('state')), 'pincode': str(c['pincode']), 'country': 'IN'},
        'pickup_id': config()['pickup_id'],
        'weight': round(parcel['weight_g'] / 1000, 3), 'length': parcel['length'], 'width': parcel['width'], 'height': parcel['height'],
        'items': [{'sku': i.get('sku') or i['id'], 'name': i['name'], 'qty': i['quantity'], 'price': i['unit_price'], 'weight': per_unit_kg}
                  for i in order['items']],
    }


def _couriers(body):
    out = []
    for x in body.get('courier_list') or []:
        r = x.get('rate') or {}
        if x.get('courier_code'):
            out.append({'name': str(x.get('courier_name', '')).strip(), 'code': str(x['courier_code']),
                        'price': r.get('price'), 'gst': r.get('gst'), 'rate': r.get('rate')})
    return sorted(out, key=lambda x: (x['rate'] is None, x['rate'] or 0))


# Delivery days (16 Dec 2026). Shipneer's replies carry no delivery estimate; Shiprocket's give one per courier. Both book the
# same carriers, so a Shipneer row takes Shiprocket's estimate for the same carrier and mode (air / surface) when there is one,
# marked days_via so the admin says whose estimate it is. A carrier Shiprocket doesn't list for the pincode gets none.
def _carrier(name):
    s = re.sub(r'\d+(\.\d+)?\s*kgs?\b', ' ', str(name or '').lower())
    air = bool(re.search(r'\bair\b', s))
    return re.sub(r'[^a-z]', '', re.sub(r'\b(air|surface)\b', ' ', s)), air


def cod_split(couriers, prepaid):
    """Split each cash-on-delivery price into shipping and the courier's COD fee (16 Dec 2026), in place. Shiprocket
    names its fee (cod_charge); Shipneer sends one figure, so its fee is the COD price less the same courier's prepaid
    price for the same parcel (`prepaid`, a second price request). Rows are matched by courier name: Shipneer's courier
    codes are one-time tokens, different in every reply. A row with no prepaid match keeps its total only."""
    key = lambda x: ' '.join(str(x.get('name') or '').lower().split())
    plain = {key(x): x['rate'] for x in prepaid or [] if type(x.get('rate')) in (int, float)}
    for x in couriers:
        rate = x.get('rate')
        if type(rate) not in (int, float): continue
        if x.get('via') == 'shiprocket':
            if type(x.get('cod_charge')) in (int, float): x['freight'] = round(rate - x['cod_charge'], 2)
        elif key(x) in plain and rate > plain[key(x)]:
            x['freight'] = plain[key(x)]; x['cod_charge'] = round(rate - plain[key(x)], 2)
    return couriers


def share_days(couriers):
    known = {}
    for x in couriers:
        if x.get('via') == 'shiprocket' and x.get('days'):
            k = _carrier(x['name'])
            if x['days'] > known.get(k, (0, None))[0]: known[k] = (x['days'], x.get('etd'))   # two weight slabs of one carrier: the slower
    for x in couriers:
        if x.get('via') != 'shiprocket' and not x.get('days') and known.get(_carrier(x['name'])):
            x['days'], etd = known[_carrier(x['name'])]; x['days_via'] = 'shiprocket'
            if etd: x['etd'] = etd
    return couriers


def courier_days(couriers):
    """[fastest, slowest] of the couriers' own estimates, or None when none gave one."""
    days = [x['days'] for x in couriers or [] if x.get('days')]
    return [min(days), max(days)] if days else None


def add_order(payload, opener=None):
    body = _request('POST', 'add_order', payload, opener=opener)
    if not _ok(body): _fail(body, 'the order could not be sent.')
    couriers = _couriers(body)
    if not couriers: raise Error('Shipneer returned no couriers for this pincode and parcel.', 502)
    return {'chargeable_weight': body.get('chargeable_weight'), 'couriers': couriers}


def rates(destination_pin, weight_g, box, value, opener=None, cod=False):
    """Shipneer's free price check. cod=True asks for cash-on-delivery prices (shipment type C): fewer couriers, and each
    price already includes the courier's COD charge."""
    body = _request('POST', 'rate_calculator', {'pickup_pin': config()['pickup_pin'], 'destination_pin': str(destination_pin), 'weight': weight_g,
                                                **box, 'shipment_type': 'C' if cod else 'P', 'shipment_value': value}, opener=opener)
    if not _ok(body): _fail(body, 'rates are unavailable.')
    return _couriers(body)


def book(oid, code, opener=None):
    body = _request('POST', 'book_parcel', {'order_id': oid, 'book_code': code}, opener=opener)
    if not _ok(body) or not body.get('shipneer_ordref'): _fail(body, 'the courier could not be booked.')
    return {'awb': str(body.get('awb_number') or ''), 'courier': str(body.get('courier_name') or '').strip(),
            'ordref': str(body['shipneer_ordref']), 'charge': body.get('courier_charge')}


def cancel(ordref, opener=None):
    if str(ordref).startswith('sr:'): return sr_cancel(ordref, opener=opener)
    body = _request('POST', 'cancel_shipment', {'cancel_order': ordref}, opener=opener)
    if not _ok(body): _fail(body, 'the shipment could not be cancelled.')
    return True


def label(ordref, opener=None):
    """Fetch the label, trying twice: Shipneer sometimes needs a moment after booking before the label exists."""
    if str(ordref).startswith('sr:'): return sr_label(ordref, opener=opener)
    body, ctype, last = b'', '', None
    for attempt in range(2):
        try:
            body, ctype = _request('GET', 'print_label', query={'ord': ordref}, raw=True, opener=opener)
            if body: break
        except Error as e:
            last = e
        if attempt == 0: time.sleep(2)
    if not body:
        if last and 'request failed' not in str(last): raise last
        raise Error('Shipneer couldn’t produce the label just now. Try again in a minute, or print it from the Shipneer dashboard.', 502)
    if 'json' in ctype:
        try: _fail(json.loads(body), 'the label is unavailable.')
        except ValueError: pass
    return (ctype.split(';')[0].strip() or 'application/octet-stream'), body


def ist_epoch(text):
    """Shipneer times look like 04/11/26 19:29:00 (day/month/year, India time, UTC+5:30)."""
    for fmt in ('%d/%m/%y %H:%M:%S', '%d/%m/%Y %H:%M:%S', '%Y-%m-%d %H:%M:%S', '%d-%m-%Y %H:%M:%S'):
        try:
            return calendar.timegm(time.strptime(str(text).strip(), fmt)) - 19800
        except (ValueError, OverflowError):
            continue
    return None


def track(ordref, opener=None, timeout=30):
    if str(ordref).startswith('sr:'): return sr_track(ordref, opener=opener, timeout=timeout)
    body = _request('GET', 'track_parcel', query={'ord': ordref}, opener=opener, timeout=timeout)
    if not _ok(body): _fail(body, 'tracking is unavailable.')
    d = body.get('data') or {}
    events = []
    for e in d.get('tracking') or []:
        note = str(e.get('notes') or '').strip()
        if not note: continue
        events.append({'at': ist_epoch(e.get('datetime')), 'text': str(e.get('datetime') or ''), 'location': str(e.get('location') or '').strip().title(), 'note': note})
    events.sort(key=lambda e: e['at'] or 0, reverse=True)
    status = str(d.get('status') or (events[0]['note'] if events else '')).strip()
    low = status.lower()
    outcome = 'delivered' if low in DELIVERED else 'returned' if low in RETURNED or low.startswith('rto') else None
    return {'awb': str(d.get('awb') or ''), 'courier': str(d.get('courier') or ''), 'status': status, 'outcome': outcome,
            'events': events[:60], 'checked': int(time.time())}


# ---------------------------------------------------------------- Shiprocket
SR_BASE = 'https://apiv2.shiprocket.in/v1/external/'
SR_TOKEN_TTL = 9 * 86400   # Shiprocket's token lasts 10 days; sign in again a day early
_sr_token = {}             # {'email', 'value', 'expires'}
_sr_lock = threading.Lock()


def _sr_message(body, fallback):
    msg = None
    if isinstance(body, dict):
        msg = body.get('message') or body.get('error')
        errs = body.get('errors')
        if isinstance(errs, dict) and errs:
            first = next(iter(errs.values()))
            msg = (first[0] if isinstance(first, list) and first else first) or msg
        if isinstance(msg, (list, dict)): msg = json.dumps(msg)
    return 'Shiprocket: ' + (str(msg)[:300] if msg else fallback)


def _sr_send(method, path, payload=None, query=None, token=None, opener=None, timeout=30):
    """One request. Returns (status, parsed body or None)."""
    url = SR_BASE + path
    if query: url += '?' + urllib.parse.urlencode(query)
    headers = {'Content-Type': 'application/json', 'Accept': 'application/json', 'User-Agent': 'BodyCafeCo-Operations/1.0'}
    if token: headers['Authorization'] = 'Bearer ' + token
    req = urllib.request.Request(url, method=method, headers=headers, data=json.dumps(payload).encode() if payload is not None else None)
    try:
        with (opener or urllib.request.urlopen)(req, timeout=timeout) as r:
            raw, status = r.read(), getattr(r, 'status', 200) or 200
    except urllib.error.HTTPError as e:
        raw, status = e.read(), e.code
    except (urllib.error.URLError, TimeoutError, OSError):
        raise Error('Shiprocket could not be reached. Try again in a minute.', 502)
    try: body = json.loads(raw) if raw and raw.strip() else None
    except ValueError: body = None
    return (status if isinstance(status, int) else 200), body


def _sr_login(opener=None):
    c = config()
    if not (c['sr_email'] and c['sr_password']):
        raise Error('Shiprocket is not connected. Add SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD (an API user) to the server settings.', 503)
    with _sr_lock:
        if _sr_token.get('email') == c['sr_email'] and _sr_token.get('expires', 0) > time.time(): return _sr_token['value']
    status, body = _sr_send('POST', 'auth/login', {'email': c['sr_email'], 'password': c['sr_password']}, opener=opener)
    token = body.get('token') if isinstance(body, dict) else None
    if status >= 400 or not token:
        raise Error(_sr_message(body, 'sign-in failed. Check the API user’s email and password.'), 502)
    with _sr_lock:
        _sr_token.update({'email': c['sr_email'], 'value': str(token), 'expires': time.time() + SR_TOKEN_TTL})
    return str(token)


def _sr_request(method, path, payload=None, query=None, opener=None, timeout=30, fallback='request failed.'):
    status, body = 401, None
    for attempt in range(2):
        status, body = _sr_send(method, path, payload, query, token=_sr_login(opener), opener=opener, timeout=timeout)
        if status != 401: break
        with _sr_lock: _sr_token.clear()  # the token was withdrawn early: sign in once more
    if status >= 400: raise Error(_sr_message(body, f'{fallback} ({status})'), 502)
    return body if isinstance(body, dict) else {}


def sr_code(courier_id):
    return 'sr:' + str(courier_id)


def sr_parts(ordref):
    """sr:<order id>:<shipment id>:<awb> -> (order id, shipment id, awb)."""
    bits = str(ordref).split(':', 3)
    if len(bits) != 4 or bits[0] != 'sr' or not bits[1].isdigit() or not bits[2].isdigit(): raise Error('This Shiprocket booking reference is not readable.', 409)
    return int(bits[1]), int(bits[2]), bits[3]


def _sr_extra(x, recommended):
    """What else Shiprocket says about a courier (16 Dec 2026), each kept only when it is well-formed: the expected delivery
    date, its rating out of 5, air or surface, today's pickup cut-off and the next pickup date, the charge if the parcel
    comes back, the weight it bills, and whether it is Shiprocket's own pick. Shown to staff; never to customers."""
    out, num = {}, lambda v: type(v) in (int, float)
    text = lambda k: str(x.get(k) or '').strip()
    if 0 < len(text('etd')) <= 24: out['etd'] = text('etd')
    if num(x.get('rating')) and 0 < x['rating'] <= 5: out['rating'] = round(x['rating'], 1)
    if isinstance(x.get('is_surface'), bool): out['mode'] = 'surface' if x['is_surface'] else 'air'
    if re.fullmatch(r'\d{1,2}:\d{2}', text('cutoff_time')): out['cutoff'] = text('cutoff_time')
    if 0 < len(text('suppress_date')) <= 24: out['pickup'] = text('suppress_date')
    if num(x.get('rto_charges')) and x['rto_charges'] > 0: out['rto'] = x['rto_charges']
    if num(x.get('charge_weight')) and x['charge_weight'] > 0: out['weight'] = x['charge_weight']
    if recommended not in (None, '') and str(x.get('courier_company_id')) == str(recommended): out['recommended'] = True
    return out


GST_RATE = 0.18   # GST on courier freight


def sr_gst_split(rate, mode):
    """(price, gst, total) for a Shiprocket price. Its reply gives one figure and no GST field, so SHIPROCKET_GST says what the
    figure is: 'included' (the figure is the total) or 'excluded' (18% is added, and the total is what the list sorts by).
    Unset: worked back as if included, so the total stays the figure Shiprocket sent, and the row is marked gst_assumed so the
    admin says the split is an assumption."""
    if rate is None: return None, None, None
    if mode != 'excluded':
        price = round(rate / (1 + GST_RATE), 2)
        return price, round(rate - price, 2), rate
    gst = round(rate * GST_RATE, 2)
    return rate, gst, round(rate + gst, 2)


def sr_rates(destination_pin, parcel, value, opener=None, timeout=30, cod=False):
    """Couriers and prices between our pickup pincode and the customer's. No order is created. cod=True asks for
    cash-on-delivery prices: only couriers that collect cash there, each price including its COD charge (kept as cod_charge)."""
    body = _sr_request('GET', 'courier/serviceability/', query={
        'pickup_postcode': config()['sr_pickup_pin'], 'delivery_postcode': str(destination_pin), 'cod': 1 if cod else 0,
        'weight': round(parcel['weight_g'] / 1000, 3), 'length': parcel['length'], 'breadth': parcel['width'], 'height': parcel['height'],
        'declared_value': int(value)}, opener=opener, timeout=timeout, fallback='prices are unavailable.')
    out = []
    data = body.get('data')
    for x in (data.get('available_courier_companies') if isinstance(data, dict) else None) or []:
        if not isinstance(x, dict) or x.get('courier_company_id') in (None, '') or x.get('blocked'): continue
        if cod and x.get('cod') not in (1, '1', True): continue
        rate = x.get('rate')
        if type(rate) not in (int, float): rate = x.get('freight_charge') if type(x.get('freight_charge')) in (int, float) else None
        days = str(x.get('estimated_delivery_days') or '').strip()
        price, gst, rate = sr_gst_split(rate, config()['sr_gst'])
        out.append({'name': str(x.get('courier_name') or '').strip(), 'code': sr_code(x['courier_company_id']), 'price': price, 'gst': gst,
                    'rate': rate, 'via': 'shiprocket', **({'gst_assumed': True} if gst is not None and config()['sr_gst'] not in ('included', 'excluded') else {}),
                    **({'cod_charge': x['cod_charges']} if cod and type(x.get('cod_charges')) in (int, float) and x['cod_charges'] > 0 else {}),
                    **({'days': int(days)} if days.isdigit() else {}),
                    **_sr_extra(x, data.get('recommended_courier_company_id'))})
    return sorted(out, key=lambda x: (x['rate'] is None, x['rate'] or 0))


def sr_order_payload(ref, oid, order, parcel, created):
    c = order['contact']
    line1, line2 = _address_lines(c)
    return {
        'order_id': str(ref), 'order_date': time.strftime('%Y-%m-%d %H:%M', time.localtime(created)), 'pickup_location': config()['sr_pickup'],
        'comment': oid, 'billing_customer_name': c['name'], 'billing_last_name': '', 'billing_address': line1, 'billing_address_2': line2,
        'billing_city': str(c['city'])[:30], 'billing_pincode': str(c['pincode']), 'billing_state': STATES[state_code(c.get('state'))],
        'billing_country': 'India', 'billing_email': c.get('email') or '', 'billing_phone': str(c['mobile']), 'shipping_is_billing': True,
        'order_items': [{'name': i['name'], 'sku': i.get('sku') or i['id'], 'units': i['quantity'], 'selling_price': i['unit_price']} for i in order['items']],
        'payment_method': 'COD' if is_cod(order) else 'Prepaid', 'sub_total': int(order['total']),
        'length': parcel['length'], 'breadth': parcel['width'], 'height': parcel['height'], 'weight': round(parcel['weight_g'] / 1000, 3),
    }


def sr_book(ref, oid, order, parcel, created, code, opener=None):
    """Create the order at Shiprocket, assign the chosen courier and ask for pickup.
    ref must be new each time: Shiprocket refuses an order id it has seen, even a cancelled one."""
    courier_id = str(code)[3:]
    if not str(code).startswith('sr:') or not courier_id.isdigit(): raise Error('Choose a courier from the list.', 409)
    made = _sr_request('POST', 'orders/create/adhoc', sr_order_payload(ref, oid, order, parcel, created), opener=opener, fallback='the order could not be sent.')
    sr_order, shipment = made.get('order_id'), made.get('shipment_id')
    if not sr_order or not shipment: raise Error(_sr_message(made, 'the order could not be sent.'), 502)
    try:
        got = _sr_request('POST', 'courier/assign/awb', {'shipment_id': shipment, 'courier_id': int(courier_id)}, opener=opener, fallback='the courier could not be booked.')
        data = (got.get('response') or {}).get('data') if isinstance(got.get('response'), dict) else None
        data = data if isinstance(data, dict) else {}
        awb = str(data.get('awb_code') or '').strip()
        if not awb or got.get('awb_assign_status') in (0, '0'):
            raise Error(_sr_message({'message': data.get('awb_assign_error') or got.get('message')}, 'the courier could not be booked.'), 502)
    except Error:
        try: _sr_request('POST', 'orders/cancel', {'ids': [sr_order]}, opener=opener)  # don't leave a half-made order behind
        except Error: pass
        raise
    pickup = True
    try:
        asked = _sr_request('POST', 'courier/generate/pickup', {'shipment_id': [shipment]}, opener=opener)
        pickup = asked.get('pickup_status') in (1, '1', True)
    except Error:
        pickup = False  # the parcel is booked; pickup can be asked for from the Shiprocket panel
    return {'awb': awb, 'courier': str(data.get('courier_name') or '').strip(), 'ordref': f'sr:{sr_order}:{shipment}:{awb}',
            'charge': None, 'pickup': pickup}


def sr_cancel(ordref, opener=None):
    sr_order, _, _ = sr_parts(ordref)
    _sr_request('POST', 'orders/cancel', {'ids': [sr_order]}, opener=opener, fallback='the shipment could not be cancelled.')
    return True


def sr_label(ordref, opener=None):
    _, shipment, _ = sr_parts(ordref)
    body = _sr_request('POST', 'courier/generate/label', {'shipment_id': [shipment]}, opener=opener, fallback='the label is unavailable.')
    url = str(body.get('label_url') or '')
    if not url.startswith('https://'):
        raise Error('Shiprocket couldn’t produce the label just now. Try again in a minute, or print it from the Shiprocket panel.', 502)
    try:
        with (opener or urllib.request.urlopen)(urllib.request.Request(url, headers={'User-Agent': 'BodyCafeCo-Operations/1.0'}), timeout=30) as r:
            data, ctype = r.read(), r.headers.get('Content-Type', '')
    except (urllib.error.URLError, TimeoutError, OSError):
        data, ctype = b'', ''
    if not data: raise Error('Shiprocket couldn’t produce the label just now. Try again in a minute, or print it from the Shiprocket panel.', 502)
    return (ctype.split(';')[0].strip() or 'application/pdf'), data


def sr_track(ordref, opener=None, timeout=30):
    _, _, awb = sr_parts(ordref)
    body = _sr_request('GET', 'courier/track/awb/' + urllib.parse.quote(awb, safe=''), opener=opener, timeout=timeout, fallback='tracking is unavailable.')
    d = body.get('tracking_data') if isinstance(body.get('tracking_data'), dict) else {}
    first = next((x for x in d.get('shipment_track') or [] if isinstance(x, dict)), {})
    events = []
    for e in d.get('shipment_track_activities') or []:
        if not isinstance(e, dict): continue
        note = str(e.get('activity') or '').strip()
        if not note: continue
        loc = str(e.get('location') or '').strip()
        events.append({'at': ist_epoch(e.get('date')), 'text': str(e.get('date') or ''), 'location': '' if loc.upper() == 'NA' else loc.title(), 'note': note})
    events.sort(key=lambda e: e['at'] or 0, reverse=True)
    status = str(first.get('current_status') or (events[0]['note'] if events else '')).strip()
    low = status.lower()
    outcome = 'delivered' if low in DELIVERED else 'returned' if low in RETURNED or low.startswith('rto') else None
    return {'awb': str(first.get('awb_code') or awb), 'courier': str(first.get('courier_name') or ''), 'status': status, 'outcome': outcome,
            'events': events[:60], 'checked': int(time.time())}


SHIP_ACTIONS = ('ship_quote', 'ship_book', 'ship_track', 'ship_cancel', 'ship_restock')
FIRST_SHIP_ID = 10001
EPOCH_2026 = 1767225600
QUOTE_TTL = 6 * 3600   # courier prices older than this must be fetched again before booking
TRACK_EVERY = 3600     # each booked parcel is checked about once an hour
TICK = 600             # the background checker wakes every 10 minutes


class ShippingMixin:
    """Shipneer and Shiprocket for the operations portal: staff get prices, choose a courier and book; tracking updates by itself.

    Booking is one request inside one database transaction (BEGIN IMMEDIATE), so two clicks can't book twice:
    the second waits for the first and then finds the booking. request_id makes a resent click a no-op.
    Stock: booking records a "Shipped" movement per batch; cancelling records it coming back; a returned parcel
    can be restocked from the order.
    """

    def delivery_rules(self, c=None):
        """The delivery charge settings in force (see DELIVERY_RULES)."""
        def read(c):
            r = c.execute("SELECT data FROM settings WHERE id='delivery'").fetchone()
            return delivery_rules(json.loads(r[0]) if r else None)
        if c is not None: return read(c)
        with self.db() as c: return read(c)

    def _ship_lots_ok(self, c, oid):
        bad = c.execute("SELECT 1 FROM reservations r JOIN batches b ON b.id=r.batch WHERE r.order_id=? AND (b.state!='released' OR b.proof!=1 OR b.expiry<=?)", (oid, int(time.time()))).fetchone()
        if bad: raise Error('Resolve quarantined, expired or unreleased batches before shipping.', 409)

    def _ship_next_id(self, c):
        # Shipneer accepts only a numeric order_id, and each number only once ("Order already processed"), so every
        # price request gets a fresh one; our BCC-... id goes in order_number, which is what the label prints.
        row = c.execute("SELECT data FROM settings WHERE id='shipneer_seq'").fetchone()
        n = max((json.loads(row[0]) if row else FIRST_SHIP_ID - 1) + 1, int((time.time() - EPOCH_2026) * 10))
        c.execute("INSERT OR REPLACE INTO settings VALUES('shipneer_seq',?)", (json.dumps(n),))
        return n

    def _ship_save(self, c, oid, state, p):
        c.execute('UPDATE orders SET state=?,data=? WHERE id=?', (state, json.dumps(p), oid))

    def _ship_order(self, c, oid):
        r = c.execute('SELECT * FROM orders WHERE id=?', (oid,)).fetchone()
        if not r: raise Error('Order not found.', 404)
        return r, json.loads(r['data'])

    def _ship_stock(self, c, s, oid, sign, kind, reason):
        for res in c.execute("SELECT batch,quantity FROM reservations WHERE order_id=? AND state='consumed'", (oid,)).fetchall():
            self.stock_move(c, s, res['batch'], sign * res['quantity'], kind, reason)

    def shipping_action(self, c, s, action, data):
        r, p = self.owned_order(c, s, data.get('id'))
        oid, sn, now = r['id'], dict(p.get('shipneer') or {}), int(time.time())
        before = {'state': r['state'], 'provider': p.get('provider'), 'tracking': p.get('tracking')}
        if action == 'ship_quote':
            if r['state'] not in ('paid', 'packing'): raise Error('Only paid or packing orders can be booked.', 409)
            if sn.get('ordref'): raise Error('This order is already booked. Cancel that booking first.', 409)
            self._ship_lots_ok(c, oid)
            parcel = clean_parcel(data, p['items'])
            ship_id = self._ship_next_id(c)
            # Prices from every connected service, in one list. One service failing doesn't hide the other's prices.
            couriers, weight, errors = [], None, []
            if shipneer_configured():
                try:
                    quote = add_order(order_payload(oid, p, parcel, r['created'], ship_id))
                    couriers += quote['couriers']; weight = quote['chargeable_weight']
                except Error as e: errors.append(e)
            if shiprocket_configured():
                try: couriers += sr_rates(p['contact']['pincode'], parcel, p['total'], cod=is_cod(p))
                except Error as e: errors.append(e)
            if not couriers:
                if errors: raise errors[0]
                if not configured(): _key()
                raise Error('No courier is available for this pincode and parcel.', 502)
            couriers.sort(key=lambda x: (x['rate'] is None, x['rate'] or 0))
            share_days(couriers)
            for x in couriers:
                if is_air(x): x['air'] = True   # the admin marks air couriers; a fast order is booked with one
            if is_cod(p):
                # What the courier keeps for collecting the cash: Shipneer is asked again for the prepaid price of the
                # same parcel (its own draft number, never booked). A failure only leaves the split out.
                plain = []
                if shipneer_configured():
                    try: plain = add_order(order_payload(oid, {**p, 'method': 'prepaid', 'total': p['total'] - (p['cod_fee'] if 'cod_fee' in p else p.get('shipping') or 0)}, parcel, r['created'], self._ship_next_id(c)))['couriers']
                    except Error: pass
                cod_split(couriers, plain)
            sn.update({'ship_id': ship_id, 'parcel': parcel, 'couriers': couriers, 'chargeable_weight': weight, 'quoted': now})
            p['shipneer'] = sn
            self._ship_save(c, oid, r['state'], p)
            self.operation_log(c, s['user_id'], 'shipment_quoted', oid, None, {'parcel': parcel, 'couriers': len(couriers)}, 'Sent to ' + ' and '.join(providers()))
            return {'ok': True, 'couriers': couriers, **({'warning': str(errors[0])} if errors else {})}
        if action == 'ship_book':
            if r['state'] not in ('paid', 'packing'): raise Error('Only paid or packing orders can be booked.', 409)
            if sn.get('ordref'): raise Error('This order is already booked.', 409)
            code = str(data.get('code', ''))
            courier = next((x for x in sn.get('couriers') or [] if x['code'] == code), None)
            if not courier: raise Error('Choose a courier from the list.', 409)
            if now - sn.get('quoted', 0) > QUOTE_TTL: raise Error('These prices are over six hours old. Get courier prices again.', 409)
            self._ship_lots_ok(c, oid)
            via = 'shiprocket' if courier.get('via') == 'shiprocket' else 'shipneer'
            service = 'Shiprocket' if via == 'shiprocket' else 'Shipneer'
            if via == 'shiprocket':
                # A fresh reference per attempt: Shiprocket never accepts the same order id twice.
                booked = sr_book(f"{sn['ship_id']}-{now % 1000000}", oid, p, sn.get('parcel') or default_parcel(p['items']), r['created'], code)
            else:
                booked = book(sn['ship_id'], code)
            sn.update({'ordref': booked['ordref'], 'awb': booked['awb'], 'courier': booked['courier'] or courier['name'], 'via': via,
                       'charge': booked['charge'] if booked['charge'] is not None else courier['rate'], 'rate': courier['rate'], 'booked': now, 'booked_by': s['user_id']})
            sn.pop('couriers', None)
            p.update({'shipneer': sn, 'provider': sn['courier'], 'tracking': booked['awb'], 'tracking_status': 'Booked', 'tracking_events': []})
            p['history'].append({'state': 'shipped', 'at': now, 'note': f"Packed and booked with {sn['courier']}. Tracking number {booked['awb']}."})
            p.setdefault('internal_notes', []).append({'text': f"{service} booking {booked['ordref']} · {sn['courier']} · ₹{sn['charge']}" + ('' if booked.get('pickup', True) else ' · pickup not scheduled: ask for it in the Shiprocket panel'), 'at': now, 'actor': s['user_id']})
            self._ship_save(c, oid, 'shipped', p)
            self._ship_stock(c, s, oid, -1, 'ship', f"{oid} · {sn['courier']} {booked['awb']}")
            self.operation_log(c, s['user_id'], 'order_shipped', oid, before, {'state': 'shipped', 'provider': sn['courier'], 'tracking': booked['awb']}, 'Booked with ' + service)
            self.notice(c, oid, 'order_shipped')
            return {'ok': True, 'awb': booked['awb'], 'courier': sn['courier'], **({'via': via, 'pickup': booked.get('pickup', True)} if via == 'shiprocket' else {})}
        if action == 'ship_track':
            if not sn.get('ordref'): raise Error('This order has no courier booking.', 409)
            return {'ok': True, **self._apply_tracking(c, r, p, track(sn['ordref']))}
        if action == 'ship_cancel':
            if not sn.get('ordref'): raise Error('This order has no courier booking.', 409)
            if r['state'] != 'shipped': raise Error('Only a booked, undelivered shipment can be cancelled.', 409)
            reason = str(data.get('remarks', '')).strip()
            if len(reason) < 5: raise Error('Add a remark for cancelling this booking.')
            service = 'Shiprocket' if str(sn['ordref']).startswith('sr:') else 'Shipneer'
            cancel(sn['ordref'])
            sn.update({'cancelled': {'ordref': sn['ordref'], 'awb': sn.get('awb'), 'at': now}})
            for k in ('ordref', 'awb', 'courier', 'charge', 'booked', 'booked_by', 'couriers', 'quoted', 'tracking_checked', 'rate', 'returned', 'via'): sn.pop(k, None)
            p.update({'shipneer': sn, 'provider': None, 'tracking': None, 'tracking_status': None, 'tracking_events': []})
            p['history'].append({'state': 'packing', 'at': now, 'note': 'The courier booking was changed. A new tracking number follows.'})
            p.setdefault('internal_notes', []).append({'text': service + ' booking cancelled: ' + reason, 'at': now, 'actor': s['user_id']})
            self._ship_save(c, oid, 'packing', p)
            self._ship_stock(c, s, oid, 1, 'unship', f'{oid} · booking cancelled, parcel back in packing')
            self.operation_log(c, s['user_id'], 'shipment_cancelled', oid, before, {'state': 'packing'}, reason)
            return {'ok': True}
        if action == 'ship_restock':
            # The courier brought the parcel back (return to origin): its units go back on the shelf and the order is
            # closed as cancelled with a refund to make.
            if r['state'] != 'shipped' or not sn.get('ordref'): raise Error('Only a shipped parcel that came back can be restocked.', 409)
            if not sn.get('returned'): raise Error('The courier hasn’t reported this parcel as returned. Refresh tracking first.', 409)
            reason = str(data.get('remarks', '')).strip()
            if len(reason) < 5: raise Error('Add a remark, for example the parcel’s condition.')
            for res in c.execute("SELECT * FROM reservations WHERE order_id=? AND state='consumed'", (oid,)).fetchall():
                c.execute('UPDATE batches SET available=available+? WHERE id=?', (res['quantity'], res['batch']))
                c.execute("UPDATE reservations SET state='returned' WHERE id=?", (res['id'],))
                self.stock_move(c, s, res['batch'], res['quantity'], 'return', f'{oid} · returned by courier · {reason}')
            sn['restocked'] = now
            p['shipneer'] = sn
            if self.payment_status(c, oid) == 'captured': p['refund'] = 'pending_refund'
            p['history'].append({'state': 'cancelled', 'at': now, 'note': 'The parcel came back to us. Your refund follows.' if self.payment_status(c, oid) == 'captured' else 'The parcel came back to us, so this order is closed. Nothing was charged.'})
            self.cod_void(c, oid)
            p.setdefault('internal_notes', []).append({'text': 'Returned parcel restocked: ' + reason, 'at': now, 'actor': s['user_id']})
            self._ship_save(c, oid, 'cancelled', p)
            self.operation_log(c, s['user_id'], 'order_returned', oid, before, {'state': 'cancelled'}, reason)
            return {'ok': True}
        raise Error('Unsupported shipping action.', 404)

    def _apply_tracking(self, c, r, p, t):
        sn = p.get('shipneer') or {}
        now = int(time.time())
        sn['tracking_checked'] = now
        p['shipneer'] = sn
        p['tracking_status'] = t['status'] or p.get('tracking_status')
        p['tracking_events'] = t['events']
        state = r['state']
        if t['outcome'] == 'delivered' and state == 'shipped' and not sn.get('returned'):
            state = 'delivered'
            self.cod_collected(c, r['id'], p)
            at = next((e['at'] for e in t['events'] if e['note'].lower() == 'delivered' and e['at']), now)
            p['history'].append({'state': 'delivered', 'at': at})
            self.operation_log(c, 'shipneer', 'order_delivered', r['id'], {'state': 'shipped'}, {'state': 'delivered'}, 'Courier reported delivery')
            self.notice(c, r['id'], 'order_delivered')
        elif t['outcome'] == 'returned' and not sn.get('returned'):
            sn['returned'] = now
            p.setdefault('internal_notes', []).append({'text': 'Courier reports a return to origin (' + t['status'] + '). When the parcel arrives, use Restock returned parcel.', 'at': now, 'actor': 'shipneer'})
        self._ship_save(c, r['id'], state, p)
        return {'state': state, 'status': p['tracking_status'], 'events': t['events']}

    def shipping_tick(self):
        """Check every booked, undelivered parcel that wasn't checked in the last hour. Returns how many were checked."""
        if not configured(): return 0
        now = int(time.time())
        with self.db() as c:
            due = []
            for r in c.execute("SELECT id,data FROM orders WHERE state='shipped'"):
                sn = json.loads(r['data']).get('shipneer') or {}
                if sn.get('ordref') and now - (sn.get('tracking_checked') or 0) >= TRACK_EVERY: due.append((r['id'], sn['ordref']))
        done = 0
        for oid, ref in due:
            try: t = track(ref, timeout=20)
            except Error: continue  # that service is slow or down: this parcel waits for the next round
            with self.db() as c:
                r, p = self._ship_order(c, oid)
                if (p.get('shipneer') or {}).get('ordref') == ref and r['state'] == 'shipped':
                    self._apply_tracking(c, r, p, t); done += 1
        return done

    def shipping_scheduler(self):
        def loop():
            while True:
                try: self.shipping_tick()
                except Exception: pass
                try: self.notices_flush()  # deliveries the courier reported (app/msg91.py)
                except Exception: pass
                time.sleep(TICK)
        threading.Thread(target=loop, daemon=True, name='courier-tracking').start()

    def shipping_label(self, s, oid):
        self.require(s, 'admin')
        with self.db() as c:
            r, p = self.owned_order(c, s, oid)
        ref = (p.get('shipneer') or {}).get('ordref')
        if not ref: raise Error('This order has no courier booking.', 404)
        return label(ref)


# ---------------------------------------------------------------- product-page delivery check
# Uses Shipneer's free rate check, or Shiprocket's serviceability check when only Shiprocket is connected (no order is created). Answers are cached per pincode for a day, and each visitor
# gets a modest number of checks, so the page can't be used to hammer Shipneer.
CHECK_TTL = 24 * 3600
DISPATCH_DAYS = (3, 4)     # the site's own "Ships in 3–4 days", counted from payment
CHECK_LIMIT = 30           # checks per visitor per hour
_checks = {}               # session id -> [timestamps]
_cache = {}                # pincode -> (expires, answer)
_cache_lock = threading.Lock()


def delivery_days(pincode):
    """A plain estimate from Vadodara by destination region, counted from dispatch. Shown as "usually", never promised."""
    p = str(pincode)
    if p[:2] in ('36', '37', '38', '39'): return (2, 3)                       # Gujarat, Daman and Diu
    if p[:3] in ('744', '737') or p[:4] == '6825' or p[:2] in ('18', '19', '78', '79'):
        return (5, 8)                                                         # islands, J&K, Ladakh, the North East, Sikkim
    if p[:2] in ('30', '31', '32', '33', '34', '40', '41', '42', '43', '44', '45', '46', '47', '48', '49'):
        return (3, 5)                                                         # Rajasthan, Maharashtra, MP, Chhattisgarh, Goa
    return (4, 6)


def delivery_cod(pincode, opener=None):
    """Does a connected courier collect cash at this pincode? True, False, or None when it can't be told (no service
    connected, or one that can't be reached). Asked when a COD order is placed."""
    try:
        if shipneer_configured(): return bool(rates(pincode, BASE_GRAMS + GRAMS_PER_UNIT, SMALL_BOX, 1000, opener=opener, cod=True))
        if shiprocket_configured(): return bool(sr_rates(pincode, {'weight_g': BASE_GRAMS + GRAMS_PER_UNIT, **SMALL_BOX}, 1000, opener=opener, timeout=15, cod=True))
    except Error as e:
        if 'destination_pin' in str(e) or 'pincode' in str(e).lower(): return False
    return None


def delivery_check(visitor, pincode, opener=None):
    pin = str(pincode or '').strip()
    if not re.fullmatch(r'[1-9][0-9]{5}', pin): raise Error('Enter a 6-digit pincode that doesn’t start with 0.', field='pincode')
    now = time.time()
    with _cache_lock:
        hit = _cache.get(pin)
        if hit and hit[0] > now: return hit[1]
        recent = [t for t in _checks.get(visitor, []) if now - t < 3600]
        if len(recent) >= CHECK_LIMIT: raise Error('You’ve checked a lot of pincodes. Please try again in a while.', 429)
        _checks[visitor] = recent + [now]
    if not configured():
        return {'pincode': pin, 'status': 'unknown'}
    small, sr = {'weight_g': BASE_GRAMS + GRAMS_PER_UNIT, **SMALL_BOX}, None
    try:
        if shipneer_configured(): couriers = rates(pin, BASE_GRAMS + GRAMS_PER_UNIT, SMALL_BOX, 1000, opener=opener)
        else: couriers = sr = sr_rates(pin, small, 1000, opener=opener, timeout=15)
        status = 'yes' if couriers else 'no'
    except Error as e:
        if 'destination_pin' in str(e) or 'pincode' in str(e).lower(): status = 'no'
        else: return {'pincode': pin, 'status': 'unknown'}  # Shipneer slow or down: don't cache, don't guess
    answer = {'pincode': pin, 'status': status}
    if status == 'yes':
        # What the customer is told is the slower of two estimates at each end: the regional table and the couriers' own
        # (Shiprocket's, which often lists only air couriers while the parcel goes by surface). Dispatch time is separate.
        if sr is None and shiprocket_configured():
            try: sr = sr_rates(pin, small, 1000, opener=opener, timeout=15)
            except Error: sr = None
        table, est = delivery_days(pin), courier_days(sr)
        answer['days'] = [max(table[0], est[0]), max(table[1], est[1])] if est else list(table)
        answer['dispatch'] = list(DISPATCH_DAYS)
        # Cash on delivery is offered only where a connected courier collects cash. Unknown (a service down) is left out,
        # and checkout then lets the order through; the courier list at booking is the final word.
        try:
            if shipneer_configured(): answer['cod'] = bool(rates(pin, BASE_GRAMS + GRAMS_PER_UNIT, SMALL_BOX, 1000, opener=opener, cod=True))
            elif shiprocket_configured(): answer['cod'] = bool(sr_rates(pin, small, 1000, opener=opener, timeout=15, cod=True))
        except Error as e:
            if 'destination_pin' in str(e) or 'pincode' in str(e).lower(): answer['cod'] = False
    with _cache_lock:
        _cache[pin] = (now + CHECK_TTL, answer)
    return answer

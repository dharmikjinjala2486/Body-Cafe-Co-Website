"""Shiprocket beside Shipneer, against stand-ins for both: no request leaves this machine."""
import json
import os
import unittest
from unittest import mock
from urllib.parse import urlparse, parse_qs

from app import shipping
from app.server import Error
from app.test_shipping import Base, FakeShipneer


class FakeShiprocket:
    """Answers as apidocs.shiprocket.in documents. Unknown hosts go to the Shipneer stand-in."""
    def __init__(self, shipneer):
        self.shipneer, self.calls, self.status = shipneer, [], 'In Transit'
        self.assign_ok, self.pickup_ok, self.serviceable, self.logins, self.expire_token = True, True, True, 0, False

    def reply(self, body, status=200, ctype='application/json'):
        raw = body if isinstance(body, bytes) else (json.dumps(body).encode() if body is not None else b'')
        if status >= 400:
            err = shipping.urllib.error.HTTPError('x', status, 'err', {'Content-Type': ctype}, None)
            err.read = lambda: raw
            raise err
        resp = mock.MagicMock(); resp.__enter__.return_value = resp
        resp.read.return_value = raw; resp.headers = {'Content-Type': ctype}; resp.status = status
        return resp

    def __call__(self, req, timeout=30):
        url = urlparse(req.full_url)
        if url.hostname == 'labels.example': return self.reply(b'%PDF-1.4 shiprocket label', ctype='application/pdf')
        if url.hostname != 'apiv2.shiprocket.in': return self.shipneer(req, timeout=timeout)
        path = url.path.split('/v1/external/', 1)[1]
        body = json.loads(req.data) if req.data else None
        headers = {k.lower(): v for k, v in req.header_items()}
        self.calls.append((path, body, parse_qs(url.query), headers))
        if path == 'auth/login':
            self.logins += 1
            if body != {'email': 'api@example.test', 'password': 'api-user-password'}: return self.reply({'message': 'Invalid email and password combination', 'status_code': 400}, 400)
            return self.reply({'token': f'TOKEN-{self.logins}'})
        if self.expire_token:
            self.expire_token = False
            return self.reply({'message': 'Token has expired', 'status_code': 401}, 401)
        assert headers.get('authorization') == f'Bearer TOKEN-{self.logins}'
        if path == 'courier/serviceability/':
            if not self.serviceable: return self.reply({'status': 404, 'message': 'No courier serviceable'}, 404)
            return self.reply({'status': 200, 'data': {'available_courier_companies': [
                {'courier_company_id': 43, 'courier_name': 'Delhivery Surface', 'rate': 62.4, 'freight_charge': 54, 'estimated_delivery_days': '4', 'blocked': 0},
                {'courier_company_id': 51, 'courier_name': 'Xpressbees Surface', 'rate': 48, 'estimated_delivery_days': '3', 'blocked': 0, 'etd': 'Dec 19, 2026',
                 'rating': 4.82, 'is_surface': True, 'cutoff_time': '11:00', 'suppress_date': 'Dec 17, 2026', 'rto_charges': 44, 'charge_weight': 0.5},
                {'courier_company_id': 99, 'courier_name': 'Blocked one', 'rate': 1, 'blocked': 1}]}})
        if path == 'orders/create/adhoc': return self.reply({'order_id': 16161616, 'shipment_id': 15151515, 'status': 'NEW', 'status_code': 1, 'awb_code': None})
        if path == 'courier/assign/awb':
            if not self.assign_ok: return self.reply({'awb_assign_status': 0, 'response': {'data': {'awb_assign_error': 'Wallet balance is low'}}})
            return self.reply({'awb_assign_status': 1, 'response': {'data': {'courier_company_id': body['courier_id'], 'awb_code': '321055706540', 'courier_name': 'Xpressbees Surface', 'shipment_id': 15151515}}})
        if path == 'courier/generate/pickup':
            if not self.pickup_ok: return self.reply({'message': 'Pickup could not be scheduled', 'status_code': 400}, 400)
            return self.reply({'pickup_status': 1, 'response': {'pickup_scheduled_date': '2026-12-10 12:00:00'}})
        if path == 'courier/generate/label': return self.reply({'label_created': 1, 'label_url': 'https://labels.example/label.pdf'})
        if path == 'orders/cancel': return self.reply(None, 204)
        if path.startswith('courier/track/awb/'):
            return self.reply({'tracking_data': {'track_status': 1, 'shipment_track': [{'awb_code': '321055706540', 'current_status': self.status, 'courier_name': 'Xpressbees Surface'}],
                'shipment_track_activities': [{'date': '2026-11-04 19:29:00', 'status': 'X', 'activity': self.status, 'location': 'MADANPALLI, ANDHRA PRADESH'},
                                              {'date': '2026-11-02 10:46:27', 'activity': 'Shipment Booked', 'location': 'NA'}]}})
        return self.reply({'message': '404 Not Found', 'status_code': 404}, 404)

    def paths(self):
        return [c[0] for c in self.calls]


class RocketBase(Base):
    ENV = {'SHIPROCKET_EMAIL': 'api@example.test', 'SHIPROCKET_PASSWORD': 'api-user-password', 'SHIPROCKET_PICKUP': 'Por'}

    def setUp(self):
        super().setUp()
        shipping._sr_token.clear()
        self.env2 = mock.patch.dict(os.environ, self.ENV); self.env2.start()
        self.rocket = FakeShiprocket(self.fake)
        self.net2 = mock.patch('urllib.request.urlopen', self.rocket); self.net2.start()

    def tearDown(self):
        self.net2.stop(); self.env2.stop(); shipping._sr_token.clear()
        super().tearDown()


class BothServices(RocketBase):
    def test_prices_from_both_in_one_list_cheapest_first(self):
        oid = self.paid_order()
        couriers = self.store.admin(self.admin, 'ship_quote', {'id': oid})['couriers']
        self.assertEqual([(x['code'], x.get('via')) for x in couriers], [('sr:51', 'shiprocket'), ('CODE-XB', None), ('sr:43', 'shiprocket'), ('CODE-BD', None)])
        self.assertEqual(couriers[0]['days'], 3)
        # Shiprocket's other details ride along for staff; a courier that sends none has none.
        first = next(x for x in couriers if x['code'] == 'sr:51')
        self.assertEqual((first['price'], first['gst'], first['rate'], first.get('gst_assumed')), (40.68, 7.32, 48, True))
        self.assertEqual({k: first.get(k) for k in ('etd', 'rating', 'mode', 'cutoff', 'pickup', 'rto', 'weight')},
                         {'etd': 'Dec 19, 2026', 'rating': 4.8, 'mode': 'surface', 'cutoff': '11:00', 'pickup': 'Dec 17, 2026', 'rto': 44, 'weight': 0.5})
        self.assertNotIn('etd', next(x for x in couriers if x['code'] == 'sr:43'))
        path, _, query, _ = next(c for c in self.rocket.calls if c[0] == 'courier/serviceability/')
        self.assertEqual({k: v[0] for k, v in query.items()}, {'pickup_postcode': '391243', 'delivery_postcode': '390001', 'cod': '0', 'weight': '0.5',
                                                              'length': '11', 'breadth': '7', 'height': '4', 'declared_value': str(self.get(oid)['total'])})
        self.assertNotIn('orders/create/adhoc', self.rocket.paths())  # getting prices makes no Shiprocket order

    def test_booking_with_shiprocket(self):
        oid = self.paid_order()
        self.store.admin(self.admin, 'ship_quote', {'id': oid})
        r = self.store.admin(self.admin, 'ship_book', {'id': oid, 'code': 'sr:51'})
        self.assertEqual((r['courier'], r['awb'], r['via'], r['pickup']), ('Xpressbees Surface', '321055706540', 'shiprocket', True))
        made = next(c[1] for c in self.rocket.calls if c[0] == 'orders/create/adhoc')
        self.assertRegex(made['order_id'], r'^\d+-\d+$')
        self.assertEqual((made['pickup_location'], made['comment'], made['billing_state'], made['billing_phone'], made['payment_method'], made['shipping_is_billing']),
                         ('Por', oid, 'Gujarat', '9876543210', 'Prepaid', True))
        self.assertEqual((made['weight'], made['length'], made['breadth'], made['height'], made['order_items'][0]['units']), (0.5, 11, 7, 4, 2))
        self.assertEqual(next(c[1] for c in self.rocket.calls if c[0] == 'courier/assign/awb'), {'shipment_id': 15151515, 'courier_id': 51})
        self.assertEqual(next(c[1] for c in self.rocket.calls if c[0] == 'courier/generate/pickup'), {'shipment_id': [15151515]})
        self.assertFalse([c for c in self.fake.calls if c[0] == 'book_parcel'])  # Shipneer books nothing
        o = self.get(oid)
        self.assertEqual((o['state'], o['provider'], o['tracking']), ('shipped', 'Xpressbees Surface', '321055706540'))
        self.assertEqual((o['shipneer']['via'], o['shipneer']['ordref'], o['shipneer']['charge']), ('shiprocket', 'sr:16161616:15151515:321055706540', 48))
        self.assertIn('Shiprocket booking', o['internal_notes'][-1]['text'])
        with self.assertRaises(Error): self.store.admin(self.admin, 'ship_quote', {'id': oid})  # already booked

    def test_booking_with_shipneer_still_works(self):
        oid = self.paid_order()
        r = self.book(oid, 'CODE-BD')
        self.assertEqual(r, {'ok': True, 'awb': '375212486387', 'courier': 'BlueDart'})
        self.assertEqual(self.get(oid)['shipneer']['via'], 'shipneer')
        self.assertNotIn('orders/create/adhoc', self.rocket.paths())

    def test_a_failed_courier_assignment_cancels_the_half_made_order(self):
        oid = self.paid_order()
        self.store.admin(self.admin, 'ship_quote', {'id': oid})
        self.rocket.assign_ok = False
        with self.assertRaises(Error) as e: self.store.admin(self.admin, 'ship_book', {'id': oid, 'code': 'sr:51'})
        self.assertIn('Wallet balance is low', str(e.exception))
        self.assertEqual(self.rocket.calls[-1][:2], ('orders/cancel', {'ids': [16161616]}))
        self.assertEqual(self.get(oid)['state'], 'paid')
        self.rocket.assign_ok = True
        self.assertEqual(self.store.admin(self.admin, 'ship_book', {'id': oid, 'code': 'sr:51'})['awb'], '321055706540')  # the same prices can be used again

    def test_pickup_not_scheduled_is_reported_not_fatal(self):
        oid = self.paid_order()
        self.store.admin(self.admin, 'ship_quote', {'id': oid})
        self.rocket.pickup_ok = False
        r = self.store.admin(self.admin, 'ship_book', {'id': oid, 'code': 'sr:43'})
        self.assertIs(r['pickup'], False)
        o = self.get(oid)
        self.assertEqual(o['state'], 'shipped')
        self.assertIn('pickup not scheduled', o['internal_notes'][-1]['text'])

    def test_tracking_label_and_cancel_go_to_shiprocket(self):
        oid = self.paid_order()
        self.store.admin(self.admin, 'ship_quote', {'id': oid}); self.store.admin(self.admin, 'ship_book', {'id': oid, 'code': 'sr:51'})
        t = self.store.admin(self.admin, 'ship_track', {'id': oid})
        self.assertEqual((t['status'], t['events'][0]['location'], t['events'][0]['at'], t['events'][1]['location']), ('In Transit', 'Madanpalli, Andhra Pradesh', 1793800740, ''))
        self.assertEqual(self.store.shipping_label(self.admin, oid), ('application/pdf', b'%PDF-1.4 shiprocket label'))
        self.assertEqual(next(c[1] for c in self.rocket.calls if c[0] == 'courier/generate/label'), {'shipment_id': [15151515]})
        self.store.admin(self.admin, 'ship_cancel', {'id': oid, 'remarks': 'Wrong parcel size'})
        self.assertEqual(self.rocket.calls[-1][:2], ('orders/cancel', {'ids': [16161616]}))
        o = self.get(oid)
        self.assertEqual((o['state'], o['tracking']), ('packing', None))
        self.assertNotIn('via', o['shipneer']); self.assertNotIn('ordref', o['shipneer'])
        self.assertIn('Shiprocket booking cancelled', o['internal_notes'][-1]['text'])

    def test_hourly_check_closes_a_delivered_shiprocket_order(self):
        oid = self.paid_order()
        self.store.admin(self.admin, 'ship_quote', {'id': oid}); self.store.admin(self.admin, 'ship_book', {'id': oid, 'code': 'sr:51'})
        self.rocket.status = 'Delivered'
        self.assertEqual(self.store.shipping_tick(), 1)
        self.assertEqual(self.get(oid)['state'], 'delivered')

    def test_a_returning_parcel_is_flagged(self):
        oid = self.paid_order()
        self.store.admin(self.admin, 'ship_quote', {'id': oid}); self.store.admin(self.admin, 'ship_book', {'id': oid, 'code': 'sr:51'})
        self.rocket.status = 'RTO Initiated'
        self.store.admin(self.admin, 'ship_track', {'id': oid})
        self.assertTrue(self.get(oid)['shipneer']['returned'])

    def test_one_sign_in_is_reused_and_an_expired_token_signs_in_again(self):
        oid = self.paid_order()
        self.store.admin(self.admin, 'ship_quote', {'id': oid}); self.store.admin(self.admin, 'ship_quote', {'id': oid})
        self.assertEqual(self.rocket.logins, 1)
        self.rocket.expire_token = True
        self.store.admin(self.admin, 'ship_quote', {'id': oid})
        self.assertEqual(self.rocket.logins, 2)

    def test_one_service_down_still_gives_the_others_prices(self):
        oid = self.paid_order()
        self.rocket.serviceable = False
        r = self.store.admin(self.admin, 'ship_quote', {'id': oid})
        self.assertEqual([x['code'] for x in r['couriers']], ['CODE-XB', 'CODE-BD'])
        self.assertIn('Shiprocket', r['warning'])

    def test_secrets_never_reach_the_order_or_the_customer(self):
        oid = self.paid_order()
        self.store.admin(self.admin, 'ship_quote', {'id': oid}); self.store.admin(self.admin, 'ship_book', {'id': oid, 'code': 'sr:51'})
        text = json.dumps(self.store.snapshot(self.admin)) + json.dumps(self.store.account_view(self.customer))
        for secret in ('api-user-password', 'TOKEN-1', 'labels.example'): self.assertNotIn(secret, text)
        mine = json.dumps(self.store.account_view(self.customer))
        self.assertNotIn('sr:16161616', mine)  # the booking record is staff-only


class ShiprocketAlone(RocketBase):
    def setUp(self):
        super().setUp()
        self.env3 = mock.patch.dict(os.environ, {'SHIPNEER_API_KEY': ''}); self.env3.start()
        self.nofile = mock.patch.object(shipping, '_env_file', lambda: {}); self.nofile.start()

    def tearDown(self):
        self.nofile.stop(); self.env3.stop()
        super().tearDown()

    def test_shiprocket_works_without_shipneer(self):
        self.assertEqual(shipping.providers(), ['Shiprocket'])
        oid = self.paid_order()
        couriers = self.store.admin(self.admin, 'ship_quote', {'id': oid})['couriers']
        self.assertEqual([x['code'] for x in couriers], ['sr:51', 'sr:43'])
        self.assertFalse(self.fake.calls)
        self.assertEqual(self.store.admin(self.admin, 'ship_book', {'id': oid, 'code': 'sr:51'})['via'], 'shiprocket')
        ship = next(i for i in self.store.snapshot(self.admin)['integrations'] if i['id'] == 'shipping')
        self.assertEqual((ship['state'], ship['providers']), ('connected', ['Shiprocket']))

    def test_pincode_check_uses_shiprocket(self):
        with shipping._cache_lock: shipping._cache.clear()
        self.assertEqual(shipping.delivery_check('visitor-1', '395001')['status'], 'yes')
        self.rocket.serviceable = False
        self.assertEqual(shipping.delivery_check('visitor-1', '744101')['status'], 'unknown')  # a refusal we can't read is not a "no"
        with shipping._cache_lock: shipping._cache.clear()

    def test_wrong_api_user_is_a_clear_error(self):
        oid = self.paid_order()
        with mock.patch.dict(os.environ, {'SHIPROCKET_PASSWORD': 'wrong'}):
            with self.assertRaises(Error) as e: self.store.admin(self.admin, 'ship_quote', {'id': oid})
        self.assertIn('Shiprocket', str(e.exception))


class SharedDays(unittest.TestCase):
    """Shipneer gives no delivery estimate, so its rows take Shiprocket's for the same carrier and mode."""
    def test_shipneer_rows_take_the_matching_estimate(self):
        rows = shipping.share_days([
            {'name': 'Xpressbees  0.5Kg', 'code': 'a', 'rate': 48.8},
            {'name': 'BlueDart Air 0.5Kg', 'code': 'b', 'rate': 146.1},
            {'name': 'Delhivery  0.5Kg', 'code': 'c', 'rate': 59.6},
            {'name': 'DTDC  0.5Kg', 'code': 'd', 'rate': 54.2},
            {'name': 'Xpressbees Surface', 'code': 'sr:1', 'rate': 69.7, 'via': 'shiprocket', 'days': 6},
            {'name': 'Blue Dart Air', 'code': 'sr:2', 'rate': 132.8, 'via': 'shiprocket', 'days': 2, 'etd': 'Dec 18, 2026'},
            {'name': 'Delhivery Air', 'code': 'sr:3', 'rate': 101.7, 'via': 'shiprocket', 'days': 4}])
        got = {x['code']: (x.get('days'), x.get('days_via')) for x in rows}
        self.assertEqual(got['a'], (6, 'shiprocket'))
        self.assertEqual(got['b'], (2, 'shiprocket'))
        self.assertEqual(next(x for x in rows if x['code'] == 'b')['etd'], 'Dec 18, 2026')   # the date comes with the days
        self.assertEqual(got['c'], (None, None))    # surface never takes an air estimate
        self.assertEqual(got['d'], (None, None))    # a carrier Shiprocket doesn't list
        self.assertEqual(got['sr:1'], (6, None))
        self.assertEqual(shipping.courier_days(rows), [2, 6])
        self.assertIsNone(shipping.courier_days([{'name': 'x'}]))

    def test_gst_split_follows_the_setting(self):
        self.assertEqual(shipping.sr_gst_split(118, ''), (100.0, 18.0, 118))         # not confirmed: worked back as if included
        self.assertEqual(shipping.sr_gst_split(118, 'included'), (100.0, 18.0, 118))
        self.assertEqual(shipping.sr_gst_split(100, 'excluded'), (100, 18.0, 118.0))
        self.assertEqual(shipping.sr_gst_split(None, 'excluded'), (None, None, None))

    def test_extra_details_are_kept_only_when_well_formed(self):
        self.assertEqual(shipping._sr_extra({'courier_company_id': 7, 'etd': 'x' * 40, 'rating': 9, 'is_surface': 'no', 'cutoff_time': 'noon', 'rto_charges': 0, 'charge_weight': '1'}, 8), {})
        self.assertEqual(shipping._sr_extra({'courier_company_id': 7, 'is_surface': False}, '7'), {'mode': 'air', 'recommended': True})


if __name__ == '__main__':
    import unittest
    unittest.main()


class CodSplit(unittest.TestCase):
    def test_cod_price_is_split_into_shipping_and_the_courier_fee(self):
        rows = [{'code': 'D1', 'name': 'DTDC', 'rate': 103.9}, {'code': 'E1', 'name': 'Ekart', 'rate': 106.6}, {'code': 'X9', 'name': 'New', 'rate': 90},
                {'code': 'sr:5', 'name': 'Xpressbees Surface', 'rate': 122.2, 'via': 'shiprocket', 'cod_charge': 52.48}, {'code': 'sr:6', 'name': 'No fee named', 'rate': 80, 'via': 'shiprocket'}]
        shipping.cod_split(rows, [{'code': 'other-token', 'name': 'DTDC', 'rate': 54.2}, {'code': 'E7', 'name': ' ekart ', 'rate': 64}, {'code': 'z', 'name': 'Xpressbees Surface', 'rate': 1}])  # matched by name: codes change every reply
        self.assertEqual([(r.get('freight'), r.get('cod_charge')) for r in rows], [(54.2, 49.7), (64, 42.6), (None, None), (69.72, 52.48), (None, None)])
        self.assertEqual([r['rate'] for r in rows], [103.9, 106.6, 90, 122.2, 80])  # totals are never changed


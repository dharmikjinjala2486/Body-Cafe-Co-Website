"""Coming Soon sign-ups: the email addresses visitors leave on the Coming Soon page."""
import tempfile
import unittest
from pathlib import Path

from app.server import Store, Error


class SoonSignupTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory(); self.store = Store(Path(self.tmp.name) / 'test.db')
        self.guest = self.store.session('')[0]
        self.admin = {'role': 'admin', 'user_id': 'store-owner', 'name': 'Store admin'}

    def tearDown(self): self.tmp.cleanup()

    def test_an_address_is_kept_and_shown_to_the_admin_only(self):
        self.assertEqual(self.store.soon_signup(self.guest, {'email': '  Asha@Example.com '}), {'ok': True})
        rows = self.store.snapshot(self.admin)['soon_signups']
        self.assertEqual([r['email'] for r in rows], ['Asha@Example.com'])
        self.assertIsInstance(rows[0]['created'], int)
        self.assertNotIn('soon_signups', self.store.snapshot(self.guest))

    def test_the_same_address_is_kept_once_whatever_its_capitals(self):
        for email in ('asha@example.com', 'ASHA@example.com', 'asha@example.com'):
            self.assertEqual(self.store.soon_signup(self.guest, {'email': email}), {'ok': True})
        other = self.store.session('')[0]
        self.assertEqual(self.store.soon_signup(other, {'email': 'Asha@Example.com'}), {'ok': True})
        self.assertEqual(len(self.store.snapshot(self.admin)['soon_signups']), 1)

    def test_something_that_is_not_an_address_is_refused(self):
        for bad in ('', 'asha', 'asha@', '@example.com', 'asha@example', 'a b@example.com', 'asha@example.c', 'a' * 250 + '@example.com', None, 7):
            with self.assertRaises(Error): self.store.soon_signup(self.guest, {'email': bad})
        with self.assertRaises(Error): self.store.soon_signup(self.guest, {})
        self.assertEqual(self.store.snapshot(self.admin)['soon_signups'], [])

    def test_one_visitor_can_send_five_new_addresses_an_hour(self):
        for i in range(5): self.store.soon_signup(self.guest, {'email': 'p%d@example.com' % i})
        with self.assertRaises(Error) as e: self.store.soon_signup(self.guest, {'email': 'p6@example.com'})
        self.assertEqual(e.exception.status, 429)
        self.assertEqual(self.store.soon_signup(self.guest, {'email': 'p0@example.com'}), {'ok': True})  # already kept: no new row, no limit
        self.assertEqual(self.store.soon_signup(self.store.session('')[0], {'email': 'p6@example.com'}), {'ok': True})
        self.assertEqual(len(self.store.snapshot(self.admin)['soon_signups']), 6)


if __name__ == '__main__': unittest.main()

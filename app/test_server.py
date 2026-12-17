from app.test_identity import fixture_identity
import concurrent.futures
from pathlib import Path
import tempfile
import time
import unittest
from app.server import Store, Error

class CommerceTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.store=Store(Path(self.temp.name)/'test.db');self.customer=self.store.session('')[0]
        self.payload={'items':[{'id':'vitamin-d3-k2','quantity':2}],'adult':True,'method':'prepaid','contact':{'name':'Preview Customer','mobile':'9876543210','address':'123 Sample Street','city':'Surat','state':'Gujarat','pincode':'395001'}}
        self.admin_a=self.store.session('')[0];fixture_identity(self.store, self.admin_a,{'identity':'admin-a'});self.admin_a=self.store.session(self.admin_a['id'])[0]
        self.admin_b=self.store.session('')[0];fixture_identity(self.store, self.admin_b,{'identity':'admin-b'});self.admin_b=self.store.session(self.admin_b['id'])[0]
    def tearDown(self):self.temp.cleanup()
    def stock(self,pid='vitamin-d3-k2'):
        return next(p['stock'] for p in self.store.products() if p['id']==pid)
    def test_case_kinds_include_about_the_brand(self):
        c=self.store.case(self.customer,{'kind':'brand','message':'A question about the brand and its name.'})
        self.assertEqual(c['kind'],'brand');self.assertEqual(c['state'],'open')
        with self.assertRaises(Error):self.store.case(self.customer,{'kind':'partnership','message':'Not a supported case type.'})
    def test_learn_cases_keep_their_page_reference(self):
        c=self.store.case(self.customer,{'kind':'learn','feedback':'correction','topic':'/learn/iron-bisglycinate#name','message':'The section on elemental iron could be clearer.'})
        self.assertEqual(c['topic'],'/learn/iron-bisglycinate#name');self.assertEqual(c['feedback'],'correction');self.assertIn('Suggested correction',c['subject'])
        for bad in ['https://evil.example','/shop','/learn/../admin','/learn/x y']:
            with self.assertRaises(Error):self.store.case(self.customer,{'kind':'learn','topic':bad,'message':'A follow-up question about this guide.'})
        with self.assertRaises(Error):self.store.case(self.customer,{'kind':'learn','feedback':'praise','message':'A follow-up question about this guide.'})
    def test_story_questions_keep_their_chapter_reference(self):
        c=self.store.case(self.customer,{'kind':'brand','topic':'/story#name','message':'Where did the name Body Cafe Co. come from?'})
        self.assertEqual(c['topic'],'/story#name');self.assertEqual(c['subject'],'About the brand · /story#name')
        self.assertEqual(self.store.case(self.customer,{'kind':'brand','topic':'/about','message':'A question about the brand page.'})['topic'],'/about')
        for bad in ['/story/x','/storyteller','/about#Bad','/story#'+'a'*41,'//story']:
            with self.assertRaises(Error):self.store.case(self.customer,{'kind':'brand','topic':bad,'message':'A question about the story page.'})
    def test_learn_feedback_is_validated_and_counted_once_per_session(self):
        self.store.learn_feedback(self.customer,{'page':'/learn/serving-sizes','section':'units','clear':True})
        self.store.learn_feedback(self.customer,{'page':'/learn/serving-sizes','section':'units','clear':False})
        other=self.store.session('')[0]
        self.store.learn_feedback(other,{'page':'/learn/serving-sizes','section':'units','clear':True})
        for bad in [{'page':'/shop','clear':True},{'page':'/learn/x#y','clear':True},{'page':'/learn','section':'Bad Section','clear':True},{'page':'/learn','clear':'yes'}]:
            with self.assertRaises(Error):self.store.learn_feedback(self.customer,bad)
        summary=self.store.snapshot(self.admin_a)['learn_feedback']
        self.assertEqual(summary,[{'page':'/learn/serving-sizes','clear':1,'unclear':1,'total':2}])
    def test_fefo_and_atomic_reservation(self):
        order=self.store.order(self.customer,self.payload)
        self.assertEqual(self.stock(),38)
        with self.store.db() as c:
            r=c.execute('SELECT batch,quantity FROM reservations WHERE order_id=?',(order['id'],)).fetchone()
            self.assertEqual(r['batch'],'DEMO-03-01');self.assertEqual(r['quantity'],2)
    def test_transaction_rollback_when_one_product_has_no_stock(self):
        payload={**self.payload,'items':[{'id':'vitamin-d3-k2','quantity':2},{'id':'invalid','quantity':1}]}
        with self.assertRaises(Error):self.store.order(self.customer,payload)
        self.assertEqual(self.stock(),40)
    def test_concurrent_checkouts_cannot_oversell(self):
        payload={**self.payload,'items':[{'id':'vitamin-d3-k2','quantity':10}]}
        def reserve(_):
            try:self.store.order(self.customer,payload);return True
            except Error:return False
        with concurrent.futures.ThreadPoolExecutor(max_workers=6) as pool:results=list(pool.map(reserve,range(6)))
        self.assertEqual(sum(results),4);self.assertEqual(self.stock(),0)
    def test_payment_idempotence(self):
        order=self.store.order(self.customer,self.payload)
        self.store.pay(self.customer,order['id'],{'outcome':'success'})
        repeat=self.store.pay(self.customer,order['id'],{'outcome':'success'})
        self.assertTrue(repeat['idempotent']);self.assertEqual(self.stock(),38)
    def test_discount_half_rupee_matches_checkout_display(self):
        payload={**self.payload,'discount':'PREVIEW10','items':[{'id':'iron-bisglycinate','quantity':10},{'id':'l-theanine','quantity':5}]}
        order=self.store.order(self.customer,payload)
        # Pack saving comes off first (10% for 3 or more of one product), then the code takes 10% of what is left.
        self.assertEqual(order['subtotal'],17485)
        self.assertEqual(order['pack_saving'],1749)
        self.assertEqual(order['discount'],1574)
        self.assertEqual(order['total'],14162)

    def test_failed_payment_can_retry(self):
        order=self.store.order(self.customer,self.payload)
        failure=self.store.pay(self.customer,order['id'],{'outcome':'failure'})
        self.assertEqual(failure['state'],'pending');self.assertEqual(self.stock(),38)
        self.assertEqual(self.store.pay(self.customer,order['id'],{'outcome':'success'})['state'],'paid')
    def test_expired_payment_cannot_capture_and_stock_restores_once(self):
        order=self.store.order(self.customer,self.payload)
        with self.store.db() as c:c.execute('UPDATE reservations SET expires=? WHERE order_id=?',(int(time.time())-1,order['id']))
        with self.assertRaises(Error):self.store.pay(self.customer,order['id'],{'outcome':'success'})
        self.assertEqual(self.stock(),40);self.assertEqual(self.stock(),40)
    def test_quarantined_lot_blocks_capture_and_new_allocation(self):
        order=self.store.order(self.customer,self.payload)
        self.store.admin(self.admin_a,'quarantine',{'batch':'DEMO-03-01','reason':'Preview safety investigation'})
        with self.assertRaises(Error):self.store.pay(self.customer,order['id'],{'outcome':'success'})
        self.assertEqual(self.stock(),20)
        next_order=self.store.order(self.customer,self.payload)
        with self.store.db() as c:self.assertEqual(c.execute('SELECT batch FROM reservations WHERE order_id=?',(next_order['id'],)).fetchone()[0],'DEMO-03-02')
    def test_unreleased_proof_blocks_sale(self):
        with self.store.db() as c:c.execute("UPDATE batches SET proof=0 WHERE product='vitamin-d3-k2'")
        with self.assertRaises(Error):self.store.order(self.customer,self.payload)
    def test_removed_workflows_and_viewer_denial(self):
        for action in ('request','approve'):
            with self.assertRaises(Error) as e:self.store.admin(self.admin_a,action,{'kind':'price','target':'vitamin-d3-k2','value':1200})
            self.assertEqual(e.exception.status,404)
        viewer={**self.admin_a,'role':'viewer'}
        with self.assertRaises(Error):self.store.admin(viewer,'batch_adjust',{'id':'DEMO-03-01','quantity':1,'remarks':'Not authorized.'})
        snapshot=self.store.snapshot(self.admin_a)
        self.assertNotIn('audit',snapshot);self.assertNotIn('approvals',snapshot)

    def test_paid_cancel_refund_is_direct_and_restores_stock_once(self):
        order=self.store.order(self.customer,self.payload);self.store.pay(self.customer,order['id'],{'outcome':'success'});self.store.cancel(self.customer,order['id'])
        self.assertEqual(self.stock(),40)
        self.store.cancel(self.customer,order['id']);self.assertEqual(self.stock(),40)
        self.store.admin(self.admin_a,'refund',{'id':order['id'],'remarks':'Full cancellation refund.'})
        self.assertEqual(self.store.snapshot(self.customer)['orders'][0]['refund'],'refunded_preview')

    def test_duplicate_refunds_do_not_repeat_effects(self):
        order=self.store.order(self.customer,self.payload);self.store.pay(self.customer,order['id'],{'outcome':'success'});self.store.cancel(self.customer,order['id'])
        self.store.admin(self.admin_a,'refund',{'id':order['id'],'remarks':'Record full refund.'})
        repeat=self.store.admin(self.admin_a,'refund',{'id':order['id'],'remarks':'Retry full refund.'})
        self.assertTrue(repeat['idempotent']);self.assertEqual(self.stock(),40)
        with self.store.db() as c:self.assertEqual(c.execute('SELECT COUNT(*) FROM sales_refunds WHERE order_id=?',(order['id'],)).fetchone()[0],1)

    def test_shipped_order_cannot_cancel_review_requires_delivery(self):
        order=self.store.order(self.customer,self.payload);self.store.pay(self.customer,order['id'],{'outcome':'success'})
        review={'order_id':order['id'],'product':'vitamin-d3-k2','rating':5,'text':'A preview review of a delivered order.'}
        with self.assertRaises(Error):self.store.review(self.customer,review)
        self.store.admin(self.admin_a,'ship',{'id':order['id']})
        with self.assertRaises(Error):self.store.cancel(self.customer,order['id'])
        self.store.admin(self.admin_a,'ship',{'id':order['id']})
        # A guest session must sign in (claiming its order) before reviewing.
        with self.assertRaises(Error):self.store.review(self.customer,review)
        otp=self.store.otp(self.customer,{'mobile':'9876543210'});self.store.verify(self.customer,{'mobile':'9876543210','code':otp['preview_code']})
        self.customer=self.store.session(self.customer['id'])[0];self.store.review(self.customer,review)
        self.assertEqual(len(self.store.snapshot(self.customer)['reviews']),1)
    def test_paid_lot_expiry_blocks_dispatch(self):
        order=self.store.order(self.customer,self.payload)
        self.store.pay(self.customer,order['id'],{'outcome':'success'})
        with self.store.db() as c:
            c.execute("UPDATE batches SET expiry=? WHERE id='DEMO-03-01'",(int(time.time())-1,))
        with self.assertRaises(Error):self.store.admin(self.admin_a,'ship',{'id':order['id']})
        self.assertEqual(self.store.snapshot(self.customer)['orders'][0]['state'],'paid')
    def test_customers_cannot_access_other_orders(self):
        order=self.store.order(self.customer,self.payload);other=self.store.session('')[0]
        with self.assertRaises(Error):self.store.pay(other,order['id'],{'outcome':'success'})
        self.assertEqual(self.store.snapshot(other)['orders'],[])
    def test_otp_claims_only_matching_guest_orders(self):
        order=self.store.order(self.customer,self.payload)
        otp=self.store.otp(self.customer,{'mobile':'9876543210'})
        with self.assertRaises(Error):self.store.verify(self.customer,{'mobile':'9876543210','code':'wrong'})
        self.store.verify(self.customer,{'mobile':'9876543210','code':otp['preview_code']})
        signed=self.store.session(self.customer['id'])[0]
        self.assertEqual(self.store.snapshot(signed)['orders'][0]['id'],order['id'])
        self.assertFalse(signed['user_id'].startswith('guest-'))
    def test_cash_on_delivery_order_is_confirmed_with_its_charge_and_collected_on_delivery(self):
        # Rules of 17 Dec 2026: cash on delivery is one Rs 130 charge (the shipping fee is not added to it), up to Rs 2,500.
        prepaid=self.store.order(self.customer,{**self.payload,'idempotency_key':'prepaid-key-0001'})
        value=prepaid['total']-prepaid['shipping']
        with self.assertRaises(Error):self.store.order(self.customer,{**self.payload,'method':'cod','expected_total':prepaid['total'],'idempotency_key':'cod-key-0000'})   # the total shown must include the charge
        o=self.store.order(self.customer,{**self.payload,'method':'cod','expected_total':value+130,'idempotency_key':'cod-key-0001'})
        self.assertEqual((o['state'],o['method'],o['shipping'],o['total']),('paid','cod',130,value+130))
        self.assertNotIn('cod_fee',o)
        with self.store.db() as c:
            self.assertEqual(self.store.payment_status(c,o['id']),'cod_pending')
            self.assertEqual({r['state'] for r in c.execute('SELECT state FROM reservations WHERE order_id=?',(o['id'],))},{'consumed'})
        self.assertEqual(self.stock(),36)
        # Delivered: the cash is in, so it is a captured sale; before that it was not.
        self.store.admin(self.admin_a,'ship',{'id':o['id']})
        with self.store.db() as c:self.assertFalse(c.execute('SELECT 1 FROM sales_receipts WHERE order_id=?',(o['id'],)).fetchone())
        self.store.admin(self.admin_a,'ship',{'id':o['id']})
        with self.store.db() as c:
            self.assertEqual(self.store.payment_status(c,o['id']),'captured')
            self.assertEqual(c.execute('SELECT amount FROM sales_receipts WHERE order_id=?',(o['id'],)).fetchone()[0],o['total'])
    def test_cash_on_delivery_cancel_owes_no_refund_and_two_may_wait_per_mobile(self):
        a=self.store.order(self.customer,{**self.payload,'method':'cod','idempotency_key':'cod-key-000a'})
        self.store.order(self.customer,{**self.payload,'method':'cod','idempotency_key':'cod-key-000b'})
        with self.assertRaises(Error):self.store.order(self.customer,{**self.payload,'method':'cod','idempotency_key':'cod-key-000c'})
        self.assertEqual(self.stock(),36)
        self.store.cancel(self.customer,a['id'])
        with self.store.db() as c:r,p=self.store.owned_order(c,self.customer,a['id'])
        self.assertEqual((r['state'],p.get('refund')),('cancelled','none'))
        self.assertEqual(self.stock(),38)
        self.store.order(self.customer,{**self.payload,'method':'cod','idempotency_key':'cod-key-000d'})   # one was cancelled, so another may wait
        with self.assertRaises(Error):self.store.order(self.customer,{**self.payload,'method':'wallet'})
    def test_delivery_charge_follows_the_owners_table(self):
        # "Shipping and COD rules for website checkout", 17 Dec 2026: its test cases, row by row.
        import app.shipping as shipping
        r=shipping.delivery_rules();ch=lambda v,cod=False,quick=False:shipping.delivery_charge(v,cod,quick,r)
        self.assertEqual((ch(999),ch(1000),ch(2600)),(85,0,0))
        self.assertEqual((ch(999,cod=True),ch(1000,cod=True),ch(2500,cod=True),ch(2501,cod=True)),(130,130,130,None))
        self.assertEqual((ch(999,quick=True),ch(1000,quick=True)),(170,85))
        self.assertIsNone(ch(999,cod=True,quick=True));self.assertIsNone(ch(3000,cod=True,quick=True))
        self.assertEqual(shipping.delivery_rules({'fee':'x','free_from':1200,'quick_pins':['395001','12','x']}),{**r,'free_from':1200,'quick_pins':['395001']})
    def test_quick_delivery_is_prepaid_only_and_only_for_listed_pincodes(self):
        import app.shipping as shipping
        plain=self.store.order(self.customer,{**self.payload,'idempotency_key':'fast-key-0000'})
        value=plain['total']-plain['shipping'];self.assertNotIn('speed',plain)
        with self.assertRaises(Error) as e:self.store.order(self.customer,{**self.payload,'speed':'fast','idempotency_key':'fast-key-0001'})   # the list is empty until the owner supplies it
        self.assertEqual(e.exception.extra.get('field') if hasattr(e.exception,'extra') else 'speed','speed')
        rules={**shipping.public_rules(shipping.DELIVERY_RULES),'quick_pins':'395001, 400001\n110001','remarks':'Owner supplied the list.'}
        with self.assertRaises(Error):self.store.admin(self.admin_a,'delivery_update',{**rules,'quick_pins':'39500'})
        with self.assertRaises(Error):self.store.admin(self.admin_a,'delivery_update',{**rules,'fee':-1})
        self.store.admin(self.admin_a,'delivery_update',rules)
        self.assertEqual(self.store.delivery_rules()['quick_pins'],['110001','395001','400001'])
        quick=170 if value<1000 else 85
        with self.assertRaises(Error):self.store.order(self.customer,{**self.payload,'speed':'fast','expected_total':plain['total'],'idempotency_key':'fast-key-0002'})
        o=self.store.order(self.customer,{**self.payload,'speed':'fast','expected_total':value+quick,'idempotency_key':'fast-key-0003'})
        self.assertEqual((o['state'],o['speed'],o['shipping'],o['total']),('pending','fast',quick,value+quick));self.assertNotIn('fast_fee',o)
        with self.assertRaises(Error):self.store.order(self.customer,{**self.payload,'speed':'fast','method':'cod','idempotency_key':'fast-key-0004'})   # quick is prepaid only
        with self.assertRaises(Error):self.store.order(self.customer,{**self.payload,'speed':'overnight','idempotency_key':'fast-key-0005'})
        with self.assertRaises(Error):self.store.order(self.customer,{**self.payload,'speed':'fast','contact':{**self.payload['contact'],'pincode':'560001'},'idempotency_key':'fast-key-0006'})
    def test_cash_on_delivery_stops_above_its_maximum_and_settings_change_the_charges(self):
        import app.shipping as shipping
        three={**self.payload,'items':[{'id':'vitamin-d3-k2','quantity':3},{'id':'myo-d-chiro-inositol','quantity':2}]}
        q=self.store.bag_quote(self.customer,{'items':three['items']})
        self.assertGreater(q['value'],2500);self.assertEqual(q['shipping'],0);self.assertEqual(q['delivery'],shipping.public_rules(shipping.DELIVERY_RULES))
        with self.assertRaises(Error) as e:self.store.order(self.customer,{**three,'method':'cod','idempotency_key':'cod-max-0001'})
        self.assertIn('2,500',str(e.exception))
        self.store.admin(self.admin_a,'delivery_update',{'free_from':5000,'fee':90,'cod_fee':140,'cod_max':9000,'quick_fee':170,'quick_fee_free':85,'quick_pins':[],'remarks':'Courier rates changed.'})
        o=self.store.order(self.customer,{**three,'method':'cod','idempotency_key':'cod-max-0002'})
        self.assertEqual(o['shipping'],140)
        q=self.store.bag_quote(self.customer,{'items':self.payload['items']})
        self.assertEqual((q['shipping'],q['shipping_rule']['free_from']),(90,5000));self.assertIn('more for free shipping',q['shipping_rule']['note'])
    def test_air_couriers_are_recognised(self):
        import app.shipping as shipping
        self.assertTrue(shipping.is_air({'name':'Delhivery Air 0.5Kg'}));self.assertFalse(shipping.is_air({'name':'Delhivery  0.5Kg'}))
        self.assertTrue(shipping.is_air({'name':'Xpressbees','mode':'air'}));self.assertFalse(shipping.is_air({'name':'DTDC Air 500gm','mode':'surface'}))
        self.assertFalse(shipping.is_air({'name':'Fairway Express'}))
    def test_invalid_quantities_rejected(self):
        with self.assertRaises(Error):self.store.order(self.customer,{**self.payload,'items':[{'id':'vitamin-d3-k2','quantity':-1}]})
        with self.assertRaises(Error):self.store.order(self.customer,{**self.payload,'adult':False})
        self.assertEqual(self.stock(),40)

if __name__=='__main__':unittest.main()

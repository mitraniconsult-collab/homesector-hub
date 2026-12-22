import base64
import hashlib
import hmac
import json
import os
import tempfile
import unittest
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from unittest.mock import patch
from fastapi.testclient import TestClient
from . import api
from .adapters import verify,normalize,Eleven,Shopify,extract
from .engine import Engine,Settings
from .simulation import Simulator,callback,run,SCENARIOS


class PhoneTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.now=int(datetime.fromisoformat("2026-12-22T11:00:00+02:00").timestamp())
        self.s=Simulator()
        self.e=Engine(self.tmp.name+"/db","simulation","a"*32,self.s,self.s,lambda:self.now)
        self.cfg=Settings(enabled=True,stop=False,markets=["BG"]).model_dump()
        self.e.configure(self.cfg,0,"admin")
        self.body=self.s.add(self.e,1,"confirmed",1,self.now)
        self.now+=420

    def jobs(self):
        return self.e.report("admin")["jobs"]

    def test_scenarios(self):
        for case in SCENARIOS:
            with self.subTest(case=case):
                oid=run(self.e,case)
                j=next(j for j in self.jobs() if j["id"]==oid)
                expected={"cancelled":"skipped","fulfilled":"skipped","timeout":"unknown",
                    "confirmed":"confirmed","paid":"confirmed","opt_out":"opt_out","voicemail":"no_answer",
                    "no_answer":"no_answer"}.get(case,"review")
                self.assertEqual(j["state"],expected)

    def test_e164(self):
        self.assertEqual(normalize("088 000 0001","BG"),"+359880000001")
        self.assertEqual(normalize("00359880000001","BG"),"+359880000001")
        self.assertEqual(normalize("+18005550123","BG"),"")
        self.assertEqual(normalize("abc0880000001","BG"),"")

    def test_not_eligible(self):
        for field,val in [("test",True),("source_name","pos"),("cancelled_at","now"),("closed_at","now"),
                          ("fulfillment_status","fulfilled"),("fulfillments",[{}])]:
            self.assertFalse(self.e.enqueue("e",dict(self.body,id=55,**{field:val})))

    def test_signature(self):
        raw=b'{ "i": 1 }'
        mac=lambda b:hmac.new(b"sec",b,hashlib.sha256).digest()
        sig=base64.b64encode(mac(raw)).decode()
        self.assertTrue(verify(raw,sig,"sec"))
        self.assertFalse(verify(raw+b" ",sig,"sec"))
        s=f"t={self.now},v0="+mac(str(self.now).encode()+b"."+raw).hex()
        self.assertTrue(verify(raw,s,"sec",True,self.now))
        self.assertFalse(verify(raw,s,"sec",True,self.now+301))
        self.assertFalse(verify(raw,s,"",True,self.now))

    def test_event_order_and_concurrency(self):
        self.assertFalse(self.e.enqueue("test-1",dict(self.body,id=2)))
        self.assertFalse(self.e.enqueue("new",self.body))
        with ThreadPoolExecutor(12) as pool:
            cids=list(filter(None,pool.map(lambda _:self.e.tick(),range(24))))
            self.assertEqual(len(cids),1)
            self.assertEqual(sum(pool.map(lambda _:self.e.finish(callback(cids[0],"confirmed")),range(10))),1)
        self.assertEqual(len(self.s.calls),1)
        self.assertEqual(self.jobs()[0]["state"],"confirmed")

    def test_duplicate(self):
        self.s.add(self.e,2,"second",1,self.now-390)
        self.now+=420
        cid=self.e.tick()
        self.assertEqual(len(json.loads(self.s.calls[0]["orders_json"])),2)
        self.e.finish(callback(cid,"duplicate"))
        self.assertEqual([j["reason"] for j in self.jobs()],["duplicate_review"]*2)

    def test_shared_number(self):
        self.e.enqueue("e",dict(self.body,id=2,customer={"id":2}))
        self.now+=420
        self.e.tick()
        self.assertFalse(self.s.calls)
        self.assertTrue(all(j["state"]=="review" for j in self.jobs()))

    def test_late_cancel(self):
        self.s.orders["1"]["skip"]=True
        self.e.tick()
        self.assertEqual(self.jobs()[0]["state"],"skipped")

    def test_pause(self):
        def read(oid):
            self.e.halt("staff")
            return self.s.orders[oid]
        self.s.read=read
        self.e.tick()
        self.assertFalse(self.s.calls)

    def test_delay(self):
        self.now-=1
        self.e.tick()
        self.assertFalse(self.s.calls)

    def test_timeout(self):
        self.s.timeout=True
        self.e.tick()
        self.now+=7201
        self.e.tick()
        self.assertEqual(len(self.s.calls),1)
        self.assertEqual(self.jobs()[0]["state"],"unknown")

    def test_opt_out(self):
        self.e.finish(callback(self.e.tick(),"opt_out"))
        self.s.add(self.e,2,"paid",1,self.now)
        self.assertEqual(len(self.jobs()),1)

    def test_retries_and_edit(self):
        self.e.configure(dict(self.cfg,attempts=2),1,"admin")
        self.e.finish(callback(self.e.tick(),"no_answer"))
        self.now+=300
        self.e.tick()
        self.assertEqual(len(self.s.calls),1)
        self.s.orders["1"]["total"]="123.00"
        self.now+=10800
        self.e.tick()
        self.assertEqual(self.jobs()[0]["state"],"review")
        self.assertEqual(len(self.s.calls),1)

    def test_max_two(self):
        self.e.configure(dict(self.cfg,attempts=2),1,"admin")
        for _ in range(2):
            self.e.finish(callback(self.e.tick(),"no_answer"))
            self.now+=10801
        self.e.tick()
        self.assertEqual(len(self.s.calls),2)

    def test_dead_letter(self):
        self.s.orders={}
        for _ in range(5):
            self.e.tick()
            self.now+=1200
        self.assertEqual(self.jobs()[0]["state"],"dead")

    def test_approval_expires_on_edit(self):
        self.s.orders["1"]["stock"]=False
        self.e.tick()
        self.e.operate("clear","1","2026-12-29","staff")
        self.s.orders["1"]["revision"]="edited"
        self.e.tick()
        self.assertFalse(self.s.calls)

    def test_no_data_in_viewer(self):
        self.e.finish(callback(self.e.tick(),"change_requested"))
        report=json.dumps(self.e.report("viewer"))
        self.assertNotIn("+359",report)
        self.assertNotIn("mock_",report)
        self.assertNotIn("action",report)
        self.assertNotIn("phone",json.dumps(self.s.calls))

    def test_isolation(self):
        with self.assertRaises(ValueError):
            Engine(self.e.path,"pilot","a"*32,None,None)
        with self.assertRaises(ValueError):
            self.e.configure(dict(self.cfg,dry=False),1,"admin")
        with self.assertRaises(ValueError):
            self.e.configure(dict(self.cfg,attempts=3),1,"admin")

    def test_webhooks_http(self):
        self.s.store="test.myshopify.com"
        raw=json.dumps(dict(self.body,id=5)).encode()
        sig=base64.b64encode(hmac.digest(b"secret",raw,"sha256")).decode()
        h={"x-shopify-hmac-sha256":sig,"x-shopify-shop-domain":self.s.store,"x-shopify-topic":"orders/create","x-shopify-event-id":"evt"}
        with patch.multiple(api,mode="pilot",demo=False,service=self.e),patch.dict(os.environ,SHOPIFY_CLIENT_SECRET="secret",PHONE_WEBHOOK_SECRET="secret"):
            c=TestClient(api.app)
            self.assertEqual(c.post("/hooks/shopify",headers=h,content=raw+b" ").status_code,401)
            self.assertEqual(c.post("/hooks/shopify",headers=h,content=raw).status_code,200)
            self.assertEqual(c.get("/api/phone").status_code,401)
            self.now+=430
            # A second order entered the queue, but the mock store lacks it.
            self.s.orders["5"]=dict(self.s.orders["1"],id="5")
            cid=self.e.tick()
            ts=str(int(api.time.time()))
            payload=json.dumps(callback(cid,"confirmed")).encode()
            sign=hmac.digest(b"secret",ts.encode()+b"."+payload,"sha256").hex()
            for _ in range(2):
                response=c.post("/hooks/eleven",headers={"elevenlabs-signature":f"t={ts},v0={sign}"},content=payload)
                self.assertEqual(response.status_code,200,response.text)
            self.assertEqual(c.post("/hooks/eleven",content=payload).status_code,401)

    def test_provider_payload(self):
        with patch.dict(os.environ,PHONE_REGION="eu",ELEVENLABS_API_KEY="test"),patch("phone.adapters.request") as post:
            post.return_value={"success":True,"conversation_id":"conv"}
            for provider in ("sip-trunk","twilio"):
                Eleven().dial(dict(self.cfg,provider=provider),[self.s.orders["1"]],"test")
                url,_,body=post.call_args.args
                self.assertTrue(url.endswith(provider+"/outbound-call"))
                self.assertFalse(body.get("call_recording_enabled"))
                self.assertNotIn("customer",str(body))

    def test_public_demo(self):
        with patch.multiple(api,demo=True,base=api.Path(self.tmp.name),sessions={}):
            c=TestClient(api.app)
            r=c.get("/api/phone").json()
            self.assertEqual(len(r["jobs"]),7)
            self.assertFalse(r["voiceReady"])
            self.assertEqual(c.post("/hooks/shopify").status_code,404)
            self.assertEqual(c.post("/api/phone",json={"cmd":"simulate"}).status_code,403)
            h={"origin":"http://testserver"}
            r=c.post("/api/phone",headers=h,json={"cmd":"simulate","value":"duplicate","confirm":True})
            self.assertEqual(len(r.json()["jobs"]),9)

    def test_permissions(self):
        for role,cmd in (("operator","settings"),("viewer","close"),("operator","voice")):
            with self.assertRaises(api.HTTPException):
                api.api(self.e,role,"actor",dict(cmd=cmd,confirm=True,id="1"))

    def test_scoped_analysis(self):
        event=callback("mock","confirmed")
        a=event["data"]["analysis"]
        a["data_collection_results"]={"hs_bg_"+k:v for k,v in a["data_collection_results"].items()}
        self.assertEqual(extract(event)[0],"confirmed")
        a["data_collection_results"]["hs_bg_identity_verified"]["value"]=False
        self.assertEqual(extract(event)[0],"human_review")

    def test_pilot_gates(self):
        phone=self.s.orders["1"]["phone"]
        config=dict(self.cfg,agent="agent",number="line",voice="voice",provider="twilio",
                    dry=False,allow=[phone],minutes=3,dollars=1)
        env=dict(PHONE_AGENT="agent",PHONE_NUMBER="line",PHONE_VOICE="voice",PHONE_PROVIDER="twilio",
                 PHONE_MAX_CALL_MICROS="1000000",PHONE_RELEASE="approved-bg-pilot",PHONE_APPROVED_NUMBERS=phone)
        for i,changes in enumerate([{"minutes":0},{"dollars":0},{"allow":[]},{"voice":"another"},{"dry":True},{}]):
            with self.subTest(changes=changes),patch.dict(os.environ,**env):
                e=Engine(self.tmp.name+f"/g{i}","pilot","a"*32,self.s,self.s,lambda:self.now)
                e.configure({**config,**changes},0,"admin")
                e.enqueue("test",self.body)
                self.now+=420
                self.assertEqual(bool(e.tick()),not changes)
        self.assertEqual(len(self.s.calls),1)

    def test_staff_suppression(self):
        self.e.operate("suppress","1","","operator")
        self.e.tick()
        self.assertEqual(self.jobs()[0]["state"],"skipped")
        self.assertFalse(self.s.calls)
        self.assertFalse(self.e.enqueue("b",dict(self.body,id=2)))

    def test_recover_by_provider_id(self):
        cid=self.e.tick()
        aid=self.jobs()[0]["history"][0]["id"]
        self.now+=601
        self.e.tick()
        self.assertEqual(self.jobs()[0]["state"],"unknown")
        self.s.get=lambda lookup:dict(callback(lookup,"confirmed")["data"],status="done")
        with self.assertRaises(ValueError):
            self.e.reconcile(aid,"wrong","admin")
        self.e.reconcile(aid,cid,"admin")
        self.assertEqual(self.jobs()[0]["state"],"confirmed")
        self.assertEqual(len(self.s.calls),1)

    def test_read_only_shopify(self):
        o={"id":"gid://shopify/Order/1","name":"#1","test":False,"sourceName":"web",
           "createdAt":"2026-12-22T09:00:00Z","updatedAt":"2026-12-22T09:01:00Z","cancelledAt":None,
           "closedAt":None,"displayFulfillmentStatus":"UNFULFILLED","displayFinancialStatus":"PENDING",
           "paymentGatewayNames":["Cash on Delivery (COD)"],"tracking":None,"phone":None,
           "shippingAddress":{"phone":"0880000001","countryCodeV2":"BG"},"customer":{"id":"gid://shopify/Customer/1"},
           "shippingLine":{"title":"Еконт"},"tags":[],"currentTotalPriceSet":{"presentmentMoney":{"amount":"79.00","currencyCode":"EUR"}},
           "lineItems":{"nodes":[{"sku":"V","title":"Ваза","currentQuantity":1}],"pageInfo":{"hasNextPage":False}},
           "eta":{"value":"2026-12-26"},"stock":{"value":"true"}}
        with patch.dict(os.environ,SHOPIFY_STORE="demo.myshopify.com",SHOPIFY_CLIENT_ID="demo",SHOPIFY_CLIENT_SECRET="fake"),patch("phone.adapters.request") as post:
            post.side_effect=[{"access_token":"fake"},{"data":{"order":o}}]
            self.e.shop=Shopify()
            self.assertTrue(self.e.tick())
            self.assertNotIn("mutation",post.call_args.args[2]["query"])
            self.assertEqual(self.jobs()[0]["payment"],"cod")

    def test_same_customer_different_phone(self):
        self.e.enqueue("e",dict(self.body,id=2,shipping_address={"phone":"+359880000011","country_code":"BG"}))
        self.now+=420
        self.e.tick()
        self.assertFalse(self.s.calls)
        self.assertTrue(all(j["state"]=="review" for j in self.jobs()))

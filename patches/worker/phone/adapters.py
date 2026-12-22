import base64
import hmac
import json
import os
import re
import time
from datetime import datetime
from urllib.request import Request, build_opener, HTTPRedirectHandler
from urllib.parse import urlencode

QUERY = """query PhoneOrder($id: ID!) {order(id:$id){id name test sourceName createdAt updatedAt cancelledAt closedAt displayFulfillmentStatus displayFinancialStatus paymentGatewayNames tracking:metafield(namespace:"sendway",key:"tracking_url"){value} phone shippingAddress{phone countryCodeV2} customer{id} shippingLine{title} tags currentTotalPriceSet{presentmentMoney{amount currencyCode}} lineItems(first:21){nodes{sku title currentQuantity} pageInfo{hasNextPage}} eta:metafield(namespace:"custom",key:"confirmed_delivery_date"){value} stock:metafield(namespace:"custom",key:"stock_reserved"){value}}}"""
MARKETS = {"BG": ("bg","EUR","Europe/Sofia","359"), "GR": ("el","EUR","Europe/Athens","30"),
           "RO": ("ro","RON","Europe/Bucharest","40"), "HU": ("hu","HUF","Europe/Budapest","36")}
RESULTS = "confirmed change_requested duplicate_review cancellation_requested callback_requested unavailable_stock no_answer wrong_number opt_out failed human_review".split()


def digest(secret, data):
    return hmac.digest(secret.encode(), data, "sha256")


def verify(raw, signature, secret, eleven=False, now=None):
    if not secret or not signature or not signature.isascii():
        return False
    if not eleven:
        return hmac.compare_digest(base64.b64encode(digest(secret, raw)).decode(), signature)
    pairs = [part.strip().partition("=") for part in signature.split(",")]
    ts = [v for k, _, v in pairs if k == "t"]
    if len(ts) != 1 or not re.fullmatch(r"[0-9]{10}", ts[0]) or abs((now or time.time())-int(ts[0])) > 300:
        return False
    expected = digest(secret, ts[0].encode()+b"."+raw).hex()
    return any(hmac.compare_digest(v, expected) for k, _, v in pairs if k == "v0")


def normalize(value, market):
    if market not in MARKETS:
        return ""
    n = re.sub(r"[\s().-]", "", value or "")
    prefix = "+" + MARKETS[market][3]
    if n.startswith("00"):
        n = "+" + n[2:]
    elif not n.startswith("+"):
        n = prefix + n.removeprefix("06" if market=="HU" else "0")
    patterns = {"BG":r"\+359(?:[89][0-9]{8}|[2-7][0-9]{7})","RO":r"\+40[2-9][0-9]{8}",
                "GR":r"\+30[26][0-9]{9}","HU":r"\+36[1-9][0-9]{7,8}"}
    return n if re.fullmatch(patterns[market], n) else ""


def clean(text, limit=140):
    text = re.sub(r"[\w.+-]+@[\w.-]+|(?:\+?\d[\s().-]*){7,}", "•••", str(text or ""))
    return " ".join(text.split())[:limit]


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def request(url, headers, payload=None):
    body = None if payload is None else json.dumps(payload).encode()
    req = Request(url, body, {"Content-Type":"application/json", **headers})
    with build_opener(NoRedirect).open(req, timeout=8) as response:
        return json.load(response)


class Shopify:
    def __init__(self):
        self.store = os.environ["SHOPIFY_STORE"]
        if not re.fullmatch(r"[a-z0-9-]+\.myshopify\.com", self.store):
            raise ValueError("store")
        self.base = "https://" + self.store + "/admin/"
        self.expiry = 0

    def read(self, oid):
        if time.time() >= self.expiry:
            auth = request(self.base+"oauth/access_token", {}, {
                "grant_type":"client_credentials","client_id":os.environ["SHOPIFY_CLIENT_ID"],
                "client_secret":os.environ["SHOPIFY_CLIENT_SECRET"]})
            self.token = auth["access_token"]
            self.expiry = time.time() + int(auth.get("expires_in", 3600))-90
        gid = "gid://shopify/Order/"+oid
        response = request(self.base+"api/2026-04/graphql.json", {"X-Shopify-Access-Token":self.token},
                           {"query":QUERY, "variables":{"id":gid}})
        if response.get("errors"):
            raise ValueError("graphql")
        o = response["data"]["order"]
        if not o or o["id"] != gid:
            return {"skip":True}
        address = o["shippingAddress"] or {}
        country = address.get("countryCodeV2")
        items = o["lineItems"]
        money = o["currentTotalPriceSet"]["presentmentMoney"]
        status = o["displayFinancialStatus"]
        paid = status == "PAID"
        cod = status == "PENDING" and o["paymentGatewayNames"] == ["Cash on Delivery (COD)"]
        tags = {t.lower() for t in o["tags"]}
        return dict(id=oid, name=o["name"], market=country, phone=normalize(address.get("phone") or o["phone"], country),
                    customer=(o["customer"] or {}).get("id"), revision=o["updatedAt"],
                    skip=bool(o["test"] or o["sourceName"]!="web" or o["cancelledAt"] or o["closedAt"]
                              or o["displayFulfillmentStatus"]!="UNFULFILLED" or o["tracking"]),
                    optout=bool(tags & {"no-call","phone-opt-out","opt-out"}),
                    created=int(datetime.fromisoformat(o["createdAt"]).timestamp()),
                    payment="paid" if paid else "cod" if cod else "", total=money["amount"], currency=money["currencyCode"],
                    shipping=clean((o["shippingLine"] or {}).get("title"),60),
                    items=[[i["sku"],clean(i["title"],70),i["currentQuantity"]]
                           for i in items["nodes"] if i["currentQuantity"]>0],
                    incomplete=items["pageInfo"]["hasNextPage"],
                    stock=(o["stock"] or {}).get("value")=="true",
                    eta=(o["eta"] or {}).get("value"))


def variables(orders):
    return {"orders_json":json.dumps([{
        "order":o["name"],"items":[[title,qty] for _,title,qty in o["items"]],
        "total":o["total"],"currency":o["currency"],"payment":o["payment"],"delivery":o["shipping"]
    } for o in orders],ensure_ascii=False)}


class Eleven:
    def __init__(self):
        self.base = {"eu":"https://api.eu.residency.elevenlabs.io","us":"https://api.elevenlabs.io"}[os.environ["PHONE_REGION"]] + "/v1/convai/"
        self.headers = {"xi-api-key":os.environ["ELEVENLABS_API_KEY"]}

    def dial(self, cfg, orders, attempt):
        route = cfg["provider"]
        body = {"agent_id":cfg["agent"],"agent_phone_number_id":cfg["number"],
                "to_number":orders[0]["phone"],"conversation_initiation_client_data":{
                    "dynamic_variables":variables(orders),"user_id":attempt,
                    "conversation_config_override":{"tts":{"voice_id":cfg["voice"]}}}}
        if route == "twilio":
            body["call_recording_enabled"] = False
        else:
            body["async"] = True
        result = request(self.base+route+"/outbound-call",self.headers,body)
        if result.get("success") is not True or not result.get("conversation_id"):
            raise ValueError("unconfirmed")
        return result["conversation_id"],result.get("callSid") or result.get("sip_call_id")

    def get(self, conversation):
        if not re.fullmatch(r"[\w-]{1,128}",conversation):
            raise ValueError("conversation")
        return request(self.base+"conversations/"+conversation,self.headers)

    def microphone(self):
        return request(self.base+"conversation/get-signed-url?"+urlencode({"agent_id":os.environ["PHONE_TEST_AGENT"]}),self.headers)["signed_url"]


def extract(event):
    d = event["data"]
    if event["type"]=="call_initiation_failure":
        why = d.get("failure_reason")
        return ("no_answer" if why in ("busy","no-answer") else "failed",1.0,clean(why),"",0)
    if event["type"]!="post_call_transcription":
        raise ValueError("type")
    fields = (d.get("analysis") or {}).get("data_collection_results") or {}
    def get(key):
        return (fields.get("hs_bg_"+key) or fields.get(key) or {}).get("value")
    outcome = get("outcome")
    confidence = get("confidence")
    if type(confidence) not in (int,float) or not 0<=confidence<=1:
        confidence = 0
    if outcome not in RESULTS or (outcome=="confirmed" and
        (d.get("status") not in (None,"done") or confidence<0.92 or get("identity_verified") is not True or get("explicit_confirmation") is not True)):
        outcome = "human_review"
    duration = int((d.get("metadata") or {}).get("call_duration_secs") or 0)
    if duration<=0 and outcome=="confirmed":
        outcome="human_review"
    return outcome,confidence,clean(get("reason")),clean(get("action"),240),max(0,duration)

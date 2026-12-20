"""On-demand Shopify reads for eMAG BG offers and reviewed listing candidates."""
import time
import requests
from pydantic import BaseModel, Field
from fastapi import Header, HTTPException
from emag_preview import LOCATION, valid

QUERY = """query LiveBG($search:String!,$loc:ID!){
 shop {currencyCode taxesIncluded}
 productVariants(first:100,query:$search){
 pageInfo{hasNextPage}
 nodes{id sku barcode price taxable
 inventoryItem{tracked unitCost{currencyCode amount} inventoryLevel(locationId:$loc){quantities(names:["available"]){quantity}}}
 product{status onlineStoreUrl title}}}}"""


DETAILS = QUERY.replace("product{status onlineStoreUrl title}", """
 title image{url} product{status onlineStoreUrl title vendor descriptionHtml images(first:6){nodes{url}}}""")


class Batch(BaseModel):
    details: bool = False
    eans: list[str] = Field(min_length=1, max_length=2500)


def extract(data, batch):
    if data['shop'] != {'currencyCode': 'EUR', 'taxesIncluded': True}:
        raise ValueError('currency')
    page = data['productVariants']
    if page['pageInfo']['hasNextPage']:
        raise ValueError('incomplete')
    for v in page['nodes']:
        if v['barcode'] not in batch:
            continue
        p = v['product']
        item = v['inventoryItem']
        level = item['inventoryLevel']
        q = level['quantities'] if item['tracked'] and level else []
        qty = q[0]['quantity'] if len(q) == 1 else None
        status = p['status']
        if status not in ('ACTIVE', 'ARCHIVED', 'DRAFT', 'UNLISTED'):
            raise ValueError('status')
        cost = item.get('unitCost') or {}
        extra = {}
        if 'descriptionHtml' in p:
            extra = dict(vendor=p['vendor'], description=p['descriptionHtml'],
                         web=p['onlineStoreUrl'], option=v['title'],
                         images=list(dict.fromkeys([x['url'] for x in
                            [v['image'], *p['images']['nodes']] if x])))
        yield dict(**extra, cost=cost.get('amount') if cost.get('currencyCode') == 'EUR' else None,
                   ean=v['barcode'], variant=v['id'].split('/')[-1], sku=v['sku'],
                   title=p['title'], gross=v['price'], taxable=v['taxable'],
                   status=status, online=bool(p['onlineStoreUrl']), qty=qty)


def read(cfg, codes, details=False):
    base = 'https://' + cfg['SHOPIFY_STORE'].rstrip('/')
    with requests.Session() as s:
        r = s.post(base + '/admin/oauth/access_token', timeout=10, json={
            'grant_type':'client_credentials','client_id':cfg['SHOPIFY_CLIENT_ID'],
            'client_secret':cfg['SHOPIFY_CLIENT_SECRET']})
        r.raise_for_status()
        token = r.json()['access_token']
        for i in range(0, len(codes), 64):
            batch = codes[i:i+64]
            search = ' OR '.join('barcode:' + e for e in batch)
            for attempt in range(5):
                res = s.post(base + '/admin/api/2026-04/graphql.json', timeout=15,
                    headers={'X-Shopify-Access-Token':token},
                    json={'query':DETAILS if details else QUERY,'variables':{'search':search,'loc':LOCATION}})
                if res.status_code != 429:
                    res.raise_for_status()
                    payload = res.json()
                    errors = payload.get('errors') or []
                    if not errors:
                        yield from extract(payload['data'], batch)
                        break
                    if any(e.get('extensions',{}).get('code') != 'THROTTLED' for e in errors):
                        raise ValueError('graphql')
                time.sleep(2**attempt)
            else:
                raise TimeoutError('busy')


def install_live(app, auth, config):
    @app.post('/emag/live-bg')
    def live(req: Batch, authorization: str | None = Header(default=None)):
        auth(authorization)
        codes = sorted(set(req.eans))
        if (req.details and len(codes) > 40) or any(not valid(e) for e in codes):
            raise HTTPException(422, 'Invalid EAN')
        try:
            since = int(time.time())
            rows = list(read(config(), codes, req.details))
            return {'since':since, 'count':len(codes), 'rows':rows}
        except Exception as exc:
            raise HTTPException(503, 'Shopify read failed: ' + type(exc).__name__)

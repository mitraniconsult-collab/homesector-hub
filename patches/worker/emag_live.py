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
 nodes{id sku barcode inventoryPolicy price taxable
 inventoryItem{tracked unitCost{currencyCode amount} inventoryLevel(locationId:$loc){quantities(names:["available"]){quantity}}}
 product{status onlineStoreUrl title}}}}"""


DETAILS = QUERY.replace("product{status onlineStoreUrl title}", """
 title image{url} product{status onlineStoreUrl title vendor descriptionHtml images(first:6){nodes{url}}}""")


VARIANTS = QUERY.replace("product{status onlineStoreUrl title}", """
 title selectedOptions{name value} media(first:2){nodes{... on MediaImage{image{url}}}}
 product{status onlineStoreUrl title vendor descriptionHtml category{fullName} media(first:6){nodes{... on MediaImage{alt image{url}}}}}""")


# Keep the requested query cost bounded even for products with long galleries.
VARIANTS = VARIANTS.replace("first:100,query:", "first:50,query:")


class Batch(BaseModel):
    details: bool = False
    variantDetails: bool = False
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
        if 'descriptionHtml' in p and 'media' not in v:
            extra = dict(vendor=p['vendor'], description=p['descriptionHtml'],
                         web=p['onlineStoreUrl'], option=v['title'],
                         images=list(dict.fromkeys([x['url'] for x in
                            [v['image'], *p['images']['nodes']] if x])))
        elif 'descriptionHtml' in p:
            own = [n['image']['url'] for n in v['media']['nodes'] if n.get('image')]
            shared = [n['image']['url'] for n in p['media']['nodes'] if n.get('image')]
            # Accept a gallery fallback only with a unique, explicit SKU and exact colour.
            if not own and v['sku'] and v.get('selectedOptions') == [{'name':'Цвят','value':v['title']}]:
                import re
                def token(value, text):
                    return re.search(r'(?<![\w-])' + re.escape(value) + r'(?![\w-])', text, re.I)
                matches = [n for n in p['media']['nodes'] if n.get('image')
                    and re.search(r'\bSKU\s*[:#]?\s*' + re.escape(v['sku']) + r'(?![\w-])', n.get('alt') or '', re.I)
                    and token(v['title'], n['alt']) and len(re.findall(r'\bSKU\b', n['alt'], re.I)) == 1]
                if len(matches) == 1:
                    own = [matches[0]['image']['url']]
            extra = dict(vendor=p['vendor'], description=p['descriptionHtml'],
                         web=p['onlineStoreUrl'], option=v['title'], options=v.get('selectedOptions', []),
                         category=(p.get('category') or {}).get('fullName') or '',
                         variantImage=own[0] if own else None,
                         images=list(dict.fromkeys(own + (shared if v['title'] == 'Default Title' else []))))
        yield dict(**extra, cost=cost.get('amount') if cost.get('currencyCode') == 'EUR' else None,
                   ean=v['barcode'], variant=v['id'].split('/')[-1], sku=v['sku'],
                   title=p['title'], gross=v['price'], taxable=v['taxable'],
                   status=status, online=bool(p['onlineStoreUrl']), qty=qty, inventoryPolicy=v.get("inventoryPolicy"))


def read(cfg, codes, details=False, variants=False):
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
                    json={'query':VARIANTS if variants else DETAILS if details else QUERY,'variables':{'search':search,'loc':LOCATION}})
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


def draft_stock(v):
    item = v['inventoryItem']
    q = (item['inventoryLevel'] or {}).get('quantities', [])
    if not item['tracked'] or len(q) != 1 or type(q[0].get('quantity')) is not int:
        return None
    qty = q[0]['quantity']
    if qty > 0:
        return qty
    # Backorders are draft candidates only. Never invent stock or export a negative count.
    return 0 if v.get('inventoryPolicy') == 'CONTINUE' else None


def install_live(app, auth, config):
    @app.post('/emag/live-bg')
    def live(req: Batch, authorization: str | None = Header(default=None)):
        auth(authorization)
        codes = sorted(set(req.eans))
        if ((req.details or req.variantDetails) and len(codes) > 40) or any(not valid(e) for e in codes):
            raise HTTPException(422, 'Invalid EAN')
        try:
            since = int(time.time())
            rows = list(read(config(), codes, req.details, req.variantDetails))
            return {'since':since, 'count':len(codes), 'rows':rows}
        except Exception as exc:
            raise HTTPException(503, 'Shopify read failed: ' + type(exc).__name__)

    import os
    import threading
    from collections import Counter
    from emag_preview import scan, DISCOVERY
    lock = threading.Lock()
    state = {}

    # The eMAG account is IP restricted. Only this worker contacts category/read.
    schema_lock = threading.Lock()
    schema_cache = {}
    in_flight = set()

    def refresh_categories(ids, user, password):
        try:
            with requests.Session() as session:
                for key in ids:
                    try:
                        response = session.post('https://marketplace-api.emag.bg/api-3/category/read',
                            json={'id': int(key)}, auth=(user, password), timeout=12, allow_redirects=False)
                        if key == ids[0]:
                            print('emag_bg_check category', response.status_code, api_signal(response), flush=True)
                        if response.status_code in (401, 403, 429):
                            break
                        if response.status_code != 200:
                            continue
                        spec = required_spec(response.json(), key)
                        with schema_lock:
                            schema_cache[key] = (time.time(), spec)
                    except (ValueError, KeyError, TypeError, AttributeError):
                        continue
                    except requests.RequestException:
                        break
                    finally:
                        time.sleep(0.65)
        finally:
            with schema_lock:
                in_flight.difference_update(ids)

    @app.post('/emag/categories-bg')
    def categories(authorization: str | None = Header(default=None)):
        auth(authorization)
        user, password = os.getenv('EMAG_BG_USERNAME'), os.getenv('EMAG_BG_PASSWORD')
        if not user or not password:
            return {}
        with schema_lock:
            now = time.time()
            stale = [k for k in BG_CATEGORIES if now - schema_cache.get(k, (0,))[0] >= 21600]
            if stale and not in_flight and now - schema_cache.get('attempt', (0,))[0] > 600:
                schema_cache['attempt'] = (now, None)
                in_flight.update(stale)
                threading.Thread(target=refresh_categories, args=(stale,user,password),daemon=True).start()
            return {k: schema_cache[k][1] for k in BG_CATEGORIES if k not in stale}

    def discover():
        try:
            seen, candidates, issues = Counter(), {}, Counter()
            def progress(n):
                with lock:
                    state['scanned'] = n
            for v in scan(config(), progress, DISCOVERY):
                e = v.get('barcode') or ''
                if valid(e):
                    seen[e] += 1
                p, item = v['product'], v['inventoryItem']
                if p['status'] != 'ACTIVE' or not p['onlineStoreUrl']:
                    continue
                qty = draft_stock(v)
                if qty is None:
                    continue
                if not valid(e):
                    issues['invalid'] += 1
                    continue
                candidates[e] = dict(ean=e, title=p['title'], variant=v['id'].split('/')[-1],
                    sku=v['sku'] or '', brand=p['vendor'], qty=qty,
                    category=(p.get('category') or {}).get('fullName') or p.get('productType') or '')
            for e in list(candidates):
                if seen[e] != 1:
                    issues['ambiguous'] += 1
                    del candidates[e]
            status = 'unconfigured'
            user, password = os.getenv('EMAG_BG_USERNAME'), os.getenv('EMAG_BG_PASSWORD')
            if user and password:
                try:
                    def checked(n):
                        with lock:
                            state.update(checked=n, toCheck=len(candidates))
                    checked(0)
                    lookup(candidates, user, password, checked)
                    status = 'verified'
                except Exception as exc:
                    code = str(exc) if type(exc) is ValueError and str(exc) in ('format','unexpected','catalog','response','bucket','product','identity','incomplete') else type(exc).__name__
                    print('emag_bg_check failed', code, flush=True)
                    status = 'failed'
                    for row in candidates.values():
                        row.pop('match', None)
            with lock:
                state.update(phase='done', finished=int(time.time()), lookup=status,
                             issues=dict(issues), rows=list(candidates.values()))
        except Exception:
            with lock:
                state.update(phase='failed', finished=int(time.time()))

    @app.post('/emag/catalog-bg')
    def catalog(authorization: str | None = Header(default=None)):
        auth(authorization)
        with lock:
            age = time.time() - state.get('finished', 0)
            if state.get('phase') != 'running' and age > (21600 if state.get('phase') == 'done' and state.get('lookup') != 'failed' else 300):
                state.clear()
                state.update(phase='running', scanned=0)
                threading.Thread(target=discover, daemon=True).start()
            return dict(state)


def api_signal(response):
    # Log fixed labels only. Never log URLs, bodies, identifiers, or headers.
    try:
        data = response.json()
    except ValueError:
        return 'non_json'
    if not isinstance(data, dict):
        return 'shape'
    msg = str(data.get('messages', '')).lower()
    if 'ip address' in msg or 'whitelist' in msg or 'ip is' in msg:
        return 'ip_filter'
    if 'credential' in msg or 'password' in msg or 'authentication' in msg:
        return 'authentication'
    if 'permission' in msg or 'access denied' in msg:
        return 'permission'
    if data.get('isError'):
        return 'api_error'
    if data.get('messages'):
        return 'messages'
    return 'list' if isinstance(data.get('results'), list) else 'shape'


def ean_results(data, batch):
    if not isinstance(data, dict) or data.get('isError') is not False or data.get('messages'):
        raise ValueError('response')
    raw = data.get('results')
    if isinstance(raw, list):
        return raw
    if isinstance(raw, dict) and raw:
        items = []
        if any(isinstance(v, dict) and 'products' in v for v in raw.values()):
            if set(raw) != set(batch):
                raise ValueError('incomplete')
            for code, bucket in raw.items():
                if not isinstance(bucket, dict) or not isinstance(bucket.get('products'), list) or bucket.get('errors') or bucket.get('isError'):
                    raise ValueError('bucket')
                for product in bucket['products']:
                    if not isinstance(product, dict) or not product.get('part_number_key'):
                        raise ValueError('product')
                    eans = product.get('eans', [code])
                    if not isinstance(eans, list) or code not in map(str,eans):
                        raise ValueError('identity')
                    items.append({**product, 'eans':[code]})
            return items
        for key, value in raw.items():
            group = value if isinstance(value, list) else [value]
            if not group or not all(isinstance(v, dict) and isinstance(v.get('eans'), list) and
                    ((key in batch and key in map(str, v['eans'])) or
                     (key == v.get('part_number_key') and key not in batch)) for v in group):
                raise ValueError('format')
            items.extend(group)
        return items
    raise ValueError('response')


def lookup(rows, user, password, progress=None):
    codes = sorted(rows)
    with requests.Session() as session:
        for i in range(0, len(codes), 25):
            batch = codes[i:i+25]
            for attempt in range(4):
                try:
                    resp = session.get('https://marketplace-api.emag.bg/api-3/documentation/find_by_eans',
                        params=[('eans[]', e) for e in batch], auth=(user, password),
                        timeout=(8, 50), allow_redirects=False)
                    if resp.status_code not in (429, 500, 502, 503, 504) or attempt == 3:
                        break
                    delay = resp.headers.get('Retry-After', '')
                    if delay and (not delay.isdigit() or int(delay) > 90):
                        raise ValueError('catalog')
                    time.sleep(max(int(delay or 0), 2**(attempt+1)))
                except (requests.Timeout, requests.ConnectionError):
                    if attempt == 3:
                        raise
                    time.sleep(2**(attempt+1))
            if not i or resp.status_code != 200:
                print('emag_bg_check lookup', resp.status_code, api_signal(resp), flush=True)
            if resp.status_code != 200:
                raise ValueError('catalog')
            result = resp.json()
            try:
                records = ean_results(result, batch)
            except ValueError:
                raw = result.get('results') if isinstance(result, dict) else None
                def shape(obj, depth=0):
                    if depth < 3 and isinstance(obj, dict):
                        safe = ('isError','results','messages','data','items','products','eans','ean','part_number_key','product_name','vendor_has_offer','allow_to_add_offer','id','total','count')
                        return [(k if k in safe else 'key',shape(v,depth+1)) for k,v in list(obj.items())[:12]]
                    if depth < 3 and isinstance(obj, list):
                        return [shape(obj[0],depth+1)] if obj else []
                    return type(obj).__name__
                print('emag_bg_check structure',shape(result),flush=True)
                raise
            hits = {e:[] for e in batch}
            for hit in records:
                if not isinstance(hit.get('eans'), list):
                    raise ValueError('format')
                matched = set(map(str, hit['eans'])).intersection(batch)
                if not matched:
                    raise ValueError('unexpected')
                for e in matched:
                    hits[e].append(hit)
            for e, matches in hits.items():
                if len(matches) == 1:
                    # Expose only product information for operator review. Missing
                    # permission flags must never authorize an offer.
                    h = matches[0]
                    pnk = h.get('part_number_key')
                    name = h.get('product_name')
                    if isinstance(pnk, str) and 1 <= len(pnk) <= 32 and pnk.isalnum():
                        rows[e]['pnk'] = pnk
                    if isinstance(name, str):
                        rows[e]['marketTitle'] = name[:255]
                    flag = h.get('allow_to_add_offer')
                    rows[e]['permission'] = ('yes' if flag in (True, 1, '1') else
                                             'no' if flag in (False, 0, '0') else 'unknown')
                elif len(matches) > 1:
                    rows[e]['permission'] = 'ambiguous'
                if not matches:
                    rows[e]['match'] = 'new'
                elif any(h.get('vendor_has_offer') in (True, 1, '1') for h in matches):
                    rows[e]['match'] = 'owned'
                elif len(matches) == 1 and matches[0].get('vendor_has_offer') in (False,0,'0') and matches[0].get('allow_to_add_offer') in (True,1,'1') and matches[0].get('part_number_key'):
                    rows[e].update(match='attach', pnk=matches[0]['part_number_key'], product=matches[0].get('product_name'))
                else:
                    rows[e]['match'] = 'hold'
            if progress:
                progress(i + len(batch))
            time.sleep(.4)


BG_CATEGORIES = "58 146 147 343 366 493 857 1177 1196 1198 1521 1522 1523 1524 1525 1531 1532 1533 1538 1540 1542 1543 1544 1545 1546 1548 1549 1550 1565 1566 1567 1569 1572 1584 1585 1586 1589 1591 1593 1597 1599 1611 1617 1618 1619 1620 1622 1629 1630 1632 1633 1647 1652 1657 1658 1660 1661 1676 1684 1686 1691 1692 1693 2086 2503 2555 2556 2557 2585 2837 2859 2865 2928 2930 2991 2997 3023 3025 3068 3080 3196 3241 3256 3287 3417 3426 3445 3471 3478 3479 3480 3481 3482 3483 3488 3493 3495 3497 3499 3510 3513 3514 3517 3518 3523 3588 3595 3596 3598 3601 3613 3615 3623 3627 3633 3635 3637 3638 3644 3647 3679 3681 3688 3743 3760 3761 3766 3919 4309 4310 4311 4313 4324 4325".split()

def required_spec(payload, key):
    if payload.get('isError') is not False or payload.get('messages'):
        raise ValueError('category')
    rows = [r for r in payload['results'] if str(r['id']) == key]
    if len(rows) != 1:
        raise ValueError('identity')
    row = rows[0]
    fields = []
    seen = set()
    for c in row['characteristics']:
        if str(c['is_mandatory']) not in ('1', '0', 'True', 'False'):
            raise ValueError('flag')
        if str(c['is_mandatory']) in ('0','False'):
            continue
        i = int(c['id'])
        if i <= 0 or i in seen or not c['name'].strip():
            raise ValueError('field')
        seen.add(i)
        values = []
        for v in (c.get('values') or [])[:1000]:
            if isinstance(v, dict):
                v = v.get('value') or v.get('name')
            if isinstance(v,str) and 0 < len(v.strip()) <= 255:
                values.append(v.strip())
        fields.append(dict(id=i, name=c['name'].strip(), values=list(dict.fromkeys(values))))
    return dict(allowed=str(row['is_allowed']) in ('1','True'), fields=fields)


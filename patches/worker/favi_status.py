"""Read only, shared status cache for FAVI preview requests."""
import threading
import time
import requests

_lock = threading.Lock()
_cache = {}
TTL = 900


def read_batches(config, ids):
    base = 'https://' + config['SHOPIFY_STORE'].rstrip('/')
    with requests.Session() as session:
        response = session.post(base + '/admin/oauth/access_token', timeout=10, json={
            'grant_type': 'client_credentials', 'client_id': config['SHOPIFY_CLIENT_ID'],
            'client_secret': config['SHOPIFY_CLIENT_SECRET']})
        response.raise_for_status()
        token = response.json()['access_token']
        query = """query FaviStatus($ids:[ID!]!) {nodes(ids:$ids) {
            ... on ProductVariant {id product {status onlineStoreUrl}}
        }}"""
        for start in range(0, len(ids), 200):
            batch = ids[start:start + 200]
            gids = ['gid://shopify/ProductVariant/' + x for x in batch]
            for attempt in range(4):
                res = session.post(base + '/admin/api/2026-04/graphql.json',
                    json={'query': query, 'variables': {'ids': gids}},
                    headers={'X-Shopify-Access-Token': token}, timeout=15)
                if res.status_code == 429:
                    time.sleep(2 ** attempt)
                    continue
                res.raise_for_status()
                result = res.json()
                errors = result.get('errors') or []
                if not errors:
                    break
                if any(e.get('extensions', {}).get('code') != 'THROTTLED' for e in errors):
                    raise ValueError('Shopify status query failed')
                time.sleep(2 ** attempt)
            else:
                raise TimeoutError('Shopify busy')
            nodes = result['data']['nodes']
            if len(nodes) != len(batch):
                raise ValueError('Incomplete result')
            for vid, gid, node in zip(batch, gids, nodes):
                if node is None:
                    yield vid, 'missing'
                else:
                    if node['id'] != gid:
                        raise ValueError('Unexpected variant')
                    p = node['product']
                    state = p['status']
                    if state == 'ACTIVE' and not p['onlineStoreUrl']:
                        state = 'OFFLINE'
                    yield vid, state.lower()


def get_status(config, ids):
    ids = list(dict.fromkeys(ids))
    with _lock:
        now = time.time()
        expired = [k for k, v in _cache.items() if now - v[0] >= TTL]
        for k in expired:
            del _cache[k]
        todo = [k for k in ids if k not in _cache]
        if todo:
            fresh = dict(read_batches(config, todo))
            if set(fresh) != set(todo):
                raise ValueError('Incomplete status list')
            _cache.update({key: (now, value) for key, value in fresh.items()})
        return {'checked': int(min(_cache[k][0] for k in ids)),
                'states': [_cache[k][1] for k in ids]}

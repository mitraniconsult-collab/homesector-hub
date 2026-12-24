"""Authenticated, read-only category summaries. Never return individual orders."""
import re
import threading
import time
from datetime import date, timedelta
from decimal import Decimal
from fastapi import Header, HTTPException
from pydantic import BaseModel, Field

COUNTRIES = {'Bulgaria':'bg','Greece':'gr','Romania':'ro','Hungary':'hu'}
CATALOG = """query Catalog($after:String){
 shop{currencyCode}
 collections(first:70,after:$after){pageInfo{hasNextPage endCursor}
 nodes{title handle products(first:5,sortKey:BEST_SELLING){nodes{status totalInventory}}}}}"""
PRODUCTS = """query Sold($ids:[ID!]!){nodes(ids:$ids){
 ... on Product{id collections(first:20){nodes{handle} pageInfo{hasNextPage}}}}}"""
REPORT = """query Sales($query:String!){shopifyqlQuery(query:$query){parseErrors tableData{rows}}}"""
_cache={}
_lock=threading.Lock()

class Window(BaseModel):
    end: date
    handles: list[str] = Field(default_factory=list,max_length=1000)

ORDERS = """query Demand($after:String,$q:String!){
 orders(first:25,query:$q,sortKey:CREATED_AT,after:$after){
 pageInfo{hasNextPage endCursor}
 nodes{test cancelledAt sourceName app{name} shippingAddress{countryCodeV2}
 lineItems(first:10){pageInfo{hasNextPage endCursor}
 nodes{currentQuantity discountedUnitPriceAfterAllDiscountsSet{shopMoney{amount currencyCode}} product{id}}} id}}}"""
LINES = """query MoreLines($id:ID!,$after:String!){order(id:$id){lineItems(first:100,after:$after){
 pageInfo{hasNextPage endCursor}
 nodes{currentQuantity discountedUnitPriceAfterAllDiscountsSet{shopMoney{amount currencyCode}} product{id}}}}}"""

def demand(query,end):
    from datetime import datetime,time as day_time
    from zoneinfo import ZoneInfo
    def border(day):
        return datetime.combine(day,day_time(),ZoneInfo('Europe/Sofia')).isoformat()
    span=f"created_at:>='{border(end-timedelta(days=27))}' created_at:<'{border(end+timedelta(days=1))}'"
    cursor=None
    rows=[]
    totals={}
    order_sets={}
    countries={v:k for k,v in COUNTRIES.items()}
    for _ in range(100):
        page=query(ORDERS,{'q':span,'after':cursor})['orders']
        for o in page['nodes']:
            if o['test'] or o['cancelledAt']:continue
            if o['sourceName']!='web' and (o.get('app') or {}).get('name') not in ('Online Store','Sendway Checkout'):continue
            m=((o['shippingAddress'] or {}).get('countryCodeV2') or '').lower()
            if m not in countries:continue
            items=o['lineItems']
            while True:
                for line in items['nodes']:
                    if line['currentQuantity']<=0:continue
                    p=line['discountedUnitPriceAfterAllDiscountsSet']['shopMoney']
                    if p['currencyCode']!='EUR':raise ValueError('currency')
                    amount=Decimal(p['amount'])*line['currentQuantity']
                    product=(line.get('product') or {}).get('id','').split('/')[-1]
                    rows.append(dict(shipping_country=countries[m],product_id=product,order_id=o['id'],net_sales=amount,orders=1))
                    totals[m]=totals.get(m,Decimal(0))+amount
                    order_sets.setdefault(m,set()).add(o['id'])
                if not items['pageInfo']['hasNextPage']:break
                items=query(LINES,{'id':o['id'],'after':items['pageInfo']['endCursor']})['order']['lineItems']
        if not page['pageInfo']['hasNextPage']:break
        cursor=page['pageInfo']['endCursor']
    else: raise ValueError('limit')
    return rows,{m:{'net':float(v),'orders':len(order_sets[m])} for m,v in totals.items()}

def unpack(c):
    items=[p for p in c['products']['nodes'] if p['status']=='ACTIVE']
    return {'title':c['title'],'sample':len(items),'stock':sum((p.get('totalInventory') or 0)>0 for p in items),'sales':{}}

SEARCH="""query SearchHandles($q:String!){
 collections(first:40,query:$q){nodes{title handle
 products(first:5,sortKey:BEST_SELLING){nodes{status totalInventory}}}}}"""

def missing_categories(query,handles):
    found={}
    for i in range(0,len(handles),25):
        variables={'h'+str(k):h for k,h in enumerate(handles[i:i+25])}
        params=','.join('$'+k+':String!' for k in variables)
        selections=' '.join(k+':collectionByIdentifier(identifier:{handle:$'+k+'}){handle title products(first:5,sortKey:BEST_SELLING){nodes{status totalInventory}}}' for k in variables)
        try:
            result=query('query Exact('+params+'){'+selections+'}',variables)
        except ValueError:
            result={}
        for value in result.values():
            if value and value['handle'] in variables.values():
                found[value['handle']]=unpack(value)
        # Some catalog views omit collections. Only accept exact matches,
        # never a term-based match on product or collection titles.
        remaining=[h for h in variables.values() if h not in found and re.fullmatch(r'[\w-]+',h)]
        if remaining:
            search=' OR '.join('handle:'+h for h in remaining)
            try:
                page=query(SEARCH,{'q':search})['collections']
                for c in page['nodes']:
                    if c['handle'] in remaining:
                        found[c['handle']]=unpack(c)
            except ValueError:
                pass
    return found

def metrics(query,end,handles=()):
    cats={}
    cursor=None
    for _ in range(40):
        result=query(CATALOG,{'after':cursor})
        if result['shop']['currencyCode']!='EUR':
            raise ValueError('currency')
        page=result['collections']
        for c in page['nodes']:
            cats[c['handle']]=unpack(c)
        if not page['pageInfo']['hasNextPage']:
            break
        cursor=page['pageInfo']['endCursor']
    else:
        raise ValueError('catalog limit')
    for i in range(0,len(handles),25):
        batch=sorted(handles)[i:i+25]
        try:cats.update(missing_categories(query,sorted(set(batch)-set(cats))))
        except Exception:break
    status='ok'
    totals={}
    partial=set()
    try:
        base="FROM sales SHOW net_sales, orders WHERE sales_channel IN ('Online Store', 'Sendway Checkout') GROUP BY shipping_country"
        span=f" SINCE {end-timedelta(days=27)} UNTIL {end} ORDER BY net_sales DESC LIMIT 10000"
        def report(dim):
            q=query(REPORT,{'query':base+dim+span})['shopifyqlQuery']
            if q['parseErrors'] or not q['tableData']:
                raise ValueError('report')
            rows=q['tableData']['rows']
            if len(rows)>=10000:
                raise ValueError('page limit')
            return rows
        try:
            for row in report(''):
                m=COUNTRIES.get(row.get('shipping_country'))
                if m:
                    totals[m]={'net':float(row['net_sales']),'orders':int(row['orders'])}
            rows=report(', product_id, order_id')
        except PermissionError:
            status='demand'
            rows,totals=demand(query,end)
        ids=sorted({str(row['product_id']) for row in rows if row.get('product_id') and row.get('shipping_country') in COUNTRIES})
        links={}
        for i in range(0,len(ids),30):
            data=query(PRODUCTS,{'ids':['gid://shopify/Product/'+k for k in ids[i:i+30]]})
            for p in data['nodes']:
                if not p: continue
                groups=p['collections']
                key=p['id'].split('/')[-1]
                links[key]={v['handle'] for v in groups['nodes']}
                for h in links[key]:
                    if h not in cats:cats[h]={'title':h,'sample':0,'stock':0,'sales':{}}
                if groups['pageInfo']['hasNextPage']: partial.add(key)
        for row in rows:
            m=COUNTRIES.get(row.get('shipping_country'))
            if not m:continue
            pid=str(row.get('product_id'))
            if not links.get(pid):partial.add(pid)
            for handle in links.get(pid,()):
                slot=cats[handle]['sales'].setdefault(m,{'net':Decimal(0),'orders':set()})
                slot['net']+=Decimal(str(row['net_sales']))
                if int(row['orders'])>0 and row.get('order_id'):
                    slot['orders'].add(row['order_id'])
        for c in cats.values():
            for s in c['sales'].values():
                s.update(net=float(s['net']),orders=len(s['orders']))
    except Exception as exc:
        status='scope' if isinstance(exc,PermissionError) else 'report'
        for c in cats.values():c['sales']={}
    return {'catalogSize':len(cats),'categories':cats,'status':status,'unmapped':len(partial),'totals':totals}

def get_data(cfg,end,handles,extra=False):
    import requests
    base='https://'+cfg['SHOPIFY_STORE'].rstrip('/')
    with requests.Session() as session:
        r=session.post(base+'/admin/oauth/access_token',timeout=12,json={'grant_type':'client_credentials',
            'client_id':cfg['SHOPIFY_CLIENT_ID'],'client_secret':cfg['SHOPIFY_CLIENT_SECRET']})
        r.raise_for_status()
        token=r.json()['access_token']
        def query(doc,variables):
            for i in range(5):
                res=session.post(base+'/admin/api/2026-04/graphql.json',timeout=20,
                    headers={'X-Shopify-Access-Token':token},json={'query':doc,'variables':variables})
                if res.status_code==429:
                    time.sleep(i+1)
                    continue
                res.raise_for_status()
                result=res.json()
                errors=result.get('errors') or []
                if not errors:return result['data']
                if any(e.get('extensions',{}).get('code')=='THROTTLED' for e in errors):
                    time.sleep(i+1)
                    continue
                if any('access denied' in e.get('message','').lower() or e.get('extensions',{}).get('code')=='ACCESS_DENIED' for e in errors):
                    raise PermissionError()
                raise ValueError('graphql')
            raise TimeoutError()
        return missing_categories(query,handles) if extra else metrics(query,end,handles)

def install_sales(app,auth,config):
    @app.post('/seo/categories')
    def categories(req:Window,authorization:str|None=Header(default=None)):
        auth(authorization)
        if req.end>date.today() or req.end<date(2026,12,8):
            raise HTTPException(400,'Date out of range')
        handles={h for h in req.handles if 0<len(h)<=255 and '/' not in h}
        with _lock:
            if _cache.get('end')==req.end and time.monotonic()<_cache['until']:
                # All sold product memberships were already mapped. Supplement
                # only missing catalog metadata on subsequent market requests.
                remaining=sorted(handles-_cache['checked'])
                if remaining:
                    try:
                        new=get_data(config(),req.end,remaining,True)
                        for h,item in new.items():
                            item['sales']=_cache['data']['categories'].get(h,{}).get('sales',{})
                            _cache['data']['categories'][h]=item
                        _cache['data']['catalogSize']=len(_cache['data']['categories'])
                        _cache['checked'].update(remaining)
                    except Exception:pass
                return _cache['data']
            try:data=get_data(config(),req.end,handles)
            except Exception:
                raise HTTPException(502,'Catalog unavailable')
            _cache.update(end=req.end,checked=handles|set(data['categories']),until=time.monotonic()+(600 if data['status'] in ('ok','demand') else 60),data=data)
            return data

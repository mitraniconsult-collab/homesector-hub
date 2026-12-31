"""Private, read-only eMAG BG rehearsal. Never writes to either merchant."""
import collections
import html
import re
import threading
import time
import uuid
import xml.etree.ElementTree as ET
from decimal import Decimal, ROUND_HALF_UP
import requests
from fastapi import Header, HTTPException
from pydantic import BaseModel, Field

LOCATION = 'gid://shopify/Location/81609621771'
QUERY = """query Preview($after:String,$location:ID!){
 shop {currencyCode taxesIncluded}
 productVariants(first:100,after:$after){
 pageInfo{hasNextPage endCursor}
 nodes{id sku barcode inventoryPolicy price title taxable image{url}
 inventoryItem{tracked inventoryLevel(locationId:$location){quantities(names:["available"]){quantity}}}
 product{id status onlineStoreUrl title descriptionHtml vendor productType
 category{fullName} featuredImage{url}}}}}"""

# Discovery does not consume product HTML or images. Keep the full preview unchanged.
DISCOVERY = QUERY.replace(" image{url}", "").replace(" descriptionHtml", "").replace(" featuredImage{url}", "")

def scan(config, progress, query=QUERY):
    base='https://'+config['SHOPIFY_STORE'].rstrip('/')
    with requests.Session() as session:
        res=session.post(base+'/admin/oauth/access_token',timeout=15,json={
          'client_id':config['SHOPIFY_CLIENT_ID'],'client_secret':config['SHOPIFY_CLIENT_SECRET'],
          'grant_type':'client_credentials'})
        res.raise_for_status()
        token=res.json()['access_token']
        cursor=None
        seen=set()
        while True:
            for i in range(5):
                res=session.post(base+'/admin/api/2026-04/graphql.json',timeout=35,
                    headers={'X-Shopify-Access-Token':token},
                    json={'query':query,'variables':{'after':cursor,'location':LOCATION}})
                if res.status_code==429:
                    time.sleep(2**i)
                    continue
                res.raise_for_status()
                result=res.json()
                errors=result.get('errors') or []
                if not errors:break
                if any(e.get('extensions',{}).get('code')!='THROTTLED' for e in errors):
                    raise ValueError('query')
                time.sleep(2**i)
            else:raise TimeoutError()
            data=result['data']
            if data['shop']!={'currencyCode':'EUR','taxesIncluded':True}:raise ValueError('currency')
            page=data['productVariants']
            for v in page['nodes']:
                if v['id'] in seen:raise ValueError('duplicate')
                seen.add(v['id'])
                yield v
            progress(len(seen))
            if not page['pageInfo']['hasNextPage']:break
            nxt=page['pageInfo']['endCursor']
            if not nxt or nxt==cursor or not page['nodes']:raise ValueError('incomplete')
            cursor=nxt
            cost=result.get('extensions',{}).get('cost',{})
            throttle=cost.get('throttleStatus',{})
            delay=(cost.get('requestedQueryCost',0)-throttle.get('currentlyAvailable',0))/max(1,throttle.get('restoreRate',1))
            if delay>0:time.sleep(min(10,delay+0.2))

def valid(s):
    return len(s) in (8,12,13,14) and re.fullmatch('[0-9]+',s) and sum(int(c)*(3 if j%2 else 1) for j,c in enumerate(s[::-1]))%10==0

def clean(t):
    return re.sub(r'[\x00-\x08\x0B\x0C\x0E-\x1F\uFFFE\uFFFF]','',str(t or '')).strip()

def prepare(offers,variants):
    # No imported titles, prices, status, stock or content are authoritative.
    counts={k:collections.Counter(o[k] for o in offers) for k in ('offerId','ean','sku','pnk')}
    if len(counts['offerId'])!=len(offers):raise ValueError('registry')
    by=collections.defaultdict(list)
    candidates=[]
    total=new=active=0
    for v in variants:
        total+=1
        e=clean(v['barcode'])

        if e in counts['ean'] and e:by[e].append(v)
        if v['product']['status']=='ACTIVE':
            active+=1
            if e and valid(e) and e not in counts['ean']:candidates.append(e)
    new=sum(n==1 for n in collections.Counter(candidates).values())
    if not total or not by:raise ValueError('empty')
    records=[]
    xml=[]
    categories=set()
    stats=collections.Counter()
    for o in offers:
        e=o['ean']
        sku=o['sku']
        reason=''
        if not valid(e):reason='invalid'
        elif not by[e]:reason='missing'
        elif len(by[e])!=1 or any(counts[k][o[k]]!=1 for k in ('ean','pnk')):reason='ambiguous'
        row={'offer':o['offerId'],'pnk':o['pnk'],'ean':e,'code':sku}
        if not reason:
            v=by[e][0]
            p=v['product']
            item=v['inventoryItem']
            level=item.get('inventoryLevel')
            qty=level['quantities'][0]['quantity'] if level and level.get('quantities') and item['tracked'] else None
            title=clean(p['title'])
            if v['title'] and v['title']!='Default Title':title+=' - '+clean(v['title'])
            desc=clean(p['descriptionHtml'])
            cat=clean((p.get('category') or {}).get('fullName') or p.get('productType'))
            image=(v.get('image') or p.get('featuredImage') or {}).get('url')
            gross=Decimal(v['price'])
            variant=v['id'].split('/')[-1]
            row.update(variant=variant,shopSku=clean(v['sku']),different=clean(v['sku'])!=sku,title=title,shop=p['status'],available=qty,gross=str(gross))
            if p['status']!='ACTIVE' or not p['onlineStoreUrl']:reason='offline'
            elif qty is None:reason='unknown'
            elif qty<=0:reason='empty'
            elif not gross.is_finite() or gross<=0 or not v['taxable']:reason='price'
            elif not cat or not clean(p['vendor']) or not title or not image or not html.unescape(re.sub('<[^>]+>','',desc)).strip():reason='content'
            else:
                net=(gross/Decimal('1.20')).quantize(Decimal('0.0001'),rounding=ROUND_HALF_UP)
                row.update(net=str(net),length=len(desc))
                categories.add(cat)
                record=ET.Element('product')
                fields={'product_id':o['offerId'],'pnk':o['pnk'],'product_code':sku,'ean':e,
                  'product_name':title,'brand':p['vendor'],'category':cat,'description':desc,
                  'product_url':p['onlineStoreUrl'].split('?')[0]+'?variant='+variant,'image_url':image,
                  'sale_price':str(net),'vat':'20','stock':str(qty)}
                for k,val in fields.items():ET.SubElement(record,k).text=clean(val)
                row['index']=len(xml)
                xml.append(ET.tostring(record,encoding='unicode'))
                reason='ready'
            if reason in ('empty','offline'):
                row['target']=0
        row['reason']=reason
        records.append(row)
        stats[reason]+=1
    if sum(stats.values())!=len(offers) or stats['ready']!=len(xml):raise ValueError('incomplete')
    return {'scanned':total,'active':active,'unlinked':new,'categories':len(categories),
            'different':sum(bool(r.get('different')) for r in records),'summary':dict(stats),'rows':records},xml

class PreviewRequest(BaseModel):
    offers:list[dict[str,str]]=Field(min_length=1,max_length=15000)
    uploadedAt:str=Field(max_length=60)

def install_preview(app,auth,config):
    lock=threading.Lock()
    state={}
    def work(offers):
        def progress(n):
            with lock:state['scanned']=n
        try:
            report,xml=prepare(offers,scan(config(),progress))
            with lock:state.update(report,phase='done',xml=xml,finished=int(time.time()))
        except Exception as exc:
            with lock:state.update(phase='failed',failure=type(exc).__name__,finished=int(time.time()))

    @app.post('/emag/shopify-preview')
    def start(req:PreviewRequest,authorization:str|None=Header(default=None)):
        auth(authorization)
        for o in req.offers:
            if not all(k in o and len(o[k])<=180 for k in ('offerId','ean','sku','pnk')) or not re.fullmatch('[0-9]+',o['offerId']) or not o['pnk']:
                raise HTTPException(422,'Invalid registry')
        with lock:
            if state.get('phase')=='running':
                if state['uploadedAt']!=req.uploadedAt:raise HTTPException(409,'Busy')
            else:
                state.clear()
                state.update(run=uuid.uuid4().hex,phase='running',scanned=0,uploadedAt=req.uploadedAt)
                threading.Thread(target=work,args=(req.offers,),daemon=True).start()
            return {'run':state['run']}

    @app.get('/emag/shopify-preview')
    def status(uploadedAt:str,run:str='',part:int=-1,authorization:str|None=Header(default=None)):
        auth(authorization)
        with lock:
            if state.get('uploadedAt')!=uploadedAt or (run and run!=state.get('run')) or time.time()-state.get('finished',time.time())>1800:
                return {'phase':'none'}
            if part>=0:
                if not run or state['phase']!='done' or part*10>=len(state['xml']):raise HTTPException(404)
                return {'items':state['xml'][part*10:part*10+10]}
            return {k:v for k,v in state.items() if k!='xml'}

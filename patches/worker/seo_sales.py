"""Authenticated, read-only category summaries. Never return individual orders."""
import re
import threading
import unicodedata
from urllib.parse import unquote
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

# Public storefront links verified 2026-12-24. Used only when the app cannot
# read navigation. Live catalog handles always take priority over old paths.
KNOWN_REDIRECTS = {
    "armchairs": "armchairs-and-accent-chairs",
    "armchairs-chairs": "dining-chairs",
    "artificial-plants-vases": "artificial-plants-vases-category",
    "avada-best-sellers": "homesectorallproducts",
    "bakeware-auto": "bakeware",
    "baking-dishes": "cookware-bakeware",
    "bar-stools": "bar-tables-and-stools",
    "bathroom-accessories": "bathroom",
    "bathroom-and-toilet-accessories": "bathroom-toilet-accessories",
    "bathroom-storage": "bathroom-furniture",
    "bed-linen": "bedding-sets",
    "bedroom-and-textiles": "textile",
    "bedroom-and-textiles-auto": "textile",
    "bench-stools": "poufs-stools",
    "black-week": "all",
    "blackout-curtains": "tanki-blekaut-termo-zavesi-selection",
    "blankets-and-duvets": "blankets-duvets",
    "buffets-console-tables": "dressers-and-shelves",
    "candles-and-fragrances": "candles-fragrances",
    "candles-category": "candles",
    "choppers-blenders": "blenders-choppers",
    "coffee-machines-category": "coffee-machines",
    "consoles": "dressing-console-tables",
    "cookware-bakeware": "cookware-bakeware-auto",
    "curtain-rods-accessories-category": "curtain-rods-accessories",
    "cutlery-auto": "cutlery",
    "decor-auto": "decor",
    "decorative-accessories": "decor",
    "decorative-bowls-holders": "dekorativni-kupi-i-podnosi-category",
    "decorative-bowls-holders-category": "dekorativni-kupi-i-podnosi-category",
    "decorative-cushion-covers-category": "decorative-cushion-covers",
    "decorative-pillows-and-covers": "decorative-pillows-covers",
    "decorative-throws-category": "decorative-throws",
    "detski-kilimi-vazglavnitsi-i-zavesi-selection": "textilesforchildren",
    "dispensers-grinders": "kuhnenski-organayzeri-i-sahranenie-category",
    "domashni-potrebi": "household-goods-auto",
    "drawers": "skrinove-i-chekmedzheta",
    "dressers-and-shelves": "skrinove-i-chekmedzheta",
    "drugi-dekorativni-kalafki-i-vazglavnitsi-za-pod-selection": "decorative-pillows-covers",
    "drugi-kutii-za-sahranenie-selection": "kutii-za-sahranenie",
    "electric-appliances": "kitchen-appliances",
    "electric-kettles-category": "electric-kettles",
    "family-board-games": "games-toys-category",
    "furniture-lighting": "furniture",
    "game": "games-toys-category",
    "garden-chairs": "столове-за-градина",
    "garden-tables": "gradinski-masi",
    "gradina-auto": "gradina",
    "gradinski-masi-category": "gradinski-masi",
    "headphones": "kitchen-appliances",
    "home-appliances": "kitchen-appliances",
    "home-garden": "domashni-potrebi",
    "homeandgarden": "home-garden",
    "homegarden": "domashni-potrebi",
    "homesectorallproducts": "allproducts",
    "household-goods-auto": "household-goods",
    "it-периферия": "it-peripheral",
    "jewelry-boxes-category": "jewelry-boxes",
    "jugs-teapots": "stovetop-kettles",
    "karpi-za-banya-i-ratse-category": "towels",
    "kettlesteapots": "kettles-teapots",
    "kids": "kids-room",
    "kids-room-decor": "decoration-kids",
    "kitchen-appliances-category": "kitchen-appliances",
    "kitchen-knives-and-cutting-boards": "kitchen-knives-cutting-boards",
    "kitchen-knives-cutting-boards-auto": "kitchen-knives-cutting-boards",
    "kitchen-organizers": "organizers-storage",
    "koscheta-otpadaci-category": "koscheta-otpadaci",
    "kragli-interiorni-vanshni-kilimi-selection": "rugs-auto",
    "kuhnya-trapezariya-auto": "kuhnya-trapezariya",
    "lampi-i-lampioni-category": "lighting-auto",
    "libraries": "libraries-wall-units",
    "libraries-wall-units": "tv-stands-and-bookcases",
    "lighting": "lighting-auto",
    "mebeli-i-sahranenie-v-banyata-selection": "bathroom-furniture",
    "night-wall-lamps-auto": "night-wall-lamps",
    "organizers-category": "organizers",
    "outdoor-furniture": "gradina",
    "pans-auto": "pans",
    "personal-care1": "personal-care",
    "pillows-duvets": "текстил-за-спалня-category",
    "pillows-mattresses": "textilesforchildren",
    "placemats-category": "placemats",
    "pots-and-pans": "pots-pans",
    "pots-auto": "pots",
    "poufs-stools-auto": "pufove-category",
    "pufove-category": "poufs-stools",
    "raztegatelni-fiksirani-balkonski-masi-selection": "trapezni-gradinski-masi",
    "rugs": "rugs-auto",
    "sgavaemi-gradinski-masi": "trapezni-gradinski-masi",
    "sgavaemi-masi": "sgavaemi-gradinski-masi",
    "side-tables": "coffee-tables",
    "sleepwear": "bed-linen",
    "smartphones-and-smart-devices": "kitchen-appliances",
    "spice-racks-jars": "kuhnenski-organayzeri-i-sahranenie-category",
    "stools": "bench-stools",
    "storage": "sahranenie-i-garderob-category",
    "stovetop-kettles-category": "stovetop-kettles",
    "stranichni-masi": "stranichni-i-kafe-masi-category",
    "swings-hammocks": "градински-люлки-и-хамаци",
    "tables": "dinning-tables",
    "tables-consoles": "tables-console-tables",
    "tekstil-banya-category": "tekstil-banya",
    "termosi-category": "thermoses-thermocups",
    "toasters-category": "toasters",
    "trash-bins": "koscheta-otpadaci",
    "vacuum-cleaners-and-irons": "vacuum-cleaners",
    "vacuum-cleaners-category": "vacuum-cleaners",
    "vanshni-kilimi-i-drugi-dekorativni-vazglavnitsi-selection": "текстил-за-градина",
    "vases-and-cups": "vases-cups",
    "vases-cups": "vases-decorating-bowls",
    "vendor-feeric-lights-christmas-auto": "feeric",
    "visoki-gradinski-masi": "gradinski-bar-masi-category",
    "web-cameras": "web-cameras-microphones",
    "аксесоари-за-баня": "bathroom-accessories",
    "аксесоари-за-баня-и-тоалетна": "bathroom-and-toilet-accessories",
    "аксесоари-за-почистване": "cleaning-accessories",
    "бар-столове": "bar-stools",
    "беседки": "besedki-i-navesi-category",
    "битови-консумативи": "household-goods",
    "вази": "vases-and-cups",
    "високи-градински-маси": "visoki-gradinski-masi",
    "възглавници": "pillows-duvets",
    "външна-кухня": "градинска-кухня",
    "въшни-килими": "patio-rugs",
    "градина": "gradina",
    "градински-кафе-маси": "stranichni-i-kafe-masi-category",
    "двор-и-градина": "home-garden",
    "декор": "decor",
    "декоративни-аксесоари": "decorative-accessories",
    "декоративни-възглавници-и-калъфки": "decorative-pillows-and-covers",
    "детски-мебели": "kids-furniture",
    "детско": "kids",
    "дивани-и-канапета": "sofas-couches",
    "дозатори-и-мелници": "dispensers-grinders",
    "дом-и-градина": "homegarden",
    "електрически-кани": "electric-kettles",
    "електроуреди": "electrical-appliances",
    "за-детската-стая": "kids",
    "завеси": "zavesi-i-shatri-selection",
    "завивки": "duvets",
    "здраве-и-красота": "health-beauty",
    "кани-и-чайници": "kettles-teapots",
    "касероли": "casserole",
    "килими": "rugs",
    "кофи-за-отпадъци": "trash",
    "кресла-за-градина": "столове-за-градина",
    "кресла-и-столове": "armchairs-chairs",
    "купи-3-плати-2": "buy3pay2",
    "кутии-за-хляб": "bread-boxes",
    "кутии-и-кошове": "decoration-kids",
    "кутии-и-органайзери-1": "kutii-za-sahranenie",
    "кутии-и-органайзери-1-category": "kutii-za-sahranenie",
    "кухненски-инструменти-и-комплекти": "kitchen-tools-sets",
    "кухненски-колички": "kitchen-carts",
    "кухненски-ножове-и-дъски-за-рязане": "kitchen-knives-and-cutting-boards",
    "кухненски-принадлежности": "kitchen-accessories",
    "кухня-и-трапезария": "kitchen-and-dining-room",
    "къщички-легла-и-хамаци": "houses-beds-and-hammocks",
    "маси": "tables",
    "маси-и-конзоли": "tables-consoles",
    "мебели": "furniture",
    "мебели-за-градина": "outdoor-furniture",
    "мебели-и-осветление": "furniture-lighting",
    "мека-мебел": "seating-furniture",
    "мелнички-за-подправки": "melnitsi-za-podpravki-category",
    "мишки": "computer-mices",
    "мишки-и-клавиатури": "mice-keyboards",
    "монитори": "monitors",
    "най-продавани": "best-sellers",
    "нощни-и-стенни-лампи": "night-wall-lamps",
    "нощни-лампи": "night-lamps",
    "огледала": "mirrors",
    "одеяла-и-завивки": "blankets-and-duvets",
    "органайзери": "organizers",
    "осветление": "lighting",
    "основи-и-тежести-category": "основи-и-тежести",
    "пейки-category": "пейки",
    "пендели-и-лампиони": "childrens-light",
    "перголи": "pergolas-gazebos-canopies",
    "перголи-1": "pergolas-gazebos-canopies",
    "перголи-1-category": "pergolas-gazebos-canopies",
    "пердета-и-балдахини": "textilesforchildren",
    "пердета-и-завеси": "curtains-auto",
    "поддръжка-и-аксесоари": "поддръжка-и-аксесоари-category",
    "поставки-за-подправки-и-бурканчета": "spice-racks-jars",
    "поставки-за-сервиране-category": "поставки-за-сервиране",
    "престилки-и-ръкохватки": "aprons-and-handles",
    "прибори-за-хранене": "cutlery",
    "принтери": "printers",
    "продуктуи-от-брошура": "brochure-products",
    "рамки-и-картини": "frames-and-pictures",
    "свещи": "candles-and-fragrances",
    "свещи-и-аромати": "candles-scents",
    "сгъваеми-маси": "sgavaemi-masi",
    "седмични-оферти": "weekly-deals",
    "сервизи-за-хранене-и-чинии": "dinnerware",
    "скринове-и-чекмеджета": "skrinove-i-chekmedzheta",
    "смартфони-таблети-и-аксесоари": "smartphones-tablets-accessories",
    "спално-бельо": "sleepwear",
    "спалня-и-текстил": "bedroom-and-textiles",
    "стенни-часовници-auto": "стенни-часовници",
    "стойки-и-закачалки-category": "стойки-и-закачалки",
    "столове": "armchairs-chairs",
    "столове-кресла-пейки": "stolove-kresla-pejki",
    "странични-маси": "stranichni-masi",
    "сушилник-за-съдове": "dish-drainer",
    "съдове-за-печене": "baking-dishes",
    "съдове-за-храна-и-вода": "food-and-water-containers",
    "съхранение-в-банята": "bathroom-storage",
    "съхранение-за-антре": "sahranenie-i-garderob-category",
    "тави-за-печене": "baking-pans-molds",
    "текстил-за-баня": "bathroom-textiles",
    "текстил-за-кухня": "текстил-за-кухня-category",
    "текстил-за-спалня": "текстил-за-спалня-category",
    "тенджери": "pots-and-pans",
    "тенджери-и-тигани": "pots",
    "тигани": "pans",
    "тоалетки-и-нощни-шкафчета": "kids-furniture",
    "устна-хигиена": "oral-hygiene",
    "чадъри": "gradinski-chadari-i-sennitsi-category",
    "чаршафи-и-протектори": "bed-sheets-mattress-protectors",
    "шалтета": "шалтета-и-кувертюри",
    "шатри": "zavesi-i-shatri-selection",
    "шезлонги-и-столове": "шезлонги-и-легла",
    "шкафове-за-обувки": "obuvnitsi"
}

REDIRECTS = """query CollectionPaths($after:String){
 urlRedirects(first:100,after:$after,query:"path:/collections/*"){
 nodes{path target} pageInfo{hasNextPage endCursor}}}"""
INDEX = """query CollectionIndex($after:String){
 collectionsCount(limit:null){count precision}
 collections(first:100,after:$after,sortKey:ID){
 nodes{id handle title} pageInfo{hasNextPage endCursor}}}"""

def slug(v):
    return unicodedata.normalize("NFC",unquote(v)).lower()

def edges(query):
    cursor=None
    links={}
    for _ in range(40):
        page=query(REDIRECTS,{'after':cursor})['urlRedirects']
        for row in page['nodes']:
            pair=[re.fullmatch(r'/collections/([\w-]+)/?',slug(row[k])) for k in ('path','target')]
            a,b=pair
            if a and b and a[1]!=b[1]:links[a[1]]=b[1]
        if not page['pageInfo']['hasNextPage']:return links
        cursor=page['pageInfo']['endCursor']
    raise ValueError('redirect limit')

def index_catalog(query):
    cursor=None
    result={}
    for _ in range(40):
        data=query(INDEX,{'after':cursor})
        page=data['collections']
        for c in page['nodes']:
            result[slug(c['handle'])]=c['title']
        if not page['pageInfo']['hasNextPage']:
            expected=data['collectionsCount']
            if expected['precision']=='EXACT' and len(result)!=expected['count']:raise ValueError('incomplete')
            return result
        cursor=page['pageInfo']['endCursor']
    raise ValueError('index limit')

def metrics(query,end,handles=()):
    cats={}
    cursor=None
    for _ in range(40):
        result=query(CATALOG,{'after':cursor})
        if result['shop']['currencyCode']!='EUR':
            raise ValueError('currency')
        page=result['collections']
        for c in page['nodes']:
            cats[slug(c['handle'])]=unpack(c)
        if not page['pageInfo']['hasNextPage']:
            break
        cursor=page['pageInfo']['endCursor']
    else:
        raise ValueError('catalog limit')
    try:
        index=index_catalog(query)
    except Exception:
        index=None
    try:
        redirects=edges(query)
        origin='live'
    except Exception:
        redirects=KNOWN_REDIRECTS
        origin='verified'
    pending=sorted((set(index) if index is not None else set(handles))-set(cats))
    for i in range(0,len(pending),25):
        batch=pending[i:i+25]
        try:cats.update(missing_categories(query,sorted(set(batch)-set(cats))))
        except Exception:break
    for h,title in (index or {}).items():
        cats.setdefault(h,{'title':title,'sample':0,'stock':0,'sales':{}})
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
                links[key]={slug(v['handle']) for v in groups['nodes']}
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
    return {'redirects':redirects,'redirectSource':origin,'indexComplete':index is not None,'catalogSize':len(cats),'categories':cats,'status':status,'unmapped':len(partial),'totals':totals}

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
                remaining=[] if _cache['data'].get('indexComplete') else sorted(handles-_cache['checked'])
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

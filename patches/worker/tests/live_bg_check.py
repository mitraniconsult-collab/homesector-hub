from emag_live import *
from fastapi import FastAPI
import copy
app=FastAPI()
install_live(app,None,None)
assert '/emag/live-bg' in app.openapi()['paths']
e='3560232709777'
v=dict(id='gid://shopify/ProductVariant/12345',barcode=e,sku='DIFF',price='36.96',taxable=True,inventoryItem={'tracked':True,'inventoryLevel':{'quantities':[{'quantity':3}]}},product={'status':'ACTIVE','title':'5five','onlineStoreUrl':'https://homesector.bg/products/p'})
data={'shop':{'currencyCode':'EUR','taxesIncluded':True},'productVariants':{'nodes':[v,v],'pageInfo':{'hasNextPage':False}}}
assert valid(e) and len(list(extract(data,[e])))==2
assert not list(extract(data,['4006381333931']))
assert list(extract(data,[e]))[0]['qty']==3
v['inventoryItem']['tracked']=False
assert list(extract(data,[e]))[0]['qty'] is None
v['product']['status']='ARCHIVED'
assert list(extract(data,[e]))[0]['status']=='ARCHIVED'
for k in ('taxes','currency','partial'):
 d=copy.deepcopy(data)
 if k=='taxes':d['shop']['taxesIncluded']=False
 if k=='currency':d['shop']['currencyCode']='RON'
 if k=='partial':d['productVariants']['pageInfo']['hasNextPage']=True
 try:list(extract(d,[e]))
 except ValueError:continue
 raise AssertionError(k)
print('OK')

import fs from 'node:fs';
const src=fs.readFileSync(new URL('../patches/web/lib/emag/ListingRules.ts',import.meta.url),'utf8').replace('"./LiveRules"',JSON.stringify(new URL('../patches/web/lib/emag/LiveRules.ts',import.meta.url).href));
const {stripTypeScriptTypes}=await import('node:module');
const {listings,listingId}=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(src)).toString('base64'));
import assert from 'node:assert/strict';
const registry=[{offerId:'33',sku:'TEST',ean:'3560231551544'}];
const row={variant:'12345678912',sku:'X',title:'Тест',ean:'3560231121341',vendor:'Brand',status:'ACTIVE',online:true,option:'Default Title',taxable:true,description:'Описание',web:'https://homesector.bg/products/example',images:['https://cdn.shopify.com/products/img.jpg'],qty:0,gross:'12',cost:'7',orderableAtZero:true};
const approval={id:listingId(row.variant),version:2,sku:'X',category:'1538',ean:row.ean,variant:row.variant,brand:row.vendor,gross:1200,phrase:'Тест',units:0,zeroDraft:true};
const xml=(a={},b={})=>listings(registry,[{...row,...a}],[{...approval,...b}]);
assert.match(xml(),/<stock>0<\/stock><handling_time>12<\/handling_time>/);
assert.match(xml({qty:2,orderableAtZero:false},{units:2,zeroDraft:undefined}),/<stock>2<\/stock><handling_time>1<\/handling_time>/);
for(const a of [{qty:-1},{qty:1},{qty:null},{orderableAtZero:false},{cost:'7.01'},{online:false},{status:'ARCHIVED'},{images:[]}])assert.throws(()=>xml(a));
for(const b of [{pnk:'TEST'},{version:1},{zeroDraft:undefined},{units:1}])assert.throws(()=>xml({},b));
assert.throws(()=>listings(registry,[row],[approval,approval]));
console.log("15 checks passed")

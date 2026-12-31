import {stripTypeScriptTypes} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=readFileSync("patches/web/app/api/feeds/emag/batch/route.ts","utf8").replace(/^import .*$/gm,"").replace(/^export /gm,"");
const rows=Array.from({length:203},(_,i)=>({ean:String(1000+i),variant:String(2000+i),title:"Test",sku:String(i),category:i===200?"":"1658",qty:i%4,match:i===201?"hold":"new"}));
const snapshot={rows,finished:Math.floor(Date.now()/1000),lookup:"verified"};
let delta=0,ready=true,reviewReason,override;
const field=(id,name,value)=>({id,name,value,selected:[value]});
const attributes=category=>category==="1569"
 ?[field(5704,"Тип продукт:","Свещ"),field(3157,"Парфюм:","Жасмин")]
 :[field(7219,"Тип монтиране:","За стена"),field(6372,"Материал:","Алуминий"),field(8051,"Капацитет на сушене:","10 м")];
const db={"listing-queue":{created:5,until:10,items:[]}};
const mock={createHash,read:async k=>db[k],save:async(k,v)=>db[k]=v,discover:async()=>snapshot,classify:x=>x.category,supported:x=>!!x.category,hasMarginFloor:()=>false,inspect:async codes=>{
 const entries=codes.map(c=>{const v=rows.find(x=>x.ean===c);
 return {ean:c,b:{...v,phrase:v.title,units:v.qty,gross:1234+delta,handlingDays:v.qty?1:10},reviewReason,details:{ready,fields:override===undefined?attributes(v.category):override}}});
 return {xml:"<products/>",entries,items:entries.map(x=>x.b),reserved:[],stamp:"X",schemas:{}};
}};
const handler=Function(...Object.keys(mock),stripTypeScriptTypes(src)+";return POST")(...Object.values(mock));
const run=async (action,args={})=>handler({json:async()=>({action,...args})});
const {finish,key}=await (await run('directory')).json();
assert.equal((await run("stage",{finish,key:"wrong"})).status,409);
for(const page of [0,1]){
 const z=await (await run("stage",{finish,key,page})).json();
 assert.equal(z.staged.length,page?1:200);
}
assert.equal(Object.keys(db["listing-stage"].parts).length,2);
assert.equal(db["listing-queue"].created,5);
const args={finish,key,codes:["1000","1202"]};
assert.equal((await run("staged",args)).status,409);
const previous=JSON.stringify(db);
assert.equal((await (await run('preflight',args)).json()).count,2);
assert.equal(JSON.stringify(db),previous);
delta=1;assert.equal((await run("preflight",args)).status,409);delta=0;
assert.equal((await run("preflight",{...args,key:"old"})).status,409);
assert.equal((await run("preflight",{...args,codes:["1000","1000"]})).status,409);
assert.equal(JSON.stringify(db),previous);
db["listing-queue"].until=0;
for(const codes of [["1200"],["1201"],["1000","1000"]])assert.equal((await run("staged",{...args,codes})).status,409);
delta=1;assert.equal((await run("staged",args)).status,409);
delta=0;ready=false;assert.equal((await run("staged",args)).status,409);
const local={...args,codes:["1000"]};
assert.equal((await run("auto",local)).status,409);
ready=true;
for(const action of ["staged","preflight","auto"]){
 reviewReason="assortment";
 assert.equal((await run(action,local)).status,409);
 reviewReason=undefined;
 for(override of [null,[],[field(8051,"Капацитет"," ")],[{...field(8051,"Капацитет","10 m"),selected:[]}], [...attributes("1658"),...attributes("1658")]]){
  assert.equal((await run(action,local)).status,409);
 }
 override=undefined;
}
const first=db["listing-stage"].parts[0][0];
const snapshotAttributes=first.attributes;
for(first.attributes of [undefined,[],[[8051,[]]],[[8051,["11 m"]]],[[8051,["10 m"]],[8051,["10 m"]]]]){
 for(const action of ["staged","preflight"])assert.equal((await run(action,local)).status,409);
}
first.attributes=snapshotAttributes;
assert.equal(db["listing-queue"].until,0);
assert.equal((await run("staged",args)).status,200);
assert.deepEqual(db["listing-queue"].items.map(x=>x.ean),args.codes);
console.log("Passed cross-page staging, duplicate, cooldown lock, missing category, hold, price and attribute tests");
for(const item of rows){item.qty=0;item.category="1569";item.match="new"}
while(rows.length<241)rows.push({...rows[0],ean:String(rows.length+1000),variant:String(rows.length+2000)});
const qbefore=JSON.stringify(db["listing-queue"]);
const result=await (await run('directory')).json();
const proof={finish:result.finish,key:result.key};
const pick=n=>({...proof,codes:rows.slice(0,n).map(x=>x.ean)});
const initial=mock.inspect;
for(const page of [0,1])await run('stage',{...proof,page});
assert.equal((await run('preflight',pick(219))).status,409);
const supplier=Function(...Object.keys(mock),stripTypeScriptTypes(src)+";return POST")(...Object.values({...mock,inspect:async codes=>{
 const v=await initial(codes);for(const b of v.items){b.units=3;b.handlingDays=10;}return v
}}));
const srun=(action,args)=>supplier({json:async()=>({action,...args})});
for(const page of [0,1])await srun('stage',{...proof,page});
override=[field(5704,"Тип продукт:","Свещ"),field(3157,"Парфюм:","Ванилия")];
assert.equal((await srun('preflight',pick(219))).status,409);
override=attributes("1569").slice(0,1);
assert.equal((await srun('preflight',pick(219))).status,409);
override=attributes("1569").reverse();
assert.equal((await srun('preflight',pick(219))).status,200);
override=undefined;
assert.equal((await srun('preflight',pick(241))).status,409);
assert.equal(JSON.stringify(db["listing-queue"]),qbefore);
console.log("219 across two pages, read-only preflight, supplier restrictions and batch limit passed.");

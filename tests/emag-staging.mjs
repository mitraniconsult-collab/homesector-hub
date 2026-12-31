import {stripTypeScriptTypes} from 'node:module';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=readFileSync("patches/web/app/api/feeds/emag/batch/route.ts","utf8").replace(/^import .*$/gm,"").replace(/^export /gm,"");
const rows=Array.from({length:203},(_,i)=>({ean:String(1000+i),variant:String(2000+i),title:"Test",sku:String(i),category:i===200?"":"1658",qty:i%4,match:i===201?"hold":"new"}));
const snapshot={rows,finished:7,lookup:"verified"};
let delta=0,ready=true;
const db={"listing-queue":{created:5,until:10,items:[]}};
const mock={createHash,read:async k=>db[k],save:async(k,v)=>db[k]=v,discover:async()=>snapshot,classify:x=>x.category,supported:x=>!!x.category,hasMarginFloor:()=>false,inspect:async codes=>{
 const entries=codes.map(c=>{const v=rows.find(x=>x.ean===c);
 return {ean:c,b:{...v,phrase:v.title,units:v.qty,gross:1234+delta,handlingDays:v.qty?1:10},details:{ready}}});
 return {entries,items:entries.map(x=>x.b),reserved:[],stamp:"X",schemas:{}};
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
db["listing-queue"].until=0;
for(const codes of [["1200"],["1201"],["1000","1000"]])assert.equal((await run("staged",{...args,codes})).status,409);
delta=1;assert.equal((await run("staged",args)).status,409);
delta=0;ready=false;assert.equal((await run("staged",args)).status,409);
ready=true;assert.equal((await run("staged",args)).status,200);
assert.deepEqual(db["listing-queue"].items.map(x=>x.ean),args.codes);
console.log("Passed cross-page staging, duplicate, cooldown lock, missing category, hold, price and attribute tests");

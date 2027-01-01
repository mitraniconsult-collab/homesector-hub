// Run with node from a checkout with typescript installed. No network or real writes.
const assert=require("node:assert/strict"),fs=require("node:fs"),ts=require("typescript");
function load(path,mocks){
 const src=fs.readFileSync("patches/web/"+path,"utf8");
 const js=ts.transpileModule(src,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 const exports={};
 new Function("require","exports",js)(key=>{if(key==="node:crypto")return require(key);assert.ok(mocks[key],key);return mocks[key]},exports);
 return exports;
}
async function run(){
 const ids="813969931 813937163 813904395 804361483 828002059 839389451 826838283 817082891 817017355 817050123".split(" ");
 const items=ids.map((id,i)=>({id,variant:"52000"+id.slice(1),ean:"ean"+i,sku:"sku"+i,brand:"A",category:"1",units:3,handlingDays:10,version:2,phrase:"title"}));
 const created=Date.parse("2027-01-01T21:59:41+02:00")+19,fetchTime=Date.parse("2027-01-01T23:27:59+02:00")+49;
 const queue="feeds/emag-bg/listing-queue.json",attempt="feeds/emag-bg/listing-attempt.json";
 const state=new Map([[queue,JSON.stringify({created,until:created+14400000,stamp:"1",items,reserved:items})],[attempt,JSON.stringify({ids,time:fetchTime})]]);
 let now=fetchTime+14400000,mode="",writes=0,proof;
 Date.now=()=>now;
 const storage={get:async(k,o)=>{assert.equal(o.useCache,false);return state.has(k)?{blob:{etag:"http"},statusCode:200,stream:state.get(k)}:null},
 head:async k=>({pathname:k,size:Buffer.byteLength(state.get(k)),etag:"api",uploadedAt:new Date(1)}),
 put:async(k,v,o)=>{if(k===queue){assert.equal(o.ifMatch,"api");writes++}else assert.equal(o.allowOverwrite,false);state.set(k,v)}};
 const H=load("lib/emag/Hold219.ts",{"@vercel/blob":storage});
 await H.hold865263(created,"1752-PARTIAL-865263-3-7");
 const archive=state.get("feeds/emag-bg/archive/1752/partial-865263.json");
 now+=25000000;
 const seven=items.slice(3),finished=Math.floor(now/1000)-10;
 const rows=seven.map(b=>({...b,title:b.phrase,qty:0,match:"new"}));
 const approved=seven.map(b=>({...b,positive:true,catalogQuote:{until:finished*1000+21600000,baseCents:1000},gross:1250}));
 const route=load("app/api/feeds/emag/review-seven/route.ts",{
 "@/lib/emag/Hold219":H,"@/lib/emag/Categories":{classify:x=>x.category},
 "@/lib/emag/LiveService":{read:async()=>proof,save:async(k,p)=>proof=p},
 "@/lib/emag/Batch":{supported:()=>true,discover:async()=>({lookup:"verified",toCheck:7,checked:7,finished:mode==="old"?finished-21600:finished,rows:mode==="owned"?[]:rows}),
 inspect:async(c,p,r,f,d,q,positive,allowed)=>{assert.equal(positive,true);assert.deepEqual(allowed,seven);
 return {xml:mode==="changed"?"new":"xml",stamp:"1",current:{until:0},items:approved,entries:approved.map(b=>({b,details:{ready:mode!=="missing",fields:[{id:1,value:"A",selected:["A"]}]}}))}}}});
 const send=async body=>route.POST({json:async()=>body});
 const begin=await (await send({action:"begin"})).json();
 const check={action:"check",id:begin.id,confirmed:true,lines:seven.map(x=>[x.ean,x.sku,x.id].join(" ")).join("\n")};
 for(const body of [{...check,confirmed:false},{...check,lines:check.lines.replace(ids[3],ids[1])},{...check,lines:check.lines.replace("sku4","sku3")},{...check,lines:check.lines.replace("ean4","ean3")}]){
  assert.equal((await send(body)).status,409);
 }
 for(mode of ["old","owned","missing"])assert.equal((await send(check)).status,409);
 mode="";
 const ready=await (await send(check)).json();assert.equal(ready.preview.length,7);
 const submit={...check,action:"queue",receipt:ready.receipt,approve:"865263-7-3-10"};
 assert.equal((await send({...submit,receipt:"wrong"})).status,409);
 mode="changed";assert.equal((await send(submit)).status,409);mode="";
 now+=1800000;assert.equal((await send(submit)).status,409);now-=1800000;
 assert.equal(writes,1);
 assert.equal((await send(submit)).status,200);
 const final=JSON.parse(state.get(queue));
 assert.deepEqual(final.reserved,items);assert.deepEqual(final.items,approved);assert.equal(final.until,begin.expires);
 assert.equal(state.get("feeds/emag-bg/archive/1752/partial-865263.json"),archive);
 assert.equal((await send(submit)).status,409);assert.equal(writes,2);
 console.log("PASS");
}
run().catch(e=>{console.error(e);process.exitCode=1});

import {reviewedSnapshot} from "../patches/web/lib/emag/ReviewedSnapshot.ts";
import assert from "node:assert/strict";
const sample={title:"Ароматна свещ Аtmosphera Marco, 620 g",sku:"192701A",ean:"3560232582691",variant:"52108082446603",brand:"atmosphera",category:"Home > Candles",match:"new",qty:0};
const finish=Date.parse("2026-12-31T14:49:00Z")/1000;
const refreshed=reviewedSnapshot(sample,finish);
assert.equal(refreshed.title,"Ароматна свещ Atmosphera Marco, 620 g");
assert.equal(refreshed.qty,0);
for(const k of ["title","sku","ean","variant","brand","category","match"]){
 const changed={...sample,[k]:"other"};
 assert.equal(reviewedSnapshot(changed,finish),changed);
}
assert.equal(reviewedSnapshot(sample,finish+21600),sample);

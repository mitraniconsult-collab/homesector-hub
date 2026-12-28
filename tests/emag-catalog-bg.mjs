import assert from "node:assert/strict";
import {registerHooks} from "node:module";
registerHooks({resolve(specifier,context,next) {
  return next(specifier === "./Categories" ? "./Categories.ts" : specifier,context);
}});
const {attributes}=await import("../patches/web/lib/emag/Characteristics.ts");
const caps=(v)=>attributes("1658",{title:"Сушилник за дрехи 5five, 24 щипки"},"Капацитет на сушене: "+v,{"1658":{allowed:true,fields:[{name:"Капацитет на сушене",id:8051,values:[v]}]}}).ready;
for(const v of ["32 бр.","24 бр.","0 м","24","32 щипки","12 см"])assert.equal(caps(v),false);
assert.equal(caps("15 м"),true);
const floor=(desc)=>attributes("1566",{title:"Възглавница за под atmosphera Flora, 40x40 cm"},desc);
assert.equal(floor("Технически характеристики: Материал: Памук | Цвят: Бежов").ready,true);
assert.equal(floor("Материал: Памук | Материал: Плюш | Цвят: Бежов").ready,false);
assert.equal(floor("Материал: Памук | Цвят: Зелен").ready,false);
assert.equal(attributes("1566",{title:"Пълнеж за декоративна възглавница"},"Материал: Памук | Цвят: Бежов").ready,false);
assert.equal(attributes("1525",{title:"Рафт"},"").ready,false);
assert.equal(floor("Материал: Памук | Плюш | Цвят: Бежов").ready,false);
const bg=(color,desc="",name="Цвят:")=>attributes("3241",{
 title:"Детски стол atmosphera Mini Baya",options:[{name:"Цвят",value:color}]
},desc,{"3241":{allowed:true,fields:[
 {id:5704,name:"Тип продукт:",values:["Детски стол"]},
 {id:5401,name,values:["Бял","Сив"]},
 {id:6372,name:"Материал :",values:["Дърво"]}
]}});
const good=bg("Бял","Материал: Дърво");
assert.equal(good.ready,true);
assert.deepEqual(good.fields.map(f=>[f.id,f.value]),[[5704,"Детски стол"],[5401,"Бял"],[6372,"Дърво"]]);
assert.equal(bg("Бял","Материал: Дърво | Цвят: Сив").ready,false);
assert.equal(bg("Бял:","Материал: Дърво").ready,false);
assert.equal(bg("Бял","Материал: Дърво","Цвят на рамката:").ready,false);
assert.equal(bg("Бял").ready,false);
console.log("19 passed")
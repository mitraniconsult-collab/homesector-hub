import assert from "node:assert/strict";
import {registerHooks} from "node:module";
registerHooks({resolve(specifier,context,next) {
  return next(["./Verified4","./Verified5","./Verified6","./Verified7","./Verified16","./Verified15","./Verified13","./Verified14","./Verified11","./Verified12","./Verified10","./Verified9","./Verified8","./Categories","./FurnitureBG","./TypesBG","./DetailBG"].includes(specifier) ? specifier+".ts" : specifier,context);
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
const fromTitle=(category,id,title,values,description="")=>attributes(category,{title},description,{[category]:{allowed:true,fields:[{id,name:"Тест",values}]}}).ready;
for(const [cat,id,title,value] of [["1569",3157,"Свещ без аромат Olia","Без аромат"],["2086",5704,"Диспенсър за сапун Solis","Дозатор за сапун"],["1567",5704,"Декоративна фигура Linda","Фигурка"],["1611",7266,"Купа за салата Pia","Салата"],["2555",6160,"Кутия за съхранение 5five","Кутия"],["1572",10714,"Ароматни потпури Kili","Потпури"]]){
assert.equal(fromTitle(cat,id,title,[value]),true)
assert.equal(fromTitle(cat,id,title,["друго"]),false)
assert.equal(fromTitle(cat,id,title,[value],"Тест: друго"),false)
}
assert.equal(fromTitle("1569",3157,"Свещ без аромат Olia",["Без аромат","Без мирис"]),false)
assert.equal(fromTitle("1569",3157,"Свещ без аромат Olia",["Без аромат"],"Аромат: ванилия"),false)
console.log("20 additional checks passed")
const fieldCheck=(cat,id,name,values,title,doc="")=>attributes(cat,{title},doc,{[cat]:{allowed:true,fields:[{id,name,values}]}}).fields[0].value;
const cases=[
["1569",3157,"Парфюм:",["Без аромат","без аромат","Без мирис"],"Свещ без аромат Olia","","Без аромат"],
["1569",3157,"Парфюм:",["Без аромат"],"Свещ без аромат Olia","Аромат: Ванилия",""],
["1569",3157,"Парфюм:",["Ароматизиран"],"Ароматна свещ Nina","","Ароматизиран"],
["2556",5704,"Тип продукт:",["Кош за дрехи"],"Кош за пране 5five","","Кош за дрехи"],
["1525",7238,"Брой рафтове:",["3"],"Етажерка с 3 нива","","3"],
["1525",7238,"Брой рафтове:",["3"],"Етажерка с 3 отделения","",""],
["1525",7238,"Брой рафтове:",["3","4"],"Етажерка с 3 нива","Брой нива: 4",""],
["1525",6372,"Материал:",["MDF"],"Рафт, MDF","Материал: MDF E1","MDF"],
["1525",6372,"Материал:",["MDF"],"Рафт, MDF","Материал: Метал",""],
["1538",6780,"Ширина:",["38 cm"],"Маса, Ø38 см","Размери: Ø38 x В. 50 см","38 cm"],
["1538",6780,"Ширина:",["38 cm"],"Маса","Размери: 60 x 38 x 50 см",""],
["1538",6862,"Дължина:",["38 cm"],"Маса","Размери: Д38 x Ш36 x В50 см","38 cm"],
["3499",5464,"Употреба:",["Интериор"],"Изкуствено растение","Само за вътрешна употреба","Интериор"],
["3499",5464,"Употреба:",["Интериор"],"Изкуствено растение","За вътрешна употреба и за градината",""],
["1585",8025,"Размери (см):",["220 x 240"],"Покривало, 220x240 cm","","220 x 240"],
["3514",7961,"Тип цокъл:",["E14","E27"],"Лампа","E14 или E27",""],
["1566",6372,"Материал:",["Памук"],"Възглавница","Състав: калъф – памук","Памук"]
];
for(const row of cases)assert.equal(fieldCheck(...row.slice(0,6)),row[6],row[4]);
console.log("17 catalog checks passed");
const moreCases=[
["3517",6247,"Защитен клас:",["IP65"],"Лампа","Степен на защита: IP65","IP65"],
["3517",6247,"Защитен клас:",["IP65"],"Лампа","Степен на защита: IP44",""],
["1569",3157,"Парфюм:",["Ароматизиран","Жасмин"],"Ароматна свещ Nina","Аромат: Jasmine","Жасмин"],
["1569",3157,"Парфюм:",["Ароматизиран"],"Ароматна свещ Nina","Аромат: Без аромат",""],
["1533",6862,"Дължина:",["40 cm","48 cm"],"Скрин","Размери: Ш. 48 x Д. 40 x В. 118 cm","40 cm"],
["1533",6780,"Ширина:",["40 cm","48 cm"],"Скрин","Размери: 48 x 40 x 118 cm (Ш x Д x В)","48 cm"],
["1538",7037,"Материал конструкция",["Стомана","MDF"],"Маса","Стоманена конструкция и MDF плот","Стомана"],
["1692",6372,"Материал:",["Памук"],"Спално бельо","Изработено от 100% релефен памук","Памук"],
["1692",6372,"Материал:",["Памук"],"Спално бельо","Лице от 100% памук и гръб от полиестер",""],
["1572",10714,"Тип:",["Пръчици"],"Дифузер Haly","Флакон с ароматни пръчици","Пръчици"]
];
for(const row of moreCases)assert.equal(fieldCheck(...row.slice(0,6)),row[6],row[4]);
console.log("10 additional checks passed");
const lid="Капак за тоалетна чиния";
const byCode=(ean,sku,values=[lid],description="",category="3743")=>attributes(category,{title:"Тоалетна седалка 5five Colors, HDF",ean,sku},description,{[category]:{allowed:true,fields:[{id:5704,name:"Тип продукт:",values}]}});
const barcode="3560231191665";
assert.equal(byCode(barcode,"138005X").ready,true);
assert.match(byCode(barcode,"138005X").manufacturer,/^https:\/\/www\.5five\.com\//);
assert.equal(byCode(barcode,"138005W").ready,false);
assert.equal(byCode("0000000000000","138005X").ready,false);
assert.equal(byCode(barcode,"138005X",["Капак"]).ready,false);
assert.equal(byCode(barcode,"138005X",[lid,"Капак"],"Тип продукт: Капак").ready,false);
assert.equal(byCode(barcode,"138005X",[lid],"","1566").ready,false);
console.log("7 manufacturer checks passed");


const {classify:classifyReview}=await import("../patches/web/lib/emag/Categories.ts");
for(const [ean,sku,vendor,category,title,expected] of [
 ["3560231082574", "159872C", "Hesperide", "Swing Chairs", "Люлеещ се стол Hesperide Paopao", "1544"],
 ["3560231224196", "211274", "Hesperide", "Outdoor Furniture Covers", "Защитно покривало Hesperide Hambo за кръгла маса, Диаметър 130 cm", "4325"],
 ["3560231344450", "159872E", "Hesperide", "Swing Chairs", "Люлеещ се стол Hesperide Paopao", "1544"],
 ["3560231344498", "159872F", "Hesperide", "Swing Chairs", "Люлеещ се стол Hesperide Paopao", "1544"],
 ["3560231743697", "186904", "Hesperide", "Outdoor Furniture Covers", "Защитно покривало Hesperide Hambo за кръгла маса", "4325"],
 ["3560231743727", "186905", "Hesperide", "Outdoor Furniture Covers", "Защитно покривало Hesperide Hambo за квадратна маса", "4325"],
 ["3560231743789", "186907", "Hesperide", "Outdoor Furniture Covers", "Защитно покривало Hesperide Hambo за бар маса", "4325"],
 ["3560231743901", "186911", "Hesperide", "Outdoor Furniture Covers", "Защитно покривало Hesperide Hambo за люлка", "4325"],
 ["3560232684517", "159872A", "Hesperide", "Swing Chairs", "Люлеещ се стол Hesperide Paopao", "1544"],
]){
 const item={ean,sku,category,title};
 assert.equal(classifyReview(item,vendor),expected);
 assert.equal(classifyReview({...item,sku:sku+"X"},vendor),"");
 assert.equal(classifyReview({...item,ean:""},vendor),"");
 const value=expected==="1544"?"Люлеещ стол":"Покривало за градински мебели";
 const schema={[expected]:{allowed:true,fields:[{id:5704,name:"Тип продукт:",values:[value]}]}};
 assert.equal(attributes(expected,item,"",schema).fields[0].value,value);
}

// A generic description alone is not evidence for a specific supplier field.
for(const [ean,sku,cat,id,name,label,expected,other] of [
 ["3560237547015","178575Z","4309",6160,"Тип","Чаршаф за единично легло","Без ластик","С ластик"],
 ["3560239280842","138043I","1593",6372,"Материал","Полиестер (шенил)","Полиестер","Памук"],
 ["3560239428749","104047","2555",6160,"Тип","Палетна кутия","С капак","Отворена"],
 ["3560231016999","212952","3493",6160,"Тип","Правостоящо огледало","С рамка","Без рамка"],
 ["3560231358273","223218B","1566",5401,"Цвят","Marron Tonka","Кафяв","Черен"]
]){
 const evaluate=(code,word,values=[expected,other],allowed=true,body="")=>
  attributes(cat,{ean,sku:code,title:"Продукт",options:[{name,value:word}]},body,
    {[cat]:{allowed,fields:[{id,name:name+":",values}]}}).fields[0].value;
 assert.equal(evaluate(sku,label),expected,sku);
 assert.equal(evaluate(sku+"X",label),"");
 assert.equal(evaluate(sku,other),other);
 assert.equal(evaluate(sku,label,[expected,other,label]),label);
 assert.equal(evaluate(sku,label,[other]),"");
 assert.equal(evaluate(sku,label,[expected],false),"");
 assert.equal(evaluate(sku,label,[expected],true,"<details>Друг модел</details>"),"");
}
assert.equal(attributes("1692",{ean:"3560231329006",sku:"223367",title:"Спален комплект"},
 "Материал: район",{"1692":{allowed:true,fields:[{id:6372,name:"Материал:",values:["Памук"]}]}}).fields[0].value,"");
const litresReview=(value,sku="206734")=>attributes("3025",{title:"Чанта",ean:"3560233003973",sku,options:[{name:"Капацитет",value}]},"",{"3025":{allowed:true,fields:[{id:5567,name:"Капацитет",values:["33 l","40 l"]}]}}).fields[0].value;
assert.equal(litresReview("33L"),"33 l");
assert.equal(litresReview("33 л"),"33 l");
assert.equal(litresReview("33L","206734A"),"");
assert.equal(litresReview("40 l"),"40 l");
for(const v of ["33 ml","3.3 l","33 кг","133L","33–40L"])assert.equal(litresReview(v),"");
for(const [ean,sku,cat,id,name,label,expected,other] of [
 ["3560232846687","200146","2086",6372,"Материал","ABS пластмас","ABS","Памук"],
 ["3560231329679","223238","1692",6372,"Материал","Микрофибър (жакард)","Полиестер","Памук"],
 ["3560231318291","223325","1566",5401,"Цвят","Екрю (Ivoire)","Слонова кост","Кафяв"],
 ["3560232595257","189357","147",6372,"Материал","Пресован алуминий","Алуминий","Стомана"]
]){
 const check=(code,value,allowed=true)=>attributes(cat,{title:"Продукт",sku:code,ean,options:[{name,value}]},"",
  {[cat]:{allowed,fields:[{id,name:name+":",values:[expected,other]}]}}).fields[0].value;
 assert.equal(check(sku,label),expected,sku);
 assert.equal(check(sku+"A",label),"");
 assert.equal(check(sku,other),other);
 assert.equal(check(sku,label,false),"");
}
const shelf13=(sku,material)=>attributes("1525",{ean:"3560231047047",sku,title:"Рафт"},
 "Материал: "+material,{"1525":{allowed:true,fields:[{id:6372,name:"Материал:",values:["ПДЧ","MDF"]}]}});
assert.equal(shelf13("212827","меламиново ПДЧ E1").fields[0].value,"ПДЧ");
assert.equal(shelf13("212827","меламиново ПДЧ E1").manufacturer,undefined);
assert.equal(shelf13("212827","MDF").fields[0].value,"MDF");
assert.equal(shelf13("212827X","меламиново ПДЧ E1").fields[0].value,"");
const console15=(sku,value)=>attributes("1540",{ean:"3560231202583",sku,title:"Конзола",options:[{name:"Материал",value}]},"",{"1540":{allowed:true,fields:[{id:6372,name:"Материал:",values:["Дърво","MDF"]}]}}).fields[0].value;
assert.equal(console15("213110","MDF E1 с лакирано покритие висок гланц"),"MDF");
assert.equal(console15("213110A","MDF E1 с лакирано покритие висок гланц"),"");
assert.equal(console15("213110","Дърво"),"Дърво");
const mirror16=(ean,sku)=>attributes("3493",{ean,sku,title:"Огледало"},"",{"3493":{allowed:true,fields:[
 {id:6160,name:"Тип:",values:["С рамка","Без рамка"]},
 {id:8163,name:"Материал:",values:["Стъкло"]}
]}});
assert.deepEqual(mirror16("3560231192587","220229").fields.map(f=>f.value),["С рамка","Стъкло"]);
assert.equal(mirror16("3560231192587","220230").ready,false);

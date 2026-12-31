import assert from "node:assert/strict";
import {classify,categoryLabels} from "../patches/web/lib/emag/Categories.ts";

const cases=[
 ["Hesperide","Outdoor Benches","Градинска пейка Hesperide Greensboro","2991"],
 ["Hesperide","Outdoor Umbrella Bases","Основа за чадър с колелца Hesperide","1543"],
 ["Hesperide","Gazebos","Ламелна беседка Hesperide Evora","1543"],
 ["Hesperide","Gazebos","Навес за автомобил Hespéride Neiria",""],
 ["Hesperide","Outdoor Furniture Covers","Защитно покривало Hesperide Hambo за шезлонг","4325"],
 ["Hesperide","Outdoor Furniture Covers","Защитно покривало Hesperide Hambo за прав чадър",""],
 ["Hesperide","Pergolas","Пергола бар Hesperide Evora 3 м",""],
 ["Hesperide","Sunshades","Слънцезащитно платно Hesperide Elyora, 4x3 m","1543"],
 ["5five","Jewelry Boxes","Кутия за бижута 5five Selena","1567"],
 ["atmosphera","Jewelry Boxes","Кутия за бижута 5five Selena",""],
 ["5five","Jewelry Boxes","Кутия с 20 ластика за коса 5five",""],
 ["5five","Home Fragrances","Кутия за бижута 5five Selena",""],
 ["atmosphera","Home Fragrances","Етерично масло atmosphera Lina, 10 ml","1572"],
 ["atmosphera","Home Fragrances","Ароматна кутия atmosphera Paola",""],
 ["5five","Utility Hooks","Комплект 4 куки 5five, Метал","3426"],
 ["5five","Utility Hooks","Комплект 4 куки 5fiveX",""],
 ["Secret de Gourmet","Wine Glasses","Чаша за вино Secret de Gourmet Lea, 23 cl","1622"],
 ["Secret de Gourmet","Wine Glasses","Чаша за вино Secret de Gourmet Lea, Полипропилен",""],
 ["Feeric","Advent Calendars","Адвент календар Feeric","3483"],
 ["Feeric","Figurines","Костюм на Дядо Коледа Feeric",""],
 ["atmosphera","Flameless Candles","LED свещ atmosphera Crysta",""],
 ["5five","Drying Racks","Сушилник за дрехи 5five","1658"]
];
for(const [vendor,leaf,title,id] of cases){
 assert.equal(classify({title,category:"Root > "+leaf},vendor),id,title);
 if(id)assert.ok(categoryLabels[id]);
}

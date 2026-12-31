import {classify,categoryLabels} from "../patches/web/lib/emag/Categories.ts";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const worker=readFileSync("patches/worker/emag_live.py","utf8");
const supported=worker.match(/BG_CATEGORIES = "([0-9 ]+)"/)[1].split(" ");
assert.deepEqual(new Set(Object.keys(categoryLabels)),new Set(supported));
for(const [leaf,title,id] of [
 ["Coffee & Tea Cups","Чаша за еспресо Secret de Gourmet, 80 ml","1619"],
 ["Drinkware","Чаша 5five, Полипропилен, 350 мл",""],
 ["Placemats","Подложка за хранене atmosphera","1599"],
 ["Fitted Sheets","Долен чаршаф с ластик atmosphera","4309"],
 ["Outdoor Dining Chairs","Столче за хранене Hesperide Skyla",""],
 ["Loveseat Sofas","Диван с, Алуминий",""],
 ["Outdoor Furniture Sets","Градински комплект Hesperide LUZANE","1542"],
 ["Outdoor Furniture Sets","Калъф за стол",""],
 ["Serving Bowls","Декоративна купичка за дребни предмети atmosphera Whisky",""],
 ["Coffee Tables","Масичка за кафе Hesperide Saona","1545"],
 ["Folding Chairs","Сгъваем къмпинг стол 5five",""],
 ["Seasonal & Holiday Decorations","Коледни топки Feeric","3480"],
 ["Table Lamps","Настолна LED лампа atmosphera","3514"],
 ["Bedside Lamps","Нощна лампа за деца atmosphera","3417"],
 ["Placemats","Сгъваем стол 5five",""]
])assert.equal(classify({category:"Home > "+leaf,title},""),id,title);
console.log("Passed extended category and worker consistency tests");

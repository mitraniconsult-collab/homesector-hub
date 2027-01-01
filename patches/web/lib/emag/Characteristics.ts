import {reviewedLabels} from "./ReviewedLabels";
import {verified16} from "./Verified16";
import {verified15} from "./Verified15";
import {verified13} from "./Verified13";
import {verified14} from "./Verified14";
import {verified11} from "./Verified11";
import {verified12} from "./Verified12";
import {verified10} from "./Verified10";
import {verified9} from "./Verified9";
import {verified8} from "./Verified8";
import {verified7} from "./Verified7";
import {verified6} from "./Verified6";
import {verified5} from "./Verified5";
import {verified4} from "./Verified4";
import {furnitureBG,furnitureAlias} from "./FurnitureBG";
import {typesBG} from "./TypesBG";
import {detailBG,detailAlias} from "./DetailBG";
import {categoryLabels} from "./Categories";

export type Field={id:number;name:string;values:string[]};
export type Schema={allowed:boolean;fields:Field[]};
export type Schemas=Record<string,Schema>;
type Product={title:string;ean?:string;sku?:string;category?:string;options?:{name:string;value:string}[]};
export type Result={manufacturer?:string;source:string;facts:Record<string,string[]>;fields:(Omit<Field,"values">&{value:string;selected:string[]})[];ready:boolean};
const field=(id:number,name:string,values:string[]):Field=>({id,name,values});
// Subsets verified in the BG editor. Never substitute a different value when absent.
const local:Schemas={
 "3493":{allowed:true,fields:[
  field(8163,"Тип огледало",["Стъкло","Акрилно стъкло","Кристално","Опушено","Плексиглас","Sable"]),
  field(7219,"Тип монтиране",["За стена","Под","Преносимо"]),
  field(6160,"Тип",["С рамка","Без рамка"])]},
 "1566":{allowed:true,fields:[
  field(5704,"Тип продукт",["Декоративна възглавница","Възглавница за стол","Възглавница за под","Комплект","Класическа възглавница"]),
  field(6372,"Материал",["Кадифе","Плат","Плюш","Жакард","Лен","Велур","Вълна","Вискоза","Юта","Полиестер","Памук"]),
  field(5401,"Цвят",["Cлонова кост","Бежов"])]}
};
const norm=(s:string)=>s.normalize("NFC").toLowerCase().replace(/^cлонова/,"слонова").replace(/\s+/g," ").trim();
// BG category/read returns display labels such as "Цвят:". Keep values and API IDs intact.
const fieldKey=(label:string)=>norm(label).replace(/\s*[:：]$/u,"");
const colors="Бял Черен Сив Бежов Зелен Син Розов Червен Оранжев Кафяв Златист Сребрист Жълт Прозрачен Натурален".split(" ").concat("Слонова кост");
const materials="Стъкло Метал Дърво Бамбук MDF Керамика Порцелан Пластмаса Памук Полиестер Жакард Кадифе Лен Ратан Юта Силикон".split(" ").concat("Неръждаема стомана","Мангово дърво");
// Specifications checked 2026-12-30. Bind to the exact variant and BG schema.
// Never use a similar model or a shared product title as an identity key.
// Only manufacturer pages populate url. EAN-matched retail references stay in comments.
const specifications:Record<string,{sku:string;category:string;url?:string;fields:Record<number,string>}>={
 "3560231528409":{"sku":"174277","category":"1566","url":"https://www.atmosphera.com/en/p/children-s-cushion--bear--41052.html","fields":{"5401":"Кафяв","5704":"Декоративна възглавница","6372":"Полиестер"}},
 "3560237548487":{"sku":"178930","category":"3513","url":"https://www.atmosphera.com/fr/p/lampadaire-arc--cuba--13007.html","fields":{"7551":"Дърво","7961":"E27"}},
 "3560237587998":{"sku":"179077","category":"1533","url":"https://www.atmosphera.com/es/p/aparador-de-1-puerta--danik--24884.html","fields":{"6372":"MDF","6780":"94 cm","6862":"40 cm"}},
 "3560232579578":{"sku":"190694","category":"3510","url":"https://www.atmosphera.com/en/p/pendant-light--sea-view--63356.html","fields":{"7551":"Стомана"}},
 "3560232687396":{"sku":"197712","category":"1538","url":"https://www.atmosphera.com/fr/p/table-basse--cabras--84083.html","fields":{"7037":"Дърво"}},
 "3560239221661":{"sku":"130613","category":"343","url":"https://www.atmosphera.com/fr/p/pele-mele--gael--2165.html","fields":{"5401":"Бял"}},
 // EAN: https://www.decorationbrands.fr/porte-manteau-enfant-nuage-blanc-h135cm-3560233815309.html
 "3560233815309":{"sku":"174059","category":"2557","fields":{"4613":"Палто","5704":"Стойка за дрехи"}},
 // EAN: https://www.e.leclerc/fp/bibliotheque-maison-coffre-a-roulettes-atmosphera-blanc-3560237549125?offerId=237662684
 "3560237549125":{"sku":"174134","category":"3241","fields":{"5401":"Бял","5704":"Библиотека","6372":"MDF"}},
 "3560237593470":{"sku":"181466","category":"3499","url":"https://www.atmosphera.com/fr/p/olivier-artificiel-14654.html","fields":{"5464":"Интериор"}},
 "3560231102784":{"sku":"190176","category":"3426","url":"https://www.5five.com/fr/p/organiseur-l-40-7-cm-beige-4795.html","fields":{"6372":"Полипропилен"}},
 // EAN: https://www.auchan.fr/atmosphera-kids-bureau-enfant-galip-87cm-blanc/pr-573c0362-0b08-4f3b-9c0b-46068d9a2d35
 "3560232659027":{"sku":"195866","category":"3241","fields":{"5401":"Бял"}},
 "3560232687358":{"sku":"197711","category":"1523","url":"https://www.atmosphera.com/es/p/armario-de-2-puertas--tiria--67339.html","fields":{"5401":"Натурален"}},
 // EAN: https://www.castorama.fr/mkp/agnolia-artificielle-h76cm-vert-atmosphera/3560232735356_CAFR.prd
 "3560232735356":{"sku":"198159","category":"3499","fields":{"5464":"Интериор"}},
 // EAN: https://www.decorationbrands.com/set-of-4-karen-ivory-white-organic-coat-hooks-l7-10cm-3560232840500.html
 "3560232840500":{"sku":"203550","category":"2557","fields":{"4613":"Палто"}},
 // EAN: https://www.e.leclerc/fp/applique-murale-a-led-champignon-23cm-multicolore-3560232853357
 "3560232853357":{"sku":"203714","category":"3417","fields":{"6940":"Стена"}},
 // EAN: https://mochilasmaterialbebe.es/producto/cojin-cactus-de-atmosphera/
 "3560232995873":{"sku":"205821","category":"1566","fields":{"5704":"Декоративна възглавница"}},
 // EAN: https://www.auchan.fr/atmosphera-kids-coussin-deco-coeur-ava-38x38cm-rose/pr-2bdb07cb-2f54-4d45-bacc-93834b79f6c9
 "3560232997259":{"sku":"205860","category":"1566","fields":{"5401":"Розов"}},
 "3560231110888":{"sku":"213229","category":"1647","url":"https://www.5five.com/fr/p/brosse-a-recurer-l-14-5-cm-beige-5057.html","fields":{"6556":"Четка за почистване"}},
 // EAN: https://www.castorama.fr/mkp/miroir-mur-cuir-rond-bam-d38-5five/3560231117658_CAFR.prd
 "3560231117658":{"sku":"213300","category":"3493","fields":{"8163":"Стъкло"}},
 "3560233009401":{"sku":"155614A","category":"1565","url":"https://www.atmosphera.com/fr/p/vase-cylindre--sao--92493.html","fields":{"5401":"Кафяв"}},
 "3560232853814":{"sku":"174323C","category":"3241","url":"https://www.atmosphera.com/fr/p/fauteuil--basile--87777.html","fields":{"6372":"Полиестер"}},
 // EAN: https://www.e.leclerc/fp/desserte-salle-de-bain-3-niveaux-colorama-75cm-bleu-3560231191481?offerId=240804167
 "3560231191481":{"sku":"174762X","category":"3426","fields":{"6372":"MDF"}},
 // EAN: https://edaxo.ro/product-rum-111840-Carucior-de-bucatarie-cu-3-niveluri-40-x-15-x-75-cm-verde.html
 "3560231191429":{"sku":"174762V","category":"3426","fields":{"6372":"MDF"}},
 // EAN: https://www.e.leclerc/fp/lot-de-4-verres-bas-ayla-35cl-rose-3560231175863?offerId=221985603
 "3560231175863":{"sku":"213949A","category":"1622","fields":{"5704":"Чаша без краче"}},
 // EAN: https://edaxo.ro/product-rum-87838-Perie-de-toaleta-intr-un-recipient-din-plastic-inchis-9-6-x-35-cm.html
 "8430852909992":{"sku":"8430852909992","category":"2086","fields":{"6372":"Пластмаса"}},
 // EAN: https://www.manomano.fr/p/pouf-coffre-bouclette-kaydi-blanc-d35cm-atmosphera-createur-dinterieur-84586137
 "3560232859724":{"sku":"202255A","category":"4324","fields":{"6372":"Полиестер"}},
 // EAN: https://www.e.leclerc/fp/pot-a-cotons-en-verre-solis-11cm-ambre-3560231056551?offerId=220631099
 "3560231056551":{"sku":"214703A","category":"2086","fields":{"5704":"Съд за баня"}},
 // EAN: https://www.decorationbrands.com/mix-n-modul-1-shelf-natural-wood-effect-3560239679141.html
 "3560239679141":{"sku":"138966","category":"1525","fields":{"7238":"1"}},
 // EAN: https://www.decorationbrands.com/mix-n-modul-2-shelves-natural-wood-effect-3560239679189.html
 "3560239679189":{"sku":"138967","category":"1525","fields":{"7238":"2"}},
 // EAN: https://www.decorationbrands.com/mix-n-modul-9-shelves-natural-oak-effect-3560239679226.html
 "3560239679226":{"sku":"138971","category":"1525","fields":{"7238":"9"}},
 // EAN: https://www.decorationbrands.com/mix-n-modul-8-shelves-natural-oak-effect-3560238664919.html
 "3560238664919":{"sku":"160478","category":"1525","fields":{"7238":"8"}},
 // EAN: https://www.decorationbrands.com/mix-n-modul-indus-6-shelves-dark-wood-effect-3560233823649.html
 "3560233823649":{"sku":"167864","category":"1525","fields":{"7238":"6"}},
 // EAN: https://www.brw.pl/regal-wysoki-z-4-polkami-kali-naturalny%2C86339
 "3560237551548":{"sku":"173686","category":"1525","fields":{"7238":"4"}},
 // EAN: https://www.e.leclerc/fp/desserte-de-rangement-avec-portes-aliaj-3560232575655?offerId=85838818
 "3560232575655":{"sku":"189642","category":"3426","fields":{"6372":"ПДЧ"}},
 // EAN: https://www.castorama.fr/etagere-de-salle-de-bain-bambou-avec-panier-a-linge-five-simply-smart-tidy-box/3560233019561_CAFR.prd
 "3560233019561":{"sku":"204938","category":"1525","fields":{"7238":"2"}},
 // EAN: https://www.castorama.fr/etagere-de-salle-de-bain-bambou-avec-panier-a-linge-double-compartiments-five-simply-smart-tidy-box/3560233019622_CAFR.prd
 "3560233019622":{"sku":"204939","category":"1525","fields":{"7238":"2"}},
 // EAN: https://www.brw.pl/regal-wysoki-z-4-polkami-kali-szary%2C86331
 "3560237551555":{"sku":"173686A","category":"1525","fields":{"7238":"4"}},
 // EAN: https://www.brw.pl/regal-wysoki-z-4-polkami-kali-bialy%2C86330
 "3560237551609":{"sku":"173686C","category":"1525","fields":{"7238":"4"}},
 // EAN: https://www.decorationbrands.com/lilou-cushion-aegean-blue-45x45cm-3560231091408.html
 "3560231091408":{"sku":"146200I","category":"1566","fields":{"5401":"Син"}},
 // EAN: https://www.e.leclerc/fp/coussin-dehoussable-ivoire-pompons-gris-ardoise-30-x-50-cm-3560237581323?offerId=3052449
 "3560237581323":{"sku":"181025L","category":"1566","fields":{"5401":"Сив"}},
 "3560232745560":{"sku":"202230","category":"4324","url":"https://www.atmosphera.com/en/p/wooden-bench-85847.html","fields":{"6372":"Дърво","6779":"31 cm","6862":"70 cm"}},
 "3560232863677":{"sku":"204221","category":"3499","url":"https://www.atmosphera.com/it/p/fascio-di-grano--james--90766.html","fields":{"5464":"Интериор"}},
 "3560233534453":{"sku":"207334","category":"2997","url":"https://www.atmosphera.com/it/p/sedia-da-pranzo--visoca--95277.html","fields":{"6160":"Тапициран","6876":"57 cm","7094":"Стомана"}},
 "3560231318147":{"sku":"221529","category":"1658","url":"https://www.5five.com/fr/p/etendoir-a-linge-pont-33-m-d-etendage-noir-6192.html","fields":{"7219":"Самостоящ","8051":"33 м"}},
 "3560232978531":{"sku":"204510B","category":"4311","url":"https://www.atmosphera.com/fr/p/housse-de-coussin--jeni--chenille-87810.html","fields":{"5401":"Каки","7130":"1"}},
 "3560231124700":{"sku":"215343A","category":"4311","url":"https://www.atmosphera.com/fr/p/housse-de-coussin-d-exterieur--tileo--106933.html","fields":{"5401":"Тъмнозелен","7130":"1"}},
 "3560238658543":{"sku":"103850N2","category":"1566","url":"https://www.atmosphera.com/fr/p/coussin-dehoussable-coton-9256.html","fields":{"6372":"Памук"}},
 "3560238658123":{"sku":"164043R","category":"1566","url":"https://www.atmosphera.com/fr/p/coussin-losanges-flanelle-9775.html","fields":{"6372":"Полиестер"}},
 "3560232593611":{"sku":"194619D","category":"2997","url":"https://www.atmosphera.com/en/p/bar-stool--otac--63375.html","fields":{"6876":"47 cm"}},
 "3560231105488":{"sku":"207390C","category":"2997","url":"https://www.atmosphera.com/fr/p/lot-de-2-tabourets-de-bar--ilsa--97897.html","fields":{"6876":"41.5 cm","7094":"Полипропилен"}},
 "3560231352615":{"sku":"197799E","category":"1538","url":"https://www.atmosphera.com/fr/p/table-d-appoint--jaya--114287.html","fields":{"7037":"Стомана"}},
 "3560238705162":{"sku":"166596C","category":"3688","url":"https://www.atmosphera.com/en/p/armchair--solaro--43369.html","fields":{"6862":"74 cm"}},
 "3560232982798":{"sku":"166596H","category":"3688","url":"https://www.atmosphera.com/fr/p/fauteuil--solaro--87775.html","fields":{"6862":"74 cm"}},
 "3560231149086":{"sku":"214214A","category":"3688","url":"https://www.atmosphera.com/de/p/sessel--aera--111425.html","fields":{"6862":"57 cm"}},
 "3560232982873":{"sku":"179150C","category":"3688","url":"https://www.atmosphera.com/en/p/armchair--chiara--90112.html","fields":{"6862":"62.5 cm"}},
 "3560232719721":{"sku":"197625B","category":"3493","url":"https://www.atmosphera.com/fr/p/miroir--selena--64555.html","fields":{"6160":"С рамка","7219":"За стена","8163":"Стъкло"}},
 "3560232969980":{"sku":"197857A","category":"1533","url":"https://www.atmosphera.com/es/p/comoda--mohea--88647.html","fields":{"6779":"113 cm","6780":"45 cm","6862":"39 cm"}},
 "3560237556185":{"sku":"114516B","category":"3023","url":"https://www.atmosphera.com/en/p/bedside-table--chrysa--40239.html","fields":{"6372":"MDF"}},
 "3560234538061":{"sku":"156911A","category":"4324","url":"https://www.atmosphera.com/fr/p/pouf-pliant-double--tess--5243.html","fields":{"6372":"MDF","6779":"38 cm","6862":"76 cm"}},
 "3560231081270":{"sku":"207345A","category":"3688","url":"https://www.atmosphera.com/en/p/sleeper-chair--elois--100159.html","fields":{"6862":"85 cm"}},
 "3560231109707":{"sku":"206059A","category":"1538","url":"https://www.atmosphera.com/fr/p/table-basse--hecate--97793.html","fields":{"6780":"60 cm","7037":"Стомана"}},
 "3560231002688":{"sku":"210898F","category":"4324","url":"https://www.hesperide.com/en/p/round-garden-pouf-obbae-graphite-97834.html","fields":{"6372":"Метал","6779":"38 cm"}},
 "3560238695883":{"sku":"158805","category":"3241","url":"https://www.atmosphera.com/fr/p/coffre-a-jouets-et-bibliotheque-enfant-12403.html","fields":{"5401":"Бял"}},
 "3560231624828":{"sku":"188252","category":"3241","url":"https://www.atmosphera.com/it/p/poltrona-per-bambini--leo--78761.html","fields":{"5401":"Бежов"}},
 "3560231651213":{"sku":"189602","category":"3613","url":"https://www.5five.com/fr/p/egouttoir-extensible-12-assiettes-gris-2591.html","fields":{"6372":"Инокс"}},
 "3560231103019":{"sku":"190188","category":"3426","url":"https://www.5five.com/fr/p/organiseur-l-38-6-cm-beige-4803.html","fields":{"6372":"Полипропилен"}},
 "3560232595790":{"sku":"192921","category":"4324","url":"https://www.atmosphera.com/fr/p/pouf-pliant--double--ezzio--61356.html","fields":{"6372":"MDF","6779":"38 cm","6862":"76 cm"}},
 "3560233000477":{"sku":"193605","category":"1533","url":"https://www.5five.com/fr/p/chiffonier-5-tiroirs-effet-bois-naturel-4561.html","fields":{"6372":"ПДЧ"}},
 "3560233530578":{"sku":"193642","category":"1525","url":"https://www.5five.com/fr/p/etagere-4-niveaux-beige-4263.html","fields":{"6372":"MDF"}},
 "3560232659102":{"sku":"195873","category":"3241","url":"https://www.atmosphera.com/en/p/folding-chair--fox--65618.html","fields":{"5401":"Бял","6372":"Стомана"}},
 "3560232694615":{"sku":"195918","category":"3241","url":"https://www.atmosphera.com/fr/p/meuble-rangement-enfant--iduna--84187.html","fields":{"5401":"Многоцветен","5704":"Органайзер","6372":"MDF"}},
 // Shelf count: https://www.e.leclerc/fp/etagere-3-cases-mix-n-match-3560231047085?offerId=190322457
 "3560231047085":{"sku":"212829","category":"1525","url":"https://www.5five.com/fr/p/etagere-rectangulaire-2-porte-s--5470.html","fields":{"6372":"ПДЧ","7238":"3"}},
 "3560231057541":{"sku":"214107","category":"3499","url":"https://www.atmosphera.com/en/p/artificial-flower-in-pot--asia--110334.html","fields":{"5464":"Интериор"}},
 "3560231043285":{"sku":"214226","category":"4324","url":"https://www.atmosphera.com/en/p/pouf--jaiko--110459.html","fields":{"6372":"MDF","6779":"38 cm","6862":"76 cm"}},
 "3560231150556":{"sku":"215582","category":"3493","url":"https://www.atmosphera.com/en/p/mirror--lucas--110239.html","fields":{"7219":"За стена"}},
 "3560232959660":{"sku":"174318A","category":"3241","url":"https://www.atmosphera.com/en/p/children-s-table--gentleness--90421.html","fields":{"5401":"Бежов"}},
 "3560238609866":{"sku":"174318D","category":"3241","url":"https://www.atmosphera.com/en/p/children-s-side-table--softness--99987.html","fields":{"5401":"Бял"}},
 "3560232705540":{"sku":"197333C","category":"4324","url":"https://www.atmosphera.com/en/p/double-folding-pouf--lilou--66148.html","fields":{"6779":"38 cm","6862":"76 cm"}},
 "3560238470381":{"sku":"100187","category":"1521","url":"https://www.5five.com/fr/p/dessertes-2-niveaux-blanc-1231.html","fields":{"5401":"Бял","6372":"MDF"}},
 "3560238334065":{"sku":"157099","category":"3761","url":"https://www.atmosphera.com/en/p/screen--dream--41476.html","fields":{"8902":"Бамбук"}},
 "3560234681101":{"sku":"171144","category":"1544","url":"https://www.hesperide.com/en/p/set-of-2-garden-armchairs-oriengo-anthracite---graphite-84734.html","fields":{"6780":"56 cm","6862":"62 cm","7037":"Алуминий"}},
 "3560237546506":{"sku":"173678","category":"1523","url":"https://www.5five.com/fr/p/meuble-tv-effet-chene-naturel-noir-521.html","fields":{"6372":"ПДЧ"}},
 "3560238601075":{"sku":"190144","category":"1521","url":"https://www.5five.com/fr/p/desserte-l-40-cm-marron-4783.html","fields":{"5401":"Кафяв","6372":"Дърво"}},
 "3560231103088":{"sku":"190191","category":"1521","url":"https://www.5five.com/fr/p/desserte-l-34-5-cm-blanc-4806.html","fields":{"5401":"Бял","6372":"MDF"}},
 "3560232859762":{"sku":"204611","category":"146","url":"https://www.5five.com/fr/p/2-poeles-aluminium-24-28-cm-4232.html","fields":{"8387":"Всичко"}},
 "3560233562210":{"sku":"205969","category":"366","url":"https://www.atmosphera.com/fr/p/applique-murale-plafonnier--adelia---97910.html","fields":{"7551":"Стомана"}},
 "3560233513335":{"sku":"206013","category":"3761","url":"https://www.atmosphera.com/fr/p/paravent--kalel--92226.html","fields":{"8902":"Плат"}},
 "3560238616963":{"sku":"206070","category":"1523","url":"https://www.atmosphera.com/es/p/mueble-de-tv-4-puertas-2-estantes--wany--98940.html","fields":{"5401":"Кафяв"}},
 "3560231008956":{"sku":"210534","category":"1544","url":"https://www.hesperide.com/en/p/set-of-4-folding-garden-chairs-essentia-hazelnut---coffee-98093.html","fields":{"6780":"45 cm","6862":"57 cm","7037":"Метал"}},
 "3560231046842":{"sku":"212817","category":"1521","url":"https://www.5five.com/fr/p/desserte-76x39-5x85-cm-blanc-5507.html","fields":{"6372":"ПДЧ"}},
 "3560233007988":{"sku":"189991B","category":"1521","url":"https://www.5five.com/fr/p/resserre-extensible-4-niveaux-blanc-3997.html","fields":{"6372":"Пластмаса"}},
 "3560233007865":{"sku":"189990A","category":"1521","url":"https://www.5five.com/fr/p/resserre-avec-paniers-4-niveaux-noir-4000.html","fields":{"6372":"Пластмаса"}},
 "3560233007902":{"sku":"189990B","category":"1521","url":"https://www.5five.com/fr/p/resserre-avec-paniers-4-niveaux-blanc-3999.html","fields":{"6372":"Пластмаса"}},
 "3560231162535":{"sku":"210395B","category":"366","url":"https://www.atmosphera.com/fr/p/applique--lotta--107070.html","fields":{"5704":"Аплик","7551":"Керамика"}},
 "3560231227326":{"sku":"213123B","category":"3761","url":"https://www.atmosphera.com/fr/p/paravent--colva--114399.html","fields":{"8902":"Дърво"}},
 "3560232573415":{"sku":"174246B","category":"1196","url":"https://www.atmosphera.com/fr/p/tipi-enfant--wapi--61519.html","fields":{"6779":"160 cm","6780":"120 cm","6862":"120 cm"}},
 "3560231139902":{"sku":"171144F","category":"1544","url":"https://www.hesperide.com/it/p/set-di-2-poltrone-da-giardino-oriengo-macchiato---caffe-98894.html","fields":{"6780":"56 cm","6862":"62 cm","7037":"Алуминий"}},
 "3560231010577":{"sku":"159884S","category":"1544","url":"https://www.hesperide.com/en/p/stackable-garden-sun-lounger-bonao-linen---mahogany-brown-97951.html","fields":{"6780":"64 cm","7037":"Алуминий"}},
 "3560231121945":{"sku":"210882A","category":"1545","url":"https://www.hesperide.com/en/p/round-garden-side-table-alturio-black-97695.html","fields":{"6780":"35 cm","6862":"35 cm"}},
 "3560233514639":{"sku":"209021","category":"4309","url":"https://www.atmosphera.com/fr/p/drap-housse--priscia--92099.html","fields":{"6372":"Полиестер","7802":"140 x 190"}},
 "3560238645031":{"sku":"212416","category":"1585","url":"https://www.atmosphera.com/fr/p/edredon--arka--98625.html","fields":{"6372":"Полиестер"}},
 "3560231046866":{"sku":"212818","category":"1521","url":"https://www.5five.com/fr/p/buffet-de-cuisine-rectangulaire-4-portes-etageres-5508.html","fields":{"5216":"1 x Шкаф","5704":"Бюфет","6372":"ПДЧ"}},
 "3560231106775":{"sku":"212928","category":"343","url":"https://www.atmosphera.com/fr/p/cadre-photo--anaya--98596.html","fields":{"5401":"Бежов","6113":"За стена","6372":"Полистирен"}},
 "3560231036256":{"sku":"213815","category":"343","url":"https://www.atmosphera.com/en/p/photo-frame--sien--109808.html","fields":{"5401":"Кафяв","6113":"За бюро","6372":"Ратан"}},
 "3560231187040":{"sku":"219602","category":"3493","url":"https://www.atmosphera.com/es/p/espejo--homy--116712.html","fields":{"8163":"Стъкло","6160":"С рамка"}},
 "3560233814562":{"sku":"174004B","category":"3417","url":"https://www.atmosphera.com/fr/p/lampe-a-poser-enfant-ourson--toxey--14560.html","fields":{"6940":"Нощно шкафче"}},
 "3560238560235":{"sku":"116052","category":"1565","url":"https://www.atmosphera.com/fr/p/vase-cylindre-verre-176.html","fields":{"5401":"Прозрачен","6372":"Стъкло"}},
 // Shelf count: https://www.manomano.fr/p/etagere-4-cases-mix-n-modul-five-15308289?model_id=8541942
 "3560238939093":{"sku":"138908","category":"1525","url":"https://www.5five.com/fr/p/etagere-4-cases-effet-chene-naturel-376.html","fields":{"6372":"ПДЧ","7238":"4"}},
 "3560238909003":{"sku":"139578","category":"1544","url":"https://www.hesperide.com/fr/p/transat-suspendu-majorque-ardoise-70550.html","fields":{"6780":"112 cm","6862":"196 cm","7037":"Стомана"}},
 "3560238902813":{"sku":"139772","category":"1545","url":"https://www.hesperide.com/en/p/square-extendable-garden-table-piazza-graphite-83868.html","fields":{"6780":"90 cm","6862":"90 cm","7094":"Алуминий","8489":"Разтегателна"}},
 // Shelf count: https://www.decorationbrands.com/mix-n-modul-natural-oak-effect-3-shelves-with-doors-3560231537647.html
 "3560231537647":{"sku":"181271","category":"1525","url":"https://www.5five.com/fr/p/etagere-3-cases-avec-portes-effet-chene-naturel-357.html","fields":{"6372":"ПДЧ","7238":"3"}},
 "3560231627867":{"sku":"181324","category":"1533","url":"https://www.5five.com/fr/p/caisson-6-tiroirs-effet-bois-naturel-2471.html","fields":{"6372":"ПДЧ"}},
 "3560231553562":{"sku":"185858","category":"343","url":"https://www.atmosphera.com/fr/p/pele-mele--mia--15559.html","fields":{"5401":"Бежов","6113":"За стена"}},
 "3560232569791":{"sku":"189564","category":"3596","url":"https://www.5five.com/fr/p/bocal-verre-couvercle-contour-acier-2l-3001.html","fields":{"5704":"Буркан","6372":"Стъкло"}},
 "3560233011428":{"sku":"190053","category":"3633","url":"https://www.5five.com/fr/p/planche-a-decouper-l-40-cm-4777.html","fields":{"6372":"Дърво","7641":"Правоъгълна"}},
 "3560231058722":{"sku":"190268","category":"3615","url":"https://www.5five.com/fr/p/range-couverts-48-5x34x6-cm-beige-5185.html","fields":{"5704":"Тава за прибори","6372":"Полипропилен"}},
 "3560232560231":{"sku":"193219","category":"1549","url":"https://www.atmosphera.com/fr/p/toile--tida--61542.html","fields":{"6113":"С рамка"}},
 "3560232679292":{"sku":"193517","category":"1525","url":"https://www.5five.com/fr/p/etagere-2-cases-1-porte-effet-chene-naturel-3367.html","fields":{"6372":"ПДЧ"}},
 "3560232954351":{"sku":"193586","category":"1525","url":"https://www.5five.com/fr/p/etagere-3-niveaux-metal-et-bois-beige-4253.html","fields":{"6372":"Стомана"}},
 "3560233546890":{"sku":"193645","category":"1538","url":"https://www.5five.com/fr/p/table-pliante-renforcee-beige-4609.html","fields":{"7037":"Стомана"}},
 "3560233547019":{"sku":"193651","category":"1525","url":"https://www.5five.com/fr/p/etagere-3-cases-effet-bois-et-noir-4264.html","fields":{"6372":"ПДЧ"}},
 "3560233547033":{"sku":"193652","category":"1525","url":"https://www.5five.com/fr/p/etagere-6-cases-effet-bois-et-noir-4265.html","fields":{"6372":"ПДЧ"}},
 "3560232572876":{"sku":"193931","category":"3426","url":"https://www.atmosphera.com/fr/p/set-de-3-cagettes-enfant--jungle--61378.html","fields":{"6372":"MDF"}},
 "3560232635809":{"sku":"195079","category":"3426","url":"https://www.atmosphera.com/fr/p/panier-a-suspendre--cora--64973.html","fields":{"6372":"Слама","10714":"Кошница за съхранение"}},
 "3560232852152":{"sku":"197857","category":"1533","url":"https://www.atmosphera.com/fr/p/chiffonnier--mohea--106998.html","fields":{"6372":"MDF","6779":"113 cm","6780":"45 cm","6862":"39 cm"}},
 "3560232959943":{"sku":"203587","category":"3493","url":"https://www.atmosphera.com/fr/p/miroir-rond--kim--87890.html","fields":{"6160":"С рамка","8163":"Стъкло"}},
 "3560232963599":{"sku":"205674","category":"1549","url":"https://www.atmosphera.com/fr/p/toile-imprimee-encadree--elin--88126.html","fields":{"6113":"С рамка"}},
 "3560238616949":{"sku":"206069","category":"1533","url":"https://www.atmosphera.com/en/p/buffet-2-doors-1-shelf--wany--100212.html","fields":{"6779":"85 cm","6780":"80 cm","6862":"40 cm"}},
 "3560238619155":{"sku":"206074","category":"1540","url":"https://www.atmosphera.com/fr/p/console--anaya--97957.html","fields":{"6372":"MDF"}},
 "3560233537737":{"sku":"206764","category":"1652","url":"https://www.5five.com/fr/p/poubelle-pedale-45-l-gris-4897.html","fields":{"6779":"70 cm","8071":"Педал"}},
 "3560233588852":{"sku":"210302","category":"3510","url":"https://www.atmosphera.com/fr/p/suspension--adelia--97976.html","fields":{"7551":"Стомана","7961":"E27"}},
 "3560231101138":{"sku":"210453","category":"1549","url":"https://www.atmosphera.com/en/p/3d-canvas--ziad--100523.html","fields":{"6113":"С рамка","6516":"3D"}},
 "3560231101237":{"sku":"210457","category":"1549","url":"https://www.atmosphera.com/fr/p/toile-3d--catalina--98352.html","fields":{"6113":"С рамка","6516":"3D"}},
 "3560231101640":{"sku":"210474","category":"1549","url":"https://www.atmosphera.com/fr/p/toile-3d--kailani--98020.html","fields":{"6113":"С рамка","6516":"3D"}},
 "3560231046668":{"sku":"212808","category":"1533","url":"https://www.5five.com/fr/p/commode-6-tiroirs-effet-bois-5467.html","fields":{"6372":"ПДЧ"}},
 "3560231046767":{"sku":"212813","category":"1538","url":"https://www.5five.com/fr/p/table-4-places-blanc-5342.html","fields":{"6780":"80 cm","7037":"ПДЧ"}},
 "3560231064129":{"sku":"212859","category":"1525","url":"https://www.5five.com/fr/p/desserte-49-6x15x78-cm-marron-5493.html","fields":{"6372":"ПДЧ"}},
 "3560231126865":{"sku":"212878","category":"1540","url":"https://www.5five.com/fr/p/console-2-tiroirs-noir-5495.html","fields":{"6779":"80 cm","6780":"30 cm"}},
 "3560231016975":{"sku":"212951","category":"3493","url":"https://www.atmosphera.com/fr/p/miroir-mural--brooke--98744.html","fields":{"8163":"Стъкло"}},
 "3560231055585":{"sku":"213042","category":"1538","url":"https://www.atmosphera.com/fr/p/table-d-appoint--rikaya--107261.html","fields":{"7037":"Дърво"}},
 "3560231145217":{"sku":"213072","category":"1538","url":"https://www.atmosphera.com/fr/p/table-d-appoint--saddle--107279.html","fields":{"7037":"Магнезиев оксид"}},
 "3560231145279":{"sku":"213074","category":"1538","url":"https://www.atmosphera.com/fr/p/table-d-appoint--narlon--107281.html","fields":{"7037":"Магнезиев оксид"}},
 "3560231023324":{"sku":"213711","category":"3510","url":"https://www.atmosphera.com/fr/p/suspension--adelia--107303.html","fields":{"7551":"Стомана","7961":"E27"}},
 "3560231023492":{"sku":"213718","category":"3510","url":"https://www.atmosphera.com/en/p/pendant-light--alara--110610.html","fields":{"7551":"Стомана","7961":"E27"}},
 "3560231023799":{"sku":"213727","category":"3513","url":"https://www.atmosphera.com/en/p/floor-lamp--alitha--110170.html","fields":{"6779":"100 cm","7551":"Керамика","7961":"E27"}},
 "3560231049980":{"sku":"214076","category":"1565","url":"https://www.atmosphera.com/fr/p/vase--della--107491.html","fields":{"5401":"Многоцветен","6372":"Доломит"}},
 "3560231153175":{"sku":"214117","category":"3499","url":"https://www.atmosphera.com/en/p/artificial-potted-plant--lora--109650.html","fields":{"5464":"Интериор"}},
 "3560231132422":{"sku":"214224","category":"4324","url":"https://www.atmosphera.com/fr/p/pouf--jaiko--107558.html","fields":{"6372":"MDF","6779":"38 cm","6862":"32 cm"}},
 "3560231149963":{"sku":"215573","category":"1549","url":"https://www.atmosphera.com/fr/p/toile-3d--rosita--108055.html","fields":{"6113":"С рамка","6516":"3D"}},
 "3560231184186":{"sku":"218908","category":"3499","url":"https://www.atmosphera.com/fr/p/fleur-artificielle--nyero--113954.html","fields":{"5464":"Интериор","6160":"Цвете"}},
 "3560231306410":{"sku":"219678","category":"3493","url":"https://www.atmosphera.com/fr/p/miroir--alice--114640.html","fields":{"6160":"С рамка","7219":"За стена","8163":"Стъкло"}},
 "3560231297718":{"sku":"221064","category":"1538","url":"https://www.5five.com/fr/p/table-basse-1-tiroir-1-porte-90x50-cm-blanc-6107.html","fields":{"6780":"50 cm","6862":"90 cm"}},
 "3560231201005":{"sku":"221629","category":"3514","url":"https://www.atmosphera.com/fr/p/lampe--malya--114104.html","fields":{"7961":"E14"}},
 "3560231191603":{"sku":"138005U","category":"3743","url":"https://www.5five.com/fr/p/abattant-wc-rose-blush-5775.html","fields":{"5704":"Капак за тоалетна чиния"}},
 "3560231191665":{"sku":"138005X","category":"3743","url":"https://www.5five.com/fr/p/abattant-wc-bleu-5776.html","fields":{"5704":"Капак за тоалетна чиния"}},
 "3560231191627":{"sku":"138005W","category":"3743","url":"https://www.5five.com/fr/p/abattant-wc-vert-celadon-5766.html","fields":{"5704":"Капак за тоалетна чиния"}},
 "3560231191580":{"sku":"138005V","category":"3743","url":"https://www.5five.com/fr/p/abattant-wc-ficus-5795.html","fields":{"5704":"Капак за тоалетна чиния"}},
 "3560232618253":{"sku":"138005O","category":"3743","url":"https://www.5five.com/fr/p/abattant-wc-bois-taupe-3101.html","fields":{"5704":"Капак за тоалетна чиния"}},
 "3560231159214":{"sku":"214787C","category":"2086","url":"https://www.5five.com/fr/p/porte-brosse-a-dents-vert-celadon-5616.html","fields":{"6372":"Доломит"}},
 "3560231159276":{"sku":"214788C","category":"2086","url":"https://www.5five.com/fr/p/porte-savon-vert-celadon-5617.html","fields":{"6372":"Доломит"}},
 "3560231159450":{"sku":"214790C","category":"2086","url":"https://www.5five.com/fr/p/distributeur-a-savon-400-ml-vert-celadon-5450.html","fields":{"6372":"Доломит"}},
 "3560231019730":{"sku":"213331A","category":"2086","url":"https://www.5five.com/fr/p/distributeur-de-savon-300-ml-ambre-5079.html","fields":{"6372":"Стъкло"}},
 "3560233534972":{"sku":"206702E","category":"1652","url":"https://www.5five.com/fr/p/poubelle-metal-30l-vert-4546.html","fields":{"6779":"63 cm","8071":"Педал"}},
 "3560231044275":{"sku":"212746B","category":"2555","url":"https://www.5five.com/fr/p/lot-de-4-boites-de-rangement-l-25-30-35-40-cm-multicolore-5390.html","fields":{"6160":"С капак"}},
 "3560233538017":{"sku":"205859B","category":"2555","url":"https://www.atmosphera.com/fr/p/cagette-pliante--arry--91968.html","fields":{"6160":"Отворена"}},
 "3560231129095":{"sku":"212878A","category":"1540","url":"https://www.5five.com/fr/p/console-2-tiroirs-argile-5474.html","fields":{"6779":"80 cm","6780":"30 cm"}},
 "3560232980336":{"sku":"197856A","category":"1533","url":"https://www.atmosphera.com/fr/p/commode--mohea--87635.html","fields":{"6779":"81 cm","6780":"72 cm","6862":"39 cm"}},
 "3560231118044":{"sku":"212567A","category":"1585","url":"https://www.atmosphera.com/it/p/plaid-in-flanella-effetto-sherpa--lyno--103050.html","fields":{"6372":"Полиестер"}},
 "3560234532960":{"sku":"156047D","category":"1585","url":"https://www.atmosphera.com/fr/p/plaid-flanelle-5199.html","fields":{"6372":"Полиестер"}},
 "3560233513458":{"sku":"103859V","category":"1589","url":"https://www.atmosphera.com/fr/p/rideau-occultant--odelie--92312.html","fields":{"5584":"Халки","6372":"Полиестер"}},
 "3560232807633":{"sku":"146280C","category":"1589","url":"https://www.atmosphera.com/es/p/cortina-translucida--moly--84977.html","fields":{"5584":"Халки","6372":"Полиестер"}},
 "3560231251888":{"sku":"219410A","category":"3241","url":"https://www.atmosphera.com/es/p/sillon-infantil--zafa--116137.html","fields":{"5401":"Зелен","5704":"Фотьойл"}},
 "3560231251895":{"sku":"219410B","category":"3241","url":"https://www.atmosphera.com/fr/p/fauteuil-enfant--zafa--114035.html","fields":{"5401":"Кафяв","5704":"Фотьойл"}},
 "3560239688457":{"sku":"158471A","category":"3241","url":"https://www.atmosphera.com/en/p/round-children-s-bookshelf-41531.html","fields":{"5704":"Библиотека"}},
 "3560233573445":{"sku":"205840C","category":"3241","url":"https://www.atmosphera.com/fr/p/chaise-enfant--baya--91795.html","fields":{"6372":"Пластмаса / дърво"}},
 "3560231248253":{"sku":"214273A","category":"4324","url":"https://www.atmosphera.com/en/p/preparation-pouf--fink--117715.html","fields":{"6372":"MDF","6779":"38 cm","6862":"38 cm"}},
 "3560231081430":{"sku":"207355A","category":"4324","url":"https://www.atmosphera.com/en/p/pouf--jin--100378.html","fields":{"6779":"38 cm","6862":"38 cm"}},
 "3560231132446":{"sku":"214231A","category":"4324","url":"https://www.atmosphera.com/fr/p/pouf--delor--107567.html","fields":{"6779":"40 cm","6862":"36 cm"}},
 "3560231081775":{"sku":"207372A","category":"4324","url":"https://www.atmosphera.com/fr/p/tabouret--spolo--98157.html","fields":{"6779":"38 cm","6862":"39 cm"}},
 "3560231105778":{"sku":"207372B","category":"4324","url":"https://www.atmosphera.com/fr/p/tabouret--spolo--97878.html","fields":{"6779":"38 cm","6862":"39 cm"}},
 "3560238621271":{"sku":"195896F","category":"1566","url":"https://www.atmosphera.com/fr/p/coussin--lili--97740.html","fields":{"5704":"Декоративна възглавница","6372":"Памук"}},
 "3560233534958":{"sku":"206702D","category":"1652","url":"https://www.5five.com/fr/p/poubelle-metal-30l-argile-4545.html","fields":{"6779":"63 cm","8071":"Педал"}},
 "3560232997631":{"sku":"205840A","category":"3241","url":"https://www.atmosphera.com/fr/p/chaise-enfant--baya--91796.html","fields":{"6372":"Пластмаса / дърво"}},
 "3560234498303":{"sku":"146347D","category":"1589","url":"https://www.atmosphera.com/fr/p/rideau-isolant--tim--9470.html","fields":{"5584":"Халки","6372":"Полиестер"}},
 "3560239510017":{"sku":"131511B","category":"1589","url":"https://www.atmosphera.com/fr/p/rideau-isolant-1233.html","fields":{"5584":"Халки","6372":"Полиестер"}},
 "3560232692314":{"sku":"195896B","category":"1566","url":"https://www.atmosphera.com/fr/p/coussin-rectangulaire--lili--64676.html","fields":{"5704":"Декоративна възглавница","6372":"Памук"}},
 "3560231094348":{"sku":"156048S","category":"1585","url":"https://www.atmosphera.com/fr/p/plaid-flanelle--ollis--97637.html","fields":{"6372":"Полиестер"}},
 "3560231147709":{"sku":"214251A","category":"4324","url":"https://www.atmosphera.com/it/p/pouf--olma--113069.html","fields":{"6372":"MDF","6779":"38 cm","6862":"38 cm"}},
 "3560231081713":{"sku":"207369A","category":"4324","url":"https://www.atmosphera.com/it/p/pouf--sylia--102643.html","fields":{"6862":"38 cm"}},
 "3560239226291":{"sku":"121304B","category":"3493","url":"https://www.atmosphera.com/fr/p/miroir--adele--831.html","fields":{"8163":"Стъкло"}},
 "3560233526243":{"sku":"206460E","category":"343","url":"https://www.atmosphera.com/fr/p/cadre-photo--manu--91955.html","fields":{"5401":"Златист","6113":"За стена","6372":"MDF"}},
 "3560238635919":{"sku":"174004D","category":"3417","url":"https://www.atmosphera.com/fr/p/lampe-a-poser-enfant-secteur--toxey--97642.html","fields":{"6940":"Нощно шкафче"}},
 "3560238597439":{"sku":"193556D","category":"2997","url":"https://www.5five.com/fr/p/chaise-taupe-4820.html","fields":{"6876":"54.5 cm","7094":"Полипропилен"}},
 "3560233017789":{"sku":"204947A","category":"2086","url":"https://www.5five.com/fr/p/distributeur-de-savon-gris-4615.html","fields":{"6372":"Стъкло"}},
 "3560231650520":{"sku":"184913C","category":"2997","url":"https://www.atmosphera.com/en/p/armchair--celeste--53099.html","fields":{"6876":"54 cm","7094":"Стомана"}},
 "3560231079369":{"sku":"212431A","category":"1566","url":"https://www.atmosphera.com/fr/p/coussin--floe--98634.html","fields":{"6372":"Полиестер"}},
 "3560231010768":{"sku":"165852Q","category":"1544","url":"https://www.hesperide.com/en/p/folding-and-stackable-garden-sun-lounger-decima-linen---mahogany-brown-97935.html","fields":{"5704":"Шезлонг","6780":"64 cm","6862":"142 cm","7037":"Алуминий"}},
 "3560231011284":{"sku":"210886E","category":"1544","url":"https://www.hesperide.com/en/p/folding-and-stackable-garden-deck-chair-mirael-anthracite---graphite-97682.html","fields":{"5704":"Стол","6780":"59 cm","6862":"93 cm","7037":"Стомана"}}
};
export function attributes(category:string,p:Product,description:string,schemas:Schemas={}):Result{
 if(!Object.prototype.hasOwnProperty.call(categoryLabels,category))throw Error("category");
 const facts=new Map<string,Set<string>>();
 function add(name:string,v:string){
  const k=fieldKey(name),value=v.trim();
  if(!k||!value||value.length>240||/[<>]/.test(value))return;
  const set=facts.get(k)||new Set<string>();set.add(value);facts.set(k,set);
 }
 const clean=description.replace(/<\/(?:p|tr|li|div|h[1-6])>|<br[^>]*>/gi,"\n").replace(/<\/t[dh]>/gi," ").replace(/<[^>]*>/g,"").replace(/&nbsp;|\u00a0/g," ");
 const lines=clean.split(/[\n;]|[|•](?=\s*[^:|•\n]{2,45}:)/u).map(x=>x.trim());
 for(const line of lines){
  const pair=line.replace(/^Технически характеристики:\s*/iu,"").match(/^[•*–-]?\s*([^:]{2,45}):\s*(.+)$/u);
  if(pair)add(pair[1],norm(pair[1])==="състав"?pair[2].split(". ")[0].replace(/[.]$/u,""):pair[2]);
 }
 for(const opt of p.options||[])if(opt.value!=="Default Title")add(opt.name,opt.value);
 const parts=p.title.split(/,\s+/);
 for(const part of parts.slice(1)){
  if(colors.some(c=>norm(c)===norm(part)))add("Цвят",part);
  if(materials.some(c=>norm(c)===norm(part)))add("Материал",part);
  for(const [key,re] of [["Капацитет",/^\d+(?:[.,]\d+)?\s*(?:л|ml|мл|l)$/iu],["Мощност",/^\d+\s*(?:W|Вт)$/iu],["Диаметър",/^(?:Ø|диаметър)\s*\d+(?:[.,]\d+)?\s*(?:см|cm)$/iu],["Размер",/^\d+(?:\s*[xх×]\s*\d+){1,2}\s*(?:см|cm)$/iu]] as const)if(re.test(part))add(key,part.replace(/^(?:Ø|диаметър)\s*/iu,""));
 }
 if(category==="3493"){
  if(p.category==="Wall Mirrors"||p.category?.endsWith(" > Wall Mirrors")||/стенно огледало|монтаж на стена|за окачване на стена/iu.test(p.title+" "+clean))add("Тип монтиране","За стена");
  if(/без рамка/iu.test(p.title+" "+clean))add("Тип","Без рамка");
  if(/(?:^|\s)с (?:[а-я]+ )?рамка|материал на рамката:|рамка от /iu.test(p.title+" "+clean))add("Тип","С рамка");
  const composition=[...(facts.get("материали")||[])].join(" / ");
  if(composition.split("/").some(v=>norm(v)==="стъкло")&&!/акрил|плексиглас|опушено|кристал|стъклена рамка/iu.test(clean))add("Тип огледало","Стъкло");
  for(const v of facts.get("материал на огледалото")||[])add("Тип огледало",v);
 }
 if(category==="1566"){
  const mix=clean.match(/състав:\s*([^.;\n]+)/iu)?.[1];
  if(mix)add("Състав",mix);
 }
 if(category==="1566"&&/^декоративна възглавница /iu.test(p.title))add("Тип продукт","Декоративна възглавница");
 if(category==="1566"&&/^възглавница за под(?:\s|,)/iu.test(p.title))add("Тип продукт","Възглавница за под");
 // Extract facts from explicit wording. A variant or description conflict remains unresolved.
 const head=norm(p.title),body=norm(clean),all=head+" "+body;
 const collect=(...keys:string[])=>keys.flatMap(k=>Array.from(facts.get(k)||[]));
 const put=(key:string,...keys:string[])=>collect(...keys).forEach(v=>add(key,v));
 const types:Record<string,[string,RegExp,string][]>={
 "1569":[["Тип продукт",/^(?:чаени |ароматна )?свещи? /u,"Свещ"]],
 "2556":[["Тип продукт",/^кош за пране /u,"Кош за дрехи"]],
 "1567":[["Тип продукт",/^(?:комплект )?декоратив(?:но пано|ен панел) /u,"Пана"]],
 "1572":[["Тип",/^пълнител за дифузер /u,"Резерви"]],
 "1177":[["Тип",/^детски дървен пъзел /u,"От дърво"]],
 "3426":[["Тип",/^(?:разтегателен |плъзгащ се )?органайзер /u,"Органайзер"],["Тип",/^(?:сет |комплект )/u,"Комплект"],["Тип",/^(?:сгъваем кош |кош за съхранение |сгъваема кошница )/u,"Кошница за съхранение"],["Тип",/^малка чанта за съхранение /u,"Чанта за съхранение"],["Тип",/^(?:кухненска )?количка /u,"колички"]],
 "3241":[["Тип продукт",/^детски стол /u,"Стол"],["Тип продукт",/^детска маса /u,"Маса"]],
 "1565":[["Тип продукт",/^декоративна ваза /u,"Ваза"]],
 "1591":[["Тип продукт",/^хавлия за баня /u,"Кърпа за баня"]],
 "1593":[["Тип продукт",/^постелка за баня /u,"Килимче"]],
 "343":[["Тип рамка",/^рамка за стена /u,"За стена"]],
 "1550":[["Тип часовник",/^стенен часовник /u,"Стенен"],["Тип часовник",/^настолен часовник /u,"За маса"]],
 "3595":[["Тип продукт",/^комплект подложки за чаши/u,"Комплект поставка за чаши"]],
 "3417":[["Тип продукт",/^детска нощна лампа /u,"Нощна лампа"]],
 "3514":[["Тип продукт",/^детска настолна лампа /u,"Настолна лампа"]],
 "2086":[["Тип продукт",/^(?:керамична )?четка за тоалетна /u,"Четка WC"],["Тип продукт",/^(?:ъглова )?(?:етажерка|рафт) за (?:душ|баня) /u,"Етажерка за баня"],["Тип продукт",/^(?:керамична сапунерка|поставка за сапун) /u,"Сапунерка"],["Тип продукт",/^стойка за кърпи /u,"Поставка за кърпи"],["Тип продукт",/^стойка за тоалетна хартия /u,"Поставка за тоалетна хартия"]],
 "3499":[["Тип",/^изкуствена орхидея /u,"Орхидея"],["Тип",/^изкуствен бонсай /u,"Бонзай"],["Тип",/^изкуствена (?:декоративна )?трева /u,"Трева"],["Тип",/^изкуствено растение /u,"Растения"],["Тип",/^изкуствено цвете /u,"Цвете"],["Тип",/^изкуствено дърво /u,"Дърво"]]
 };
 for(const [key,re,val] of types[category]||[])if(re.test(head)&&!(schemas[category]?.fields||[]).some(f=>fieldKey(f.name)===fieldKey(key)&&f.values.some(x=>head.startsWith(norm(x)+" ")&&norm(x)!==norm(val))))add(key,val);
 if(category==="1569"){
  if(/^(?:чаени )?свещи? без аромат(?: |,|$)/u.test(head)&&!facts.has("аромат")&&!/ароматизирана|с аромат на/u.test(body))add("Парфюм","Без аромат");
  if(/^ароматна свещ /u.test(head)&&!/(?:без (?:мирис|аромат|парфюм)|unscented)/u.test(body+" "+collect("аромат").join(" ").toLowerCase())){
   const scents:Record<string,string>={"jasmine":"Жасмин","rose":"Рози","vanilla":"Ванилия","ванилия (гурме)":"Ванилия","tonka bean":"Зърна тонка","амбър":"Амбър","нероли":"Нероли"};
   const raw=collect("аромат");
   const scent=raw.length===1?scents[norm(raw[0])]:"";
   add("Парфюм",scent||"Ароматизиран");
  }
 }
 if(category==="3499"&&!/не (?:е |са )?(?:подходящ[аио]? )?за |не се препоръчва|външн|екстериор|открито|терас|градин|балкон/u.test(all)&&/за (?:декорация на )?интериор|на закрито|вътрешна употреба|за дома|домашната декорация|на дневната|на етажерка или на бюро|над мебелите|в интериора|интериорна декорация/u.test(all))add("Употреба","Интериор");
 if(category==="1550"&&/кварцов механизъм|кварцов часовник/u.test(all))add("Механизъм","Кварц");
 if(category==="1525"){
  put("Брой рафтове","нива","брой нива");
  for(const m of head.matchAll(/(?:^| )(\d+) (?:нива|рафта|рафтове)(?: |,|$)/gu))add("Брой рафтове",m[1]);
  if(/^стенни рафтове /u.test(head))for(const v of collect("брой рафтове в комплекта")){const m=v.match(/^(\d+)(?: |$)/);if(m)add("Брой рафтове",m[1])}
  if(/^рафт за стена /u.test(head)&&!/(?:нива|отделения|комплект|рафта|етажи)/u.test(all))add("Брой рафтове","1");
 }
 if(["1566","1584","1585","1692","1591","1593","4311","4309"].includes(category)){
  for(const s of collect("състав","материя и пълнеж","материя","материал на калъфката")){
   const m=norm(s).match(/^(?:калъф(?:ка)?\s*[-–:]\s*)?(?:100\s*%\s*)?(полиестер|памук|лен|кадифе|микрофибър|акрил|вълна)$/u);
   if(m)add("Материал",m[1]);
  }
 }
 if(category==="1538"){
  put("Материал конструкция","материал на конструкцията","материал на основата","материал на рамката");
  if(!facts.has("материал конструкция")&&!/крака от|материал на краката|основа от|материал на плота/u.test(body)){
   const materials=collect("материал","материали");
   if(materials.length&&materials.every(v=>/^(?:mdf(?: e1)?|мдф(?: e1)?|метал|масивно мангово дърво|мангово дърво|стомана|метал \(стомана\))$/iu.test(v)))
    for(const v of materials)add("Материал конструкция",/мангово/iu.test(v)?"Дърво":v);
  }
 }
 const dimensions=collect("размер","размери","размери на продукта","размери на артикула","номинален размер");
 for(const v of dimensions){
  const d=norm(v).replace(/(\d),(\d)/g,"$1.$2").replace(/[×х]/gu,"x");
  const pair=d.match(/^(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*(?:см|cm)$/);
  if(pair)add("Размери (см)",Number(pair[1])+" x "+Number(pair[2]));
  if(category==="1538"&&!/комплект|сет от/u.test(head)){
   const round=d.match(/^ø\s*(\d+(?:\.\d+)?)(?:\s*(?:см|cm))?(?:\s*x\s*в?\.?\s*\d+(?:\.\d+)?\s*(?:см|cm))?$/u);
   if(round&&!/овална|елипса/u.test(head)){add("Дължина",round[1]+" cm");add("Ширина",round[1]+" cm")}
   const square=d.match(/^(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*x\s*\d+(?:\.\d+)?\s*(?:см|cm)$/);
   if(square&&+square[1]===+square[2]){add("Дължина",square[1]+" cm");add("Ширина",square[2]+" cm")}
  }
  const labeled=d.match(/^д\.?\s*(\d+(?:\.\d+)?)\s*x\s*ш\.?\s*(\d+(?:\.\d+)?)\s*x\s*в\.?\s*(\d+(?:\.\d+)?)\s*(?:см|cm)$/u)||d.match(/^(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*(?:см|cm)\s*\(д\s*x\s*ш\s*x\s*в\)$/u);
  if(labeled){add("Дължина",labeled[1]+" cm");add("Ширина",labeled[2]+" cm");add("Височина",labeled[3]+" cm")}
  const height=d.match(/(?:^|x)\s*в(?:исочина|\.)?\s*(\d+(?:\.\d+)?)\s*(?:см|cm)$/u);
  const reverse=d.match(/^ш\.?\s*(\d+(?:\.\d+)?)\s*x\s*д\.?\s*(\d+(?:\.\d+)?)\s*x\s*в\.?\s*(\d+(?:\.\d+)?)\s*(?:см|cm)$/u)||d.match(/^(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*x\s*(\d+(?:\.\d+)?)\s*(?:см|cm)\s*\(ш\s*x\s*д\s*x\s*в\)$/u);
  if(reverse){add("Дължина",reverse[2]+" cm");add("Ширина",reverse[1]+" cm");add("Височина",reverse[3]+" cm")}
  for(const a of d.matchAll(/(дължина|ширина|височина)\s*(\d+(?:\.\d+)?)\s*(см|cm)/gu))add(a[1],a[2]+" cm");
  if(height)add("Височина",height[1]+" cm");
 }
 if(["3510","3514","3513","366"].includes(category)){
  for(const v of all.matchAll(/(?:^|[^a-z0-9])([eе]\s*(?:14|27)|gu10|g9)(?![a-z0-9])/gu))add("Тип цокъл",v[1].replace(/\s/g,"").replace("е","e"));
  put("Материал тяло","материал на тялото","материал на корпуса");
 }
 if(category==="2555"&&/с капак(?: |,|$)/u.test(head))add("Тип","С капак");
 if(category==="3517")for(const value of collect("степен на защита","ip защита"))if(/^ip\s*\d{2}$/i.test(value))add("Защитен клас",value.replace(/\s/g,""));
 if(category==="2555"&&/^кутия с \d+ чекмеджета/u.test(head))add("Тип","С чекмеджета");
 if(category==="1567"&&/^декоративна кутия-книга/u.test(head))add("Тип продукт","Кутия");
 if(category==="1567"&&/^декоративен кактус /u.test(head))add("Тип продукт","Декоративни предмети");
 if(category==="1572"&&/^дифузер /u.test(head)&&/с ароматни пръчици|с (?:\d+ )?(?:бамбукови |ратанови )?пръчици/u.test(body))add("Тип","Пръчици");
 if(category==="1597"&&/покривка за маса/u.test(head)){
  add("Тип продукт","Покривка");
  if(/диаметър \d+ см/u.test(body))add("Форма","Кръгла");
  put("Материал","състав");
 }
 if(category==="3417"&&/върху нощно шкафче|за нощно шкафче/u.test(body))add("Предназначен за","Нощно шкафче");
 if(category==="3510"){
  if(/метална(?:та)? конструкция|метално тяло/u.test(body)||/^пендел .*, (?:златист )?метал$/u.test(head))add("Материал тяло","Метал");
 }
 if(category==="1538"){
  if(/стоманена конструкция|стоманени крака/u.test(body))add("Материал конструкция","Стомана");
  if(/метални крака|метална конструкция/u.test(body))add("Материал конструкция","Метал");
  if(/дъбова конструкция/u.test(body))add("Материал конструкция","Дърво");
  if(/маса [^.]{1,60}от mdf със защитен лак/u.test(body)&&!/(?:крака|основа) от /u.test(body))add("Материал конструкция","MDF");
 }
 if(category==="3426"&&/изработен от здрав полиестер|текстил от полиестер/u.test(body))add("Материал","Полиестер");
 if(category==="2086"&&/металната конструкция/u.test(body))add("Материал","Метал");
 if(category==="1692"||category==="1585"){
  if(/100\s*%\s*(?:естествен |релефен )?памук/u.test(body)&&!/полиестер|микрофибър/u.test(body))add("Материал","Памук");
 }
 if(category==="1584"&&collect("състав").some(s=>/^полиестер, с ефект /iu.test(s)))add("Материал","Полиестер");
 if(category==="1584")put("Материал","състав");
 if(category==="1566"&&collect("цвят").some(s=>norm(s)==="бежов лен")&&collect("цвят").some(s=>norm(s)==="бежов")){
  const colors=facts.get("цвят");if(colors)for(const s of colors)if(norm(s)==="бежов лен")colors.delete(s);
 }
 // Use nominal capacity only. Usable volume and open-lid height describe different measurements.
 if(category==="1652"){
  put("Механизъм за отваряне","система за отваряне","система на отваряне");
  if(/(?:с педал|, педал)(?:,|$)/u.test(head))add("Механизъм за отваряне","Педал");
  for(const s of collect("обем")){
   const m=norm(s).match(/^(\d+(?:[.,]\d+)?)\s*(?:л|l|литра)(?:\s*\(полезен обем:?\s*\d+(?:[.,]\d+)?\s*л\))?$/u);
   if(m)add("Капацитет",m[1]+" l");
  }
  for(const s of collect("размери")){
   const m=norm(s).match(/(?:×|х|x)\s*в\.\s*(\d+(?:[.,]\d+)?)\s*(?:см|cm)\s*\(отворен:\s*\d+(?:[.,]\d+)?\s*(?:см|cm)\)$/u);
   if(m)add("Височина",m[1]+" cm");
  }
 }
 if(category==="1622")put("Капацитет","вместимост");
 if(category==="2997"){
  if(!facts.has("тип")&&/^бар стол /u.test(head))add("Тип","Бар стол");
  for(const s of collect("размери","размери на продукта")){
   const m=norm(s).match(/(?:^|[,;]\s*)дълбочина\s+(\d+(?:[.,]\d+)?)\s*(?:см|cm)(?:,|$)/u);
   if(m)add("Дълбочина",m[1]+" cm");
  }
 }
 if(category==="343"&&!facts.has("тип рамка")&&collect("монтаж").some(v=>norm(v)==="за стена"))add("Тип рамка","За стена");
 if(category==="3426"&&/^(?:сгъваема кошница|сгъваем кош) .*, воден зюмбюл$/u.test(head))add("Материал","Воден хиацинт");
 if(category==="3493"&&/, (?:бамбукова|дървена|метална) рамка(?:,|$)/u.test(head))add("Тип","С рамка");
 if(category==="1549"&&/^детска картина /u.test(head)){
  add("Тип продукт","Картина");
  if(collect("материал").some(v=>norm(v)==="mdf рамка"))add("Тип рамка","С рамка");
 }
 if(category==="2557"&&!facts.has("тип продукт")&&/^(?:сет детски закачалки|закачалка за дрехи) /u.test(head))add("Тип продукт","Закачалки");
 if(category==="3241"&&/^детско бюро /u.test(head))add("Тип продукт","Бюро");
 if(category==="1584"&&!facts.has("материал")&&collect("материали").length===1)put("Материал","материали");
 if(category==="4324"){
  for(const s of collect("размери","размери на продукта")){
   const m=norm(s).match(/^ø\s*(\d+(?:[.,]\d+)?)\s*[xх×]\s*(\d+(?:[.,]\d+)?)\s*(?:см|cm)$/u);
   if(m){add("Дължина",m[1]+" cm");add("Височина",m[2]+" cm")}
  }
 }
 if(category==="1566"&&head.startsWith("детска възглавница ")&&body.includes("детска декоративна възглавница"))add("Тип продукт","Декоративна възглавница");
 if(category==="2837"&&head.startsWith("огледало за баня ")){
  const width=body.match(/размери: ширина (\d+(?:[.,]\d+)?) × дълбочина [\d,.]+ × височина [\d,.]+ (?:см|cm)(?:\.|$)/u);
  if(width)add("Ширина",width[1]+" cm");
 }
 if(category==="2585"&&/^разтегателна поставка за обувки /u.test(head)&&body.includes("чифта обувки"))add("Тип продукт","Органайзер за обувки");
 // Use the pack description to distinguish place settings from the total piece count.
 if(category==="1617"&&/^сервиз за хранене /u.test(head)){
  if(/,\s*порцелан$/u.test(head)&&body.includes("порцелан"))add("Материал","Порцелан");
  if(/,\s*12 части(?:,|$)/u.test(head)){
   add("Брой/комплект","12");
   if(["4 чинии за основно ястие","4 купи за супа","4 чинии за десерт"].every(line=>
    lines.some(x=>norm(x).startsWith(line+" "))))add("Брой хора","4");
  }
 }
 if(category==="1618"&&/^десертна чиния /u.test(head)){
  add("Тип продукт","Чиния");add("Предназначен за","Десерт");
 }
 if(category==="1611"&&/^(?:дълбока|японска) купа /u.test(head)){
  add("Тип продукт","Купа");
  if(body.includes("изработена от висококачествен декориран порцелан"))add("Материал","Порцелан");
 }
 if(category==="3644"&&/^комплект мерителни купи .+ 9в1$/u.test(head)&&body.includes("9 части за приготвяне"))add("Брой","9");
 if(category==="1567"&&head.startsWith("керамична касичка "))add("Тип продукт","Касичка");
 if(category==="1569"&&head.startsWith("комплект свещи без аромат ")&&!facts.has("аромат")&&!/ароматизирана|с аромат на/u.test(body)){
  add("Тип продукт","Свещ");add("Парфюм","Без аромат");
 }
 if(category==="1569"&&head.startsWith("ароматизирана свещ "))add("Тип продукт","Свещ");
 if(category==="147"&&head.includes(", индукция,"))add("Източник на топлина","Индукция");
 if(category==="3623"&&head.startsWith("метална форма за хлебни печива ")){
  add("Тип продукт","Форма за печене");add("Материал","Метал");
 }
 if(category==="3426"&&head.startsWith("метална стойка за кухненска хартия ")){
  add("Тип","Поставка");add("Материал","Метал");
 }
 if(category==="3426"&&head.startsWith("поставка за книги "))add("Тип","Поставка");
 if(category==="2086"){
  if(head.startsWith("тоалетна четка "))add("Тип продукт","Четка WC");
  if(head.startsWith("поставка за четки за зъби ")||(head.startsWith("чаша за баня ")&&body.includes("подходяща за четки за зъби"))){
   add("Тип продукт","Поставка за четка за зъби");
   if(head.endsWith(" смола")&&body.includes("термоустойчива смола"))add("Материал","Смола");
  }
 }
 if(category==="1550"&&head.startsWith("часовник настолен "))add("Тип часовник","За маса");
 if(category==="3241"){
  if(head.startsWith("детска библиотека "))add("Тип продукт","Библиотека");
  if(head.startsWith("детски сгъваем стол "))add("Тип продукт","Стол");
 }
 if(category==="3493"&&/декоративен елемент за стена|естествен акцент за стена/u.test(body))add("Тип монтиране","За стена");
 if(category==="3493"&&body.includes("с рамки от mdf"))add("Тип","С рамка");
 if(category==="3499"&&head.startsWith("изкуствена трева за под ")&&body.includes("балкона")&&body.includes("терасата"))add("Употреба","Екстериор");
 // Keep each inference specific to the BG category and its own field.
 if(category==="1196"&&/^детска палатка /u.test(head)){
  if(!facts.has("тип продукт"))add("Тип продукт","Палатка");
  const wapi=head.match(/^детска палатка atmosphera wapi, (\d+)\s*[xх×]\s*(\d+)\s*[xх×]\s*(\d+) (?:см|cm)$/u);
  if(wapi&&wapi[1]===wapi[2]&&body.includes("формата на типи")){
   add("Дължина",wapi[1]+" cm");add("Ширина",wapi[2]+" cm");add("Височина",wapi[3]+" cm");
  }
 }
 if(category==="4309"&&/^еластичен чаршаф /u.test(head)){
  if(!facts.has("тип")&&!/без ластик/u.test(all))add("Тип","С ластик");
  put("Размери чаршаф (см)","размери (см)");
  if(/памучна тъкан/u.test(body)&&!/полиестер|микрофибър/u.test(body))add("Материал","Памук");
 }
 if(category==="1585"&&/^детско одеяло с качулка /u.test(head)&&/материя\s*[–-]\s*полиестерен полар|материал:\s*100%\s*полиестер/u.test(body))add("Материал","Полиестер");
 if(category==="146"){
  if(/^тиган за палачинки /u.test(head))add("Тип тиган","За палачинки");
  if(/^грил тиган /u.test(head))add("Тип тиган","Грил");
  if(!facts.has("източник на топлина")&&!/не е подходящ за индукц|без индукц|сверят от етикета/u.test(body)&&
     /(?:подходящ за газови, електрически, халогенни, стъклокерамични и индукционни котлони|съвместим с:\s*газ, електрически, халогенен, стъклокерамичен и индукционен котлон)/u.test(body))add("Източник на топлина","Всичко");
 }
 if(category==="3637"&&/^гевгир /u.test(head)&&/удобни дръжки за сигурно захващане/u.test(body))add("Тип","С дръжка");
 if(category==="2086"){
  if(/^телескопична пръчка за завеса за душ /u.test(head))add("Тип продукт","Корниз за завеса");
  if(/^декоративна стълба /u.test(head)&&/за окачване на дрехи, кърпи/u.test(body))add("Тип продукт","Поставка за кърпи");
 }
 if(category==="1567"){
  if(/^детски стенен панел /u.test(head))add("Тип продукт","Пана");
  if(/^метална стенна декорация /u.test(head))add("Тип продукт","Декорация за стена");
  if(/^декоративна арка /u.test(head)&&body.includes("орнамент"))add("Тип продукт","Декоративни предмети");
 }
 if(category==="1572"&&/^ароматни потпури /u.test(head)&&body.includes("изсушени растения и цветя"))add("Тип","Сухи цветя");
 if(category==="1523"){
  if(/^тв шкаф /u.test(head)&&!/(комплект|сет |брой шкафове)/u.test(head))add("Съдържание на комплекта","1 x ТВ шкаф");
  if(/^шкаф-библиотека /u.test(head)&&body.includes("библиотека")){
   add("Тип продукт","Библиотека");add("Съдържание на комплекта","1 x Шкаф библиотека");
  }
 }
 if(category==="3761"&&/^преграда /u.test(head)&&body.includes("параван"))add("Тип продукт","Параван");
 if(category==="3760"){
  if(/^възглавница за стол /u.test(head))add("Предназначен за","Стол");
  if(/^основа за кресло /u.test(head)&&body.includes("метална рамка за кресло")){
   add("Тип продукт","Основа");add("Материал","Метал");
  }
 }
 if(category==="1543"&&/^прав накланящ се чадър /u.test(head))add("Тип продукт","Чадър");
 if(category==="4325"&&/^защитно покривало hesperide hambo за (?:кръгла маса|квадратна маса|бар маса|люлка)(?:,|$)/u.test(head))
  add("Тип продукт","Покривало за градински мебели");
 if(category==="1544"&&head==="люлеещ се стол hesperide paopao")add("Тип продукт","Люлеещ стол");
 if(category==="1544"){
  if(/^градински (?:сгъваем )?стол /u.test(head))add("Тип продукт","Стол");
  if(/^сгъваем шезлонг /u.test(head))add("Тип продукт","Шезлонг");
 }
 if(category==="3688"&&/^разтегателен фотьойл /u.test(head))add("Тип","Разширяем");
 if(category==="2997"){
  if(/^стол за трапезария |^трапезен стол /u.test(head)&&/тапицирана седалка:\s*да|мека тапицерия от кордурой/u.test(body)&&!facts.has("тип"))add("Тип","Тапициран");
  if(/^бар стол /u.test(head)){
   if(body.includes("изцяло изработен от метал"))add("Материал корпус","Метал");
   if(body.includes("структура от полипропилен (pp)"))add("Материал корпус","Полипропилен");
  }
 }
 if(category==="1549"&&/картина с рамка /u.test(all)&&!/без рамка/u.test(all))add("Тип рамка","С рамка");
 if(category==="3499"&&!/не (?:е |са )?(?:подходящ[аио]? )?за |не се препоръчва|външн|екстериор|открито|терас|градин|балкон/u.test(all)&&/за интериорна употреба|рафт с книги или работно бюро/u.test(body))add("Употреба","Интериор");
 if(category==="3417"&&/^мултифункционална детска нощна лампа /u.test(head))add("Тип продукт","Нощна лампа");
 if(category==="366"&&/^led стенна лампа /u.test(head)){
  add("Тип продукт","Аплик");
  if(body.includes("материал: abs, включително вариант с дървесен ефект"))add("Материал тяло","ABS");
 }
 if(category==="3510"&&/^висяща led лампа /u.test(head)){
  add("Тип продукт","Пендел");
  if(body.includes("алуминиев корпус"))add("Материал тяло","Алуминий");
 }
 if(category==="343"&&collect("монтаж").some(v=>norm(v).startsWith("за окачване на стена")))add("Тип рамка","За стена");
 if(category==="1533"&&body.includes("mdf с деликатен ясенов фурнир"))add("Материал","MDF");
 if(category==="2503"&&collect("цвят").length===1)put("Основен цвят","цвят");
 const record=p.ean&&/^\d+$/.test(p.ean)?specifications[p.ean]:undefined;
 const supplier=p.ean&&/^\d+$/.test(p.ean)?(
   verified4[p.ean]??verified5[p.ean]??verified6[p.ean]??verified7[p.ean]??
   verified8[p.ean]??verified9[p.ean]??verified10[p.ean]??verified11[p.ean]??
   verified12[p.ean]??verified13[p.ean]??verified14[p.ean]??verified15[p.ean]??verified16[p.ean]):undefined;
 const evidence=supplier&&supplier.sku===p.sku&&supplier.category===category?supplier:undefined;
 const trolley=category==="3426"&&/^(?:кухненска количка |количка с (?:рафтове|врати) )/u.test(head);
 // For a trolley moved from 1521, carry over its verified material only.
 const exactVariant=record&&record.sku===p.sku?record:undefined;
 const verified:typeof record=exactVariant?.category===category?exactVariant:
  trolley&&exactVariant?.category==="1521"&&exactVariant.fields[6372]
   ?{...exactVariant,category,fields:{6372:exactVariant.fields[6372]}}:undefined;

 const schema=schemas[category]||local[category];
 const source=schemas[category]?"API":schema?"Редактор":"Липсва схема";
 const fields=(schema?.fields||[]).map(({id,name,values})=>{
  const candidates=new Set(Array.from(facts.get(fieldKey(name))||[],norm));
  const official=verified?.fields[id];
  if(official) {
   // A texture, trade name or generic class may refer to a more specific material.
   // Preserve conflicts and every original Shopify fact for manual inspection.
   const equivalents:Record<string,string[]>={
    "ПДЧ":["агломерат e1","пдч e1"],
    "Доломит":["керамика"],"E14":["e14 (ses)"],
    "Бежов":["бежов (натурал)"],"Златист":["златна"],
    "Полиестер":["фланел и шерпа","фланел"],
    "MDF":["mdf, fsc сертифицирани материали","mdf с текстилна тапицерия"],
    "Стъкло":["издръжливо стъкло, лесно за почистване и поддръжка."],
    "Стомана":["метал"],
   };
   for(const v of equivalents[official]||[])candidates.delete(v);
   // PP is the basket material. The frame is MDF.
   if(verified?.sku==="146200I"&&id===5401)candidates.delete("егейско синьо");
   if(verified?.sku==="195918"&&id===6372)candidates.delete("pp/мдф");
   if(verified?.sku==="155614A"&&id===5401&&body.includes("кафяв дървесен ефект"))candidates.delete("дървесен");
   if(verified?.sku==="174323C"&&id===6372)
    candidates.delete('висококачествен текстил тип "букле" с висока износоустойчивост');
   // The two baskets are PP, mounted on a steel frame. E.Leclerc lists PP as the material.
   // https://www.e.leclerc/fp/organiseur-coulissant-2-niveaux-placards-40cm-beige-3560231102784
   if(verified?.sku==="190176"&&id===6372)candidates.delete("метал и полипропилен (pp)");
   if(verified?.sku==="202230"&&id===6372)candidates.delete("топола.");
   // Tess has a velvet cover over an MDF frame. Preserve both facts for review.
   if(verified?.sku==="156911A"&&id===6372){
    const description="mdf и висококачествен текстилен облицовъчен материал за мека и приятна на допир повърхност.";
    if(candidates.delete(description))candidates.delete("кадифе");
   }
   if(verified?.sku==="114516B"&&id===6372)candidates.delete("mdf, бор, пауловния");
   if(verified?.sku==="193931")candidates.delete("дърво");
   if(verified?.sku==="212416"&&id===6372){candidates.delete("жакард");candidates.delete("полиестер, oeko-tex® сертифициран")}
   candidates.add(norm(official));
  }
  if(!candidates.size&&fieldKey(name)==="тип продукт"){
   const prefix=norm(parts[0]);
   const options=values.filter(x=>prefix===norm(x)||prefix.startsWith(norm(x)+" "));
   if(options.length===1)candidates.add(norm(options[0]));
  }
  // Match explicit Bulgarian product wording only against this field's accepted values.
  const title=norm(p.title);
  function chooseOne(...labels:string[]){
   if(candidates.size)return;
   const accepted=values.filter(x=>labels.some(label=>norm(label)===norm(x)));
   if(accepted.length===1)candidates.add(norm(accepted[0]));
  }
  if(category==="1569"&&id===3157&&/^свещи? без аромат(?: |,|$)/u.test(title)&&
     !facts.has("аромат")&&!/ароматизирана|с аромат на/iu.test(clean))
    chooseOne("Без аромат","Без парфюм","Без мирис");
  if(category==="2086"&&id===5704&&/^диспенсър за сапун /u.test(title))
    chooseOne("Дозатор за сапун","Диспенсър за сапун");
  if(category==="1567"&&id===5704){
   if(/^декоративна фигура /u.test(title))chooseOne("Декоративна фигурка","Фигурка","Фигура");
   if(/^декоративен панел /u.test(title))chooseOne("Декоративен панел","Панел");
   if(/^декоративно пано /u.test(title))chooseOne("Пано","Декоративно пано");
  }
  if(category==="1611"&&id===7266&&/^купа за салата /u.test(title))chooseOne("Салата","Салати");
  if(category==="1572"&&id===10714&&/^ароматни потпури /u.test(title))chooseOne("Потпури");
  if(category==="2555"&&id===6160&&/^кутия за съхранение /u.test(title))chooseOne("Кутия","Кутия за съхранение");
  // BG editor 1566 / 6372 accepts repeated fields. A weave is not a fibre.
  if(category==="1566"&&id===6372){
   const blends=[...candidates,...Array.from(facts.get("състав")||[],norm)]
    .filter(x=>/^(?:памук|полиестер)\s*(?:и|\/)\s*(?:памук|полиестер)$/u.test(x));
   if(blends.length&&[...candidates].every(x=>x==="жакард"||blends.includes(x))&&
      [...(facts.get("състав")||[])].every(x=>blends.includes(norm(x)))&&
      !p.options?.some(o=>norm(o.name)==="материал")){
    const fibres=blends[0].match(/памук|полиестер/gu)||[];
    const selected=fibres.map(v=>values.find(x=>norm(x)===v)||"");
    if(selected.every(Boolean)&&new Set(selected).size===2)return {id,name,value:selected.join(" / "),selected};
   }
  }
  // Some Shopify "Тип" values name the object, not the closure or scent delivery system.
  // Only ignore generic labels when explicit evidence resolves the eMAG dimension.
  if(!official&&schema?.allowed&&candidates.size&&!/<details\b/iu.test(description)&&
    (category==="2555"&&id===6160&&[...candidates].every(x=>/^(?:висока |ниска )?кутия за съхранение$/u.test(x))||
     category==="1572"&&id===10714&&[...candidates].every(x=>/^(?:ароматен |ароматизиращ )?дифузер(?: с пръчици)?$/u.test(x)))&&
     ![...candidates].some(x=>values.some(v=>norm(v)===x))){
    const found=typesBG(category,id,name,p.title,clean,values);
    if(found&&values.includes(found)&&((category==="2555"&&found==="С капак")||(category==="1572"&&found==="Пръчици"))){
     candidates.clear();candidates.add(norm(found));
    }
  }
  if(!candidates.size&&!official&&schema?.allowed&&values.length&&!/<details\b/iu.test(description)){
   const suggested=furnitureBG(category,id,name,p.title,description,values)??typesBG(category,id,name,p.title,clean,values)??detailBG(category,id,name,p.title,clean,values);
   const height=category==="3514"&&id===6779?p.title.match(/,\s*(\d+(?:[.,]\d+)?)\s*(?:см|cm)\s*$/iu):null;
   if(suggested&&values.includes(suggested)&&(!height||Number(height[1].replace(",","."))===parseFloat(suggested.replace(",","."))))candidates.add(norm(suggested));
  }
  // A clip count is not drying length. Accept only an explicit, unambiguous
  // capacity in metres and only when it also matches an allowed eMAG value.
  if(category==="1658"&&id===8051&&[...candidates].some(x=>!/^\d+(?:[.,]\d+)?\s*[мm]$/u.test(x)||Number(x.replace(",",".").replace(/\s*[мm]$/u,""))<=0))
   return {id,name,value:"",selected:[]};
  // Match exact equivalents only. Keep the original API spelling for export.
  function canonical(raw:string){
   const key=norm(raw);
   if(!official&&schema?.allowed&&!values.some(v=>norm(v)===key)){
    const mapped=furnitureAlias(category,id,name,raw,values)??detailAlias(id,name,raw,values);
    if(mapped&&values.includes(mapped))return norm(mapped);
   }
   if(category==="1652"&&id===6952){
    const l=key.match(/^(\d+(?:[.,]\d+)?)\s*(?:л|l|литра)$/u);
    if(l)return Number(l[1].replace(",","."))+" l";
   }
   if(category==="1622"&&id===6952&&/^\d+\s*мл$/u.test(key))return key.replace(/\s*мл$/u,values.some(v=>norm(v)===key)?" мл":" ml");
   if(category==="3241"&&id===6372&&(key==="mdf e1/pine"||key==="мдф /бор"||key==="mdf"&&candidates.has("мдф /бор")))return "mdf + борова дървесина";
   if(category==="4324"&&id===6372&&key==="mdf.")return "mdf";
   if(category==="1584"&&id===6372&&key==="полиестер, с ефект „вълна“")return "полиестер";
   if(category==="343"&&id===5401&&key==="черна")return "черен";
   if(category==="1566"&&id===5401&&key==="сиво-кафяв (тауп)")return "сиво-кафяв";
   if(category==="3426"&&id===10714&&key==="мобилна етажерка на колела"&&candidates.has("колички"))return "колички";
   if(category==="4324"&&id===6372&&key==="mdf основа с текстилно покритие")return "mdf";
   if(category==="2086"&&id===6372){
    if(key==="полистирен hips")return "полистирен";
    if(key==="хромирана стомана"&&!values.some(v=>norm(v)===key))return "стомана";
    if(key==="стомана (метал)"||key==="метал"&&["стомана","стомана (метал)"].some(v=>candidates.has(v)))return "стомана";
   }
   if(category==="2557"&&id===6372&&key==="метал"&&candidates.has("стомана"))return "стомана";
   if(category==="4309"&&id===6372&&key==="перкал за отлична въздухопроводимост и естествено усещане."&&candidates.has("памук"))return "памук";
   if(category==="1585"&&id===6372&&key==="100% полиестер")return "полиестер";
   if(category==="3627"&&id===6372&&key==="керамика, включително теракотена керамика")return "керамика";
   if(["2086","3637"].includes(category)&&id===6372&&/^неръждаема стомана(?: 201)?$/u.test(key)&&!values.some(v=>norm(v)===key))return "инокс";
   if(category==="2503"&&id===6952&&/^\d+l$/u.test(key))return key.slice(0,-1)+" l";
   if([6372,7037,7094,7551].includes(id)){
    if(/^(?:mdf|мдф)(?:[ _-]?e1)?$/u.test(key))return "mdf";
    if(/^(?:полипропилен \(pp\)|pp \(полипропилен\))$/u.test(key))return "полипропилен";
    if(/^100\s*%\s*памук(?:, \d+ нишки\/см²)?$/u.test(key))return "памук";
    if(key==="мдф (агломерат клас e1)"||key==="mdf, fsc сертифицирани")return "mdf";
    if(key==="метал (стомана)")return "стомана";
    if(key==="полиестер (bouclette)")return "полиестер";
    if(key==="акация"&&!values.some(v=>norm(v)==="акация"))return "дърво";
   }
   if([6862,6780,6779,6876].includes(id)){
    const m=key.match(/^(\d+(?:[.,]\d+)?)\s*(см|cm|мм|mm)$/u);
    if(m)return Number(m[1].replace(",","."))/(/^(?:мм|mm)$/u.test(m[2])?10:1)+" cm";
   }
   return key;
  }
  // No replacement of any existing source or explicit variant facts.
  const sourceValue=evidence?.fields[id];
  if(sourceValue&&!official&&schema?.allowed&&values.includes(sourceValue)&&!/<details\b/iu.test(description)){
   // The supplier record already matched the full variant and category.
   // Resolve only reviewed descriptions of the same fact or a different dimension.
   const reviewed=p.ean&&evidence&&verified4[p.ean]!==evidence&&verified5[p.ean]!==evidence;
   if(reviewed&&candidates.size){
    const equivalents:Record<string,string[]>={
     "147/6372/Алуминий":["пресован алуминий"],
     "1691/6372/Инокс":["неръждаема стомана 430"],
     "3633/6372/Стъкло":["закалено стъкло"],
     "1589/6372/Памук":["дишащ памучен воал за меко падане и приятен допир."],
     "3679/6372/Инокс":["неръждаема стомана 201","неръждаема стомана"],
     "1525/6372/ПДЧ":["меламиново пдч e1"],
     "3426/6372/Полиестер":["полиестер (букле)","полиестер (буклен)"],
     "2086/6372/Дърво":["букова дървесина (hetre)"],
     "2086/6372/Стъкло":["издръжливо стъкло, лесно за почистване и поддръжка."],
     "1540/6372/Дърво":["масивна акация","масив манго","мангово дърво"],
     "1540/6372/MDF":["mdf e1 с лакирано покритие висок гланц"],
     "343/6372/Дърво":["дърво манго (manguier)"],
     "4324/6372/Бамбук":["сертифициран fsc бамбук"],
     "3426/6372/Растителни влакна":["тръстика"],
     "3598/6372/Смола":["резин"],
     "3023/5401/Бежов":candidates.has("бежов")?["наличен в различни варианти"]:[],
     "2086/6372/ABS":["abs пластмас","abs пластмаса"],
     "1565/6372/Стъкло":["висококачествено стъкло","рециклирано стъкло"],
     "1692/6372/Полиестер":["микрофибър (жакард)","микрофибър с жакардова обработка","жакард"],
     "1566/5401/Слонова кост":["екрю (ivoire)"],
     "1652/8071/Ръчно":["ръчна"],
     "4309/6160/С ластик":["чаршаф с ластик"],
     "4309/6160/Без ластик":["чаршаф за единично легло"],
     "3493/6160/С рамка":["правостоящо огледало","стенно огледало"],
     "2555/6160/С капак":["палетна кутия","пластмасова кутия за съхранение","кутия с отделения"],
     "1593/6372/Полиестер":["полиестер (шенил)"],
     "1589/6372/Полиестер":["шенил, 100% полиестер","ленен вид"],
     "1585/6372/Полиестер":["фланел и шерпа"],
     "1566/6372/Полиестер":["100% полиестер, букле","100% полиестер","100% полиестер (кадифе или велур)","кадифе","жакард"],
     "1566/5401/Кафяв":["marron tonka","тонка кафяво","карамелено кафяво"],
     "1566/5401/Бежов":["бежово-ленен","bege lin","бежов лен"],
     "3426/6372/ABS":["abs пластмаса"],
     "3513/7961/E14":["e14 (ses)"],
     "2086/6372/Инокс":["неръждаема стомана (aisi 201)"],
     "3635/6372/Инокс":["неръждаема стомана 430","неръждаема стомана"]
    };
    const labels=equivalents[[category,id,sourceValue].join("/")];
    if((category==="3025"&&id===5567)||(category==="147"&&id===6952)){
     const litres=(s:string)=>norm(s).match(/^(\d+(?:[.,]\d+)?)\s*[лl]$/u)?.[1]?.replace(",",".");
     const expected=litres(sourceValue);
     if(expected&&[...candidates].every(x=>litres(x)===expected&&!values.some(v=>norm(v)===x)))candidates.clear();
    }
    if(labels&&[...candidates].every(x=>x===norm(sourceValue)||
      (labels.includes(x)&&!values.some(v=>norm(v)===x)))){
     candidates.clear();
    }
   }
   if(!candidates.size)candidates.add(norm(sourceValue));
  }
  // Resolve only the reviewed evidence set. Any changed or additional fact fails closed.
  const label=p.ean&&/^\d{13}$/u.test(p.ean)?reviewedLabels[p.ean]:undefined;
  if(label&&schema?.allowed&&(!official||official===label[5])&&(!sourceValue||sourceValue===label[5])&&!/<details\b/iu.test(description)&&
    label[0]===p.sku&&label[1]===category&&label[2]===id&&
    fieldKey(name)===(id===5401?"цвят":"материал")&&
    parts.slice(1).some(part=>part.trim()===label[3])&&
    !p.options?.some(o=>fieldKey(o.name)===fieldKey(name))&&
    label[4].length===candidates.size&&label[4].every(x=>candidates.has(x))&&
    values.includes(label[5])){
   return {id,name,value:label[5],selected:[label[5]]};
  }
  const normalized=new Set(Array.from(candidates,canonical));
  const exact=Array.from(new Set(values.filter(x=>normalized.has(norm(x)))));
  if(normalized.size===1&&exact.length>1){
   const same=exact.find(v=>v===Array.from(facts.get(fieldKey(name))||[])[0])||exact[0];
   return {id,name,value:same,selected:[same]};
  }
  const value=normalized.size===1&&exact.length===1?exact[0]:"";
  return {id,name,value,selected:value?[value]:[]};
 });
 // Storefront product pages provide variant evidence, not a manufacturer URL.
 const manufacturer=verified?.url??evidence?.url;
 return {manufacturer:manufacturer?.startsWith("https://homesector.bg/")?undefined:manufacturer,source:schema&&!schema.allowed?"Без достъп":source,fields,
  facts:Object.fromEntries([...facts].slice(0,40).map(([k,v])=>[k,[...v].slice(0,6)])),
  ready:!!schema?.allowed&&fields.length>0&&fields.every(f=>!!f.value)};
}


// Run from the repository root with TypeScript installed: node tests/emag-attributes.cjs
const ts=require("typescript"),fs=require("node:fs"),path=require("node:path"),os=require("node:os");
const temp=fs.mkdtempSync(path.join(os.tmpdir(),"emag-check-"));
try {
for(const file of ["Categories","Characteristics"]){
 const code=fs.readFileSync("patches/web/lib/emag/"+file+".ts","utf8");
 fs.writeFileSync(path.join(temp,file+".js"),ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText);
}
const assert=require("node:assert/strict");
const {attributes}=require(path.join(temp,"Characteristics"));
const {categoryLabels}=require(path.join(temp,"Categories"));
assert.equal(Object.keys(categoryLabels).length,76);
for(const category of Object.keys(categoryLabels)){
 const schemas={[category]:{allowed:true,fields:[{id:555,name:"Цвят",values:["Черен","Бял"]}]}};
 const p={title:"Продукт",options:[{name:"Цвят",value:"Черен"}]};
 assert.equal(attributes(category,p,"",schemas).ready,true);
 assert.equal(attributes(category,p,"<li>Цвят: Бял</li>",schemas).ready,false);
 assert.equal(attributes(category,p,"").ready,false);
 schemas[category].allowed=false;
 assert.equal(attributes(category,p,"",schemas).ready,false);
}
assert.throws(()=>attributes("99999",{title:"X"},""));
const ids=fs.readFileSync("patches/worker/emag_live.py","utf8").match(/BG_CATEGORIES = "([0-9 ]+)"/)[1].split(" ");
assert.deepEqual(ids.sort(),Object.keys(categoryLabels).sort());
const mirror={title:"Огледало с декоративна рамка"};
assert.equal(attributes("3493",mirror,"Монтаж на стена").ready,false);
assert.equal(attributes("3493",mirror,"Монтаж на стена<br>Материали: стъкло / MDF").ready,true);
assert.equal(attributes("3493",mirror,"Монтаж на стена<br>Материали: акрилно стъкло / MDF").ready,false);
const p={title:"Декоративна възглавница тест, Бежов"};
assert.deepEqual(attributes("1566",p,"Материал: полиестер / памук").fields[1].selected,["Полиестер","Памук"]);
assert.equal(attributes("1566",p,"Състав: памук и полиестер.").ready,true);
assert.equal(attributes("1566",p,"Материал: полиестер / неизвестен").ready,false);
assert.equal(attributes("1566",p,"Материал: Кадифе").ready,true);
console.log("Passed: 76 category routes, missing/denied/ambiguous inputs and two BG editor schemas.");
} finally {fs.rmSync(temp,{recursive:true,force:true})}

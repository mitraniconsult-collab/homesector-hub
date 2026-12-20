export type Offer={offerId:string;ean:string;pnk:string;sku:string;status:string}
export type Meta={id:string;ean:string;pnk:string;stock:number;sale:number;min:number;max:number;best:number;fee?:number;buy?:string}
export type Live={ean:string;variant:string;sku:string;title:string;gross:string;taxable:boolean;online:boolean;status:string;qty:number|null}
export type Decision={id:string;ean:string;pnk:string;title:string;qty:number|null;variant:string;stock:number|null;sale:number|null;gross:number|null;net:number|null;min:number|null;max:number|null;best:number|null;reason:string;target:number|null;price:number|null;buy?:string;fee?:number}
export function valid(e:string){
 return /^(?:\d{8}|\d{12,14})$/.test(e)&&[...e].reverse().reduce((s,c,i)=>s+Number(c)*(i%2?3:1),0)%10===0
}
export function cents(v:unknown){
 const x=String(v??"").trim().replace(",",".");
 if(!/^\d{1,7}(?:\.\d{1,2}0*)?$/.test(x))return -1;
 return Math.round(Number(x)*100)
}
export function eligible(offers:Offer[]){
 const n=new Map<string,number>(),ids=new Set<string>();
 for(const o of offers){
  if(!/^\d+$/.test(o.offerId)||ids.has(o.offerId))throw Error("ID");
  ids.add(o.offerId);
  for(const k of ["e"+o.ean,"p"+o.pnk])n.set(k,(n.get(k)||0)+1)
 }
 return offers.filter(o=>o.status==="1"&&o.pnk&&valid(o.ean)&&n.get("e"+o.ean)===1&&n.get("p"+o.pnk)===1)
}
export function compare(offers:Offer[],meta:Meta[],live:Live[]):Decision[]{
 const by=new Map<string,Live[]>(), seen=new Set<string>();
 for(const v of live){
   if(!/^\d+$/.test(v.variant)||seen.has(v.variant))throw Error("variant");
   seen.add(v.variant);by.set(v.ean,[...by.get(v.ean)||[],v])
 }
 const map=new Map(meta.map(m=>[m.id,m]));
 if(map.size!==meta.length)throw Error("duplicate");
 return offers.map(o=>{
   const id=o.offerId,m=map.get(id),vs=by.get(o.ean)||[],v=vs.length===1?vs[0]:undefined;
   const gross=cents(v?.gross),net=Math.round(gross*5/6);
   const row:Decision={id,ean:o.ean,pnk:o.pnk,title:v?.title||"",qty:v?.qty??null,variant:v?.variant||"",stock:m?.stock??null,sale:m?.sale??null,gross:gross>0?gross:null,net:gross>0?net:null,min:m?.min??null,max:m?.max??null,best:m?.best??null,reason:"",target:null,price:null,fee:m?.fee,buy:m?.buy};
   const skip=(reason:string)=>({...row,reason});
   if(!v)return skip(vs.length?"Дублиран EAN":"Без съвпадение");
   if(!m||m.ean!==o.ean||m.pnk!==o.pnk)return skip("Без сверка с eMAG");
   if(![m.stock,m.sale,m.min,m.max].every(x=>Number.isSafeInteger(x)&&x>=0&&x<1e9)||!m.sale||!m.min||m.max<m.min)return skip("Непълни лимити");
   if(!["ACTIVE","DRAFT","ARCHIVED"].includes(v.status)||typeof v.online!=="boolean")return skip("Статус");
   const offline=v.status!=="ACTIVE"||!v.online;
   if(!offline&&!Number.isSafeInteger(v.qty))return skip("Неизвестна наличност");
   if(offline||Number(v.qty)<=0){
      if(!m.stock)return skip("Вече нулева");
      if(m.sale<m.min||m.sale>m.max)return skip("Нулиране извън лимит");
      return {...row,reason:offline?"Спрян в Shopify":"Изчерпан",target:0,price:m.sale}
   }
   if(!v.taxable||gross<=0)return skip("Проверка ДДС");
   if(net<m.min)return skip("Под минимума");
   if(net>m.max)return skip("Над максимума");
   if(Math.round(net*6/5)!==gross)return skip("Разлика от 1 цент");
   if(!m.stock)return skip("Нулева в eMAG");
   if(Math.abs(net-m.sale)*100>m.sale*25)return skip("Разлика над 25%");
   if(Number(v.qty)>9999)return skip("Голямо количество");
   return {...row,reason:"Синхронизация",target:v.qty,price:net}
 })
}
export function xml(rows:Decision[]){
 if(!rows.length||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error("empty or duplicate");
 return '<?xml version="1.0" encoding="UTF-8"?>\n<offers>\n'+rows.map(r=>{
  if(!/^\d+$/.test(r.id)||!Number.isSafeInteger(r.target)||r.target===null||r.target<0||!Number.isSafeInteger(r.price)||!r.price||r.price<0)throw Error("bad row");
  return "<offer><vendor_ext_id>"+r.id+"</vendor_ext_id><sale_price>"+(r.price/100).toFixed(2)+"</sale_price><stock>"+r.target+"</stock></offer>"
 }).join("\n")+"\n</offers>"
}

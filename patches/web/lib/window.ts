export type Card={id:string;handle:string;title:string;photo:string;price:number}
export type Snapshot={at:number;sec:number;cards:Card[]}
export const file=process.env.VERCEL_ENV==='production'?'tv/window.json':'tv-preview/window.json'
export function cleanCard(v:Card):Card{
 if(!v||typeof v.id!=='string'||!/^\d{8,20}$/.test(v.id)||typeof v.handle!=='string'||!/^[-_\p{L}\p{N}]{1,250}$/u.test(v.handle)||typeof v.title!=='string'||!v.title.trim()||typeof v.photo!=='string'||!v.photo.startsWith('https://cdn.shopify.com/')||v.photo.length>2048||!Number.isSafeInteger(v.price)||v.price<=0)throw Error()
 return {id:v.id,handle:v.handle,title:v.title.slice(0,200),photo:v.photo,price:v.price}
}
export function ordered(s:Snapshot,now=Date.now()){
 const age=now-s.at
 if(!Number.isFinite(age)||age<0||age>135000||!s.cards.length||s.cards.length>30||!Number.isInteger(s.sec)||s.sec<8||s.sec>60)return []
 const i=Math.floor(age/(1000*s.sec))
 return s.cards.map((_,j)=>cleanCard(s.cards[(i+s.cards.length-j)%s.cards.length]))
}

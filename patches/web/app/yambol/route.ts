import {get} from '@vercel/blob'
import {file,ordered,type Card} from '../../lib/window'
export const dynamic='force-dynamic'
const esc=(x:string)=>x.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const store='https://homesector.bg'
const fallback:Card[]=[
  {
    "id": "52097643643147",
    "handle": "pomoshchna-masa-atmosphera-alix-o38-sm",
    "title": "Помощна маса atmosphera Alix, Ø38 см · Черен",
    "photo": "https://cdn.shopify.com/s/files/1/0676/9213/4667/files/9116a955-1d31-4be2-9e13-950fd9cc45ab.jpg?v=1755597224&width=850",
    "price": 0
  },
  {
    "id": "53311246532875",
    "handle": "огледало-за-стена-atmosphera-homy-mdf-70-x-35-cm",
    "title": "Огледало за стена atmosphera Homy, MDF, 70 x 35 cm",
    "photo": "https://cdn.shopify.com/s/files/1/0676/9213/4667/files/homy-219602-1.jpg?v=1792950256&width=850",
    "price": 0
  },
  {
    "id": "53474774974731",
    "handle": "декоративна-възглавница-atmosphera-mosai-каре-теракота-30x50-cm",
    "title": "Декоративна възглавница atmosphera Mosai, 30x50 cm · Бежов",
    "photo": "https://cdn.shopify.com/s/files/1/0676/9213/4667/files/2c5e24d4-258e-40cb-9dc6-5fbedc929423.jpg?v=1787577525&width=850",
    "price": 0
  },
  {
    "id": "53462021079307",
    "handle": "комплект-4-чаши-secret-de-gourmet-ayla-стъкло-35-cl",
    "title": "Комплект 4 чаши Secret de Gourmet Ayla, Стъкло, 35 cl · Розово",
    "photo": "https://cdn.shopify.com/s/files/1/0676/9213/4667/files/26284916-97ea-4e38-8a23-4540e8eb8b51.jpg?v=1786808081&width=850",
    "price": 0
  }
]
export async function GET(){
 let cards:Card[]=[]
 try{
 const r=await get(file,{access:'private',useCache:false})
 if(r?.statusCode===200)cards=ordered(await new Response(r.stream).json())
 }catch{cards=[]}
 const live=cards.length>0
 if(!live)cards=fallback
 const items=cards.map((v,i)=>{
 const href=store+'/products/'+encodeURIComponent(v.handle)+'?variant='+v.id+'&amp;utm_source=yambol_tv&amp;utm_medium=qr&amp;utm_campaign=window'
 return '<a class="item" href="'+href+'"><img alt="" src="'+esc(v.photo)+'">'+(live&&i===0?'<span>На екрана при сканирането</span>':'')+'<h2>'+esc(v.title)+'</h2><b>'+(live?(v.price/100).toFixed(2).replace('.',',')+' €':'Виж продукта')+' ↗</b></a>'
 }).join('')
 const body=`<!doctype html><html lang="bg"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Витрина Ямбол · Homesector</title>
 <style>*{box-sizing:border-box}body{margin:0;background:#faf7f0;color:#30231d;font:16px Arial;line-height:1.45}main{max-width:760px;margin:auto;padding:20px}a{text-decoration:none;color:inherit}header{display:flex;justify-content:space-between;font-size:12px;letter-spacing:2px;border-bottom:1px solid #c7b9ac;padding:9px 0 18px}h1{font:normal clamp(32px,8vw,52px) Georgia;letter-spacing:-1.3px;margin:26px 0 8px}p{margin:8px 0 22px;color:#705d51}section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 14px}img{width:100%;aspect-ratio:1;object-fit:cover;display:block;border-radius:4px}h2{font-size:16px;margin:10px 0 4px;line-height:1.3;overflow-wrap:anywhere}b{color:#7d3929}span{position:absolute;background:#432822;color:white;top:10px;left:10px;padding:8px 11px;font-size:13px}.item{position:relative}.item:first-child{grid-column:1/-1}.item:first-child img{aspect-ratio:1.28}.item:first-child h2{font:26px Georgia}footer{margin-top:30px;text-align:center;padding:20px;background:#412720;color:white}footer a{display:block}</style>
 <main><header><a href="https://homesector.bg/">HOMESECTOR</a> ЯМБОЛ</header>
 <h1>${live?'От витрината':'Идеи за дома'}</h1>
 <p>${live?'Пропусна продукт? Виж и останалите предложения от екрана.':'Разгледай нашата селекция за Ямбол. Провери актуалната цена и наличността онлайн.'}</p>
 <section>${items}</section><footer><a href="https://homesector.bg/?utm_source=yambol_tv&amp;utm_medium=qr">Към онлайн магазина →</a></footer></main></html>`
 return new Response(body,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; img-src https://cdn.shopify.com; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'"}})
}

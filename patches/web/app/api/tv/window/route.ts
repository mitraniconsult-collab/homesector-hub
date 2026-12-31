import {put} from '@vercel/blob'
import {file,cleanCard} from '../../../../lib/window'
export async function POST(req:Request){
 if(!req.headers.get('content-type')?.startsWith('application/json'))return new Response(null,{status:415})
 try{
 const {cards,sec}=await req.json()
 if(!Number.isInteger(sec)||sec<8||sec>60||!Array.isArray(cards)||cards.length>30)throw Error()
 const payload={at:Date.now(),sec,cards:cards.map(cleanCard)}
 await put(file,JSON.stringify(payload),{access:'private',contentType:'application/json',allowOverwrite:true,addRandomSuffix:false,cacheControlMaxAge:60})
 return Response.json({ok:true})
 }catch{return Response.json({ok:false},{status:400})}
}

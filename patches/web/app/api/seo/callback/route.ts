import {NextResponse,type NextRequest} from 'next/server'
import {allowed,connect,origin,cookie,options} from '@/lib/searchConsole'
export async function GET(req:NextRequest){
 if(!await allowed(req))return new Response(null,{status:403})
 let status='connected'
 try{await connect(req)}catch(e){
 const message=e instanceof Error?e.message:''
 status=['temporary','domains','scope','oauth','state','sites','ga4'].includes(message)?message:'failed'
 }
 const r=NextResponse.redirect(origin+'/seo?status='+status,303)
 r.headers.set('Referrer-Policy','no-referrer')
 r.headers.set('Cache-Control','private, no-store')
 r.cookies.set(cookie,'',{...options,maxAge:0})
 return r
}

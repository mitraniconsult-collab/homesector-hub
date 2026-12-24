import {get,put} from '@vercel/blob'
import {sealData,unsealData} from 'iron-session'
import {createHmac,randomBytes,createHash} from 'node:crypto'
import {validSession,SESSION_COOKIE,sameOrigin} from '@/lib/hubAuth'
import type {NextRequest} from 'next/server'

export const origin='https://hub.homesector.bg'
export const callback=origin+'/api/seo/callback'
const gaScope='https://www.googleapis.com/auth/analytics.readonly'
const scope='https://www.googleapis.com/auth/webmasters.readonly'
export const markets=['bg','gr','ro','hu']
type Config={id:string;secret:string;refresh:string;ga?:boolean}
type Flow={ga?:boolean;id:string;secret:string;verifier:string;nonce:string;binding:string}
export const cookie='__Host-gsc-flow'
export const options={secure:true,httpOnly:true,sameSite:'lax' as const,path:'/',maxAge:600}
export async function allowed(req:NextRequest){
 return req.headers.get('host')==='hub.homesector.bg' && (req.method==='GET'||sameOrigin(req)) && await validSession(req.cookies.get(SESSION_COOKIE)?.value)
}
function key(label:string){
 return createHmac('sha256',process.env.HUB_SESSION_SECRET!).update('search-console/v1/'+label).digest('hex')
}
const hash=(v:string)=>createHash('sha256').update(v).digest('base64url')
const random=()=>randomBytes(32).toString('base64url')
const path='integrations/search-console/v1.seal'
const gaPath='integrations/seo-analytics/v1.seal'
export async function config(ga=false){
 const file=await get(ga?gaPath:path,{access:'private',useCache:false})
 if(!file)return null
 if(file.statusCode!==200)throw Error('storage')
 const c=await unsealData<Config>(await new Response(file.stream).text(),{password:key(ga?'analytics':'auth'),ttl:0})
 if(!c.refresh||!c.secret||!c.id)throw Error('invalid')
 return c
}
export async function authorize(req:NextRequest,id:string,secret:string,ga=false){
 if(!/^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(id)||!/^GOCSPX-[\w-]{15,100}$/.test(secret))throw Error('credentials')
 const nonce=random(),verifier=random()
 const data:Flow={ga,id,secret,verifier,nonce,binding:hash(req.cookies.get(SESSION_COOKIE)!.value)}
 const state=await sealData(data,{password:key('flow'),ttl:600})
 const params=new URLSearchParams({client_id:id,redirect_uri:callback,response_type:'code',scope:ga?gaScope:scope,access_type:'offline',prompt:'consent select_account',state:nonce,code_challenge:hash(verifier),code_challenge_method:'S256'})
 return {state,url:'https://accounts.google.com/o/oauth2/v2/auth?'+params}
}
async function token(body:Record<string,string>,ga=false){
 const res=await fetch('https://oauth2.googleapis.com/token',{method:'POST',body:new URLSearchParams(body),cache:'no-store',signal:AbortSignal.timeout(15000)})
 if(!res.ok)throw Error('oauth')
 const data=await res.json()
 if(!data.access_token||(data.scope&&data.scope!==(ga?gaScope:scope)))throw Error('scope')
 return data
}
export async function access(c:Config){
 return (await token({client_id:c.id,client_secret:c.secret,refresh_token:c.refresh,grant_type:'refresh_token'},c.ga)).access_token as string
}
export async function connect(req:NextRequest){
 const f=await unsealData<Flow>(req.cookies.get(cookie)?.value||'',{password:key('flow'),ttl:600})
 const q=req.nextUrl.searchParams,code=q.get('code')
 if(!code||!f.nonce||q.get('state')!==f.nonce||f.binding!==hash(req.cookies.get(SESSION_COOKIE)!.value))throw Error('state')
 const ga=!!f.ga
 const data=await token({client_id:f.id,client_secret:f.secret,grant_type:'authorization_code',code,code_verifier:f.verifier,redirect_uri:callback},ga)
 if(!data.refresh_token||data.refresh_token_expires_in)throw Error('temporary')
 const c:Config={ga,id:f.id,secret:f.secret,refresh:data.refresh_token}
 const refreshed=await access(c)
 if(ga){
 const response=await fetch('https://analyticsadmin.googleapis.com/v1beta/accountSummaries?pageSize=200',{headers:{Authorization:'Bearer '+refreshed},cache:'no-store',signal:AbortSignal.timeout(15000)})
 if(!response.ok||!(await response.json()).accountSummaries?.length)throw Error('ga4')
 }else{
 const sites=await fetch('https://www.googleapis.com/webmasters/v3/sites',{headers:{Authorization:'Bearer '+refreshed},cache:'no-store',signal:AbortSignal.timeout(15000)})
 if(!sites.ok)throw Error('sites')
 const entries=(await sites.json()).siteEntry||[]
 if(!markets.every(m=>entries.some((s:{siteUrl:string;permissionLevel:string})=>s.siteUrl==='sc-domain:homesector.'+m&&['siteOwner','siteFullUser','siteRestrictedUser'].includes(s.permissionLevel))))throw Error('domains')
 }
 await put(ga?gaPath:path,await sealData(c,{password:key(ga?'analytics':'auth'),ttl:0}),{access:'private',addRandomSuffix:false,allowOverwrite:true,cacheControlMaxAge:60})
}

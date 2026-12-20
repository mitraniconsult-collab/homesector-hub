import { createHash } from "node:crypto";
import { get } from "@vercel/blob";
import { offerXml, type Entry } from "../mapping/OfferChecks";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Single Shopify snapshot for the supervised BG import. No caller-supplied selection.
export async function GET(req: Request) {
  const headers = {"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"};
  const reject = () => new Response(null,{status:404,headers});
  const ref = new URL(req.url).searchParams.get("ref") || "";
  if (Date.now() > 1797786971824 || createHash("sha256").update(ref).digest("hex")!=="b3cbbfb91c15e8835018331d82b6dc300addf66a8d007bb161f864ac6150bfac") return reject();
  const saved = await get("feeds/emag-bg/offer-registry.json",{access:"private",useCache:false});
  if (!saved || saved.statusCode!==200) return reject();
  const registry = await new Response(saved.stream).json() as {offers:Entry[]};
  const rows = registry.offers.filter(o=>o.ean==="3560231547554"||o.offerId==="3350"||o.pnk==="DW3401MBM");
  const o = rows[0];
  if(rows.length!==1||o.ean!=="3560231547554"||o.offerId!=="3350"||o.pnk!=="DW3401MBM"||o.sku!=="174712"||o.status!=="1") return reject();
  const xml = offerXml([{offer:o.offerId,ean:o.ean,pnk:o.pnk,code:o.sku,variant:"52156026814731",gross:"6.00",net:"5.0000",available:23,reason:"ready"}],false);
  return new Response(xml,{headers:{...headers,"Content-Type":"application/xml; charset=utf-8"}});
}

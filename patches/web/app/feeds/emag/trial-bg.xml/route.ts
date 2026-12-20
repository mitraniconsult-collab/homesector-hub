import { createHash } from "node:crypto";
import { get } from "@vercel/blob";
import { parity, type Entry } from "../mapping/OfferChecks";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Short-lived, supervised update. No input can add offers or change values.
// eMAG requires sale_price even when clearing inventory. Preserve the active
// seller price in those rows, never use an archived item's Shopify price.
const trial = [
 {
  "id": "2412",
  "pnk": "D7TS6KYBM",
  "ean": "3560232709777",
  "stock": 5,
  "min": 76.69,
  "max": 5112.92,
  "previous": 109,
  "net": "100.0000",
  "gross": "120.00"
 },
 {
  "id": "3072",
  "pnk": "DL5C6T3BM",
  "ean": "3560232678158",
  "stock": 3,
  "min": 60,
  "max": 1000,
  "previous": 70,
  "net": "60.0000",
  "gross": "72.00"
 },
 {
  "id": "2073",
  "pnk": "DMX7DDMBM",
  "ean": "3560239688464",
  "stock": 1,
  "min": 50,
  "max": 511.29,
  "previous": 60,
  "net": "53.3333",
  "gross": "64.00"
 },
 {
  "id": "3437",
  "pnk": "D0R20YYBM",
  "ean": "3560233828361",
  "stock": 12,
  "min": 8,
  "max": 1000,
  "previous": 9,
  "net": "8.3333",
  "gross": "10.00"
 },
 {
  "id": "2481",
  "pnk": "D1T9CCMBM",
  "ean": "3560237549521",
  "stock": 4,
  "min": 5.11,
  "max": 511.29,
  "previous": 12.78,
  "net": "11.6667",
  "gross": "14.00"
 },
 {
  "id": "1722",
  "pnk": "D26J06MBM",
  "ean": "5908287275690",
  "stock": 0,
  "min": 5.11,
  "max": 511.29,
  "previous": 45,
  "net": "45.0000",
  "gross": "54.00"
 },
 {
  "id": "556",
  "pnk": "DZKJV5MBM",
  "ean": "5908287274686",
  "stock": 0,
  "min": 17.9,
  "max": 511.29,
  "previous": 22.96,
  "net": "22.9600",
  "gross": "27.55"
 },
 {
  "id": "3384",
  "pnk": "DKH5V23BM",
  "ean": "3560232774195",
  "stock": 0,
  "min": 30,
  "max": 1000,
  "previous": 35,
  "net": "35.0000",
  "gross": "42.00"
 },
 {
  "id": "2745",
  "pnk": "DTPFLG3BM",
  "ean": "3560238652428",
  "stock": 0,
  "min": 30,
  "max": 1000,
  "previous": 36,
  "net": "36.0000",
  "gross": "43.20"
 },
 {
  "id": "947",
  "pnk": "DPPNB6YBM",
  "ean": "5902666614278",
  "stock": 0,
  "min": 30,
  "max": 1000,
  "previous": 30.67,
  "net": "30.6700",
  "gross": "36.80"
 },
 {
  "id": "3420",
  "pnk": "DG9GHSMBM",
  "ean": "3560237554815",
  "stock": 0,
  "min": 20,
  "max": 1000,
  "previous": 24,
  "net": "24.0000",
  "gross": "28.80"
 },
 {
  "id": "3428",
  "pnk": "DQG00P2BM",
  "ean": "3560232840463",
  "stock": 0,
  "min": 10,
  "max": 1000,
  "previous": 12.8,
  "net": "12.8000",
  "gross": "15.36"
 },
 {
  "id": "430",
  "pnk": "DGM10VMBM",
  "ean": "5908287215610",
  "stock": 0,
  "min": 10,
  "max": 1000,
  "previous": 11.82,
  "net": "11.8200",
  "gross": "14.18"
 },
 {
  "id": "418",
  "pnk": "DT530JMBM",
  "ean": "5908287222519",
  "stock": 0,
  "min": 7.67,
  "max": 25.56,
  "previous": 9,
  "net": "9.0000",
  "gross": "10.80"
 },
 {
  "id": "2519",
  "pnk": "DKGKH6YBM",
  "ean": "3560238661260",
  "stock": 0,
  "min": 6.14,
  "max": 511.29,
  "previous": 9.2,
  "net": "9.2000",
  "gross": "11.04"
 },
 {
  "id": "2148",
  "pnk": "D43DNPYBM",
  "ean": "3560232749698",
  "stock": 0,
  "min": 7.67,
  "max": 511.29,
  "previous": 15.33,
  "net": "15.3300",
  "gross": "18.40"
 },
 {
  "id": "3011",
  "pnk": "DPX26XMBM",
  "ean": "3560238704387",
  "stock": 0,
  "min": 20.45,
  "max": 511.29,
  "previous": 21.37,
  "net": "21.3700",
  "gross": "25.64"
 },
 {
  "id": "2609",
  "pnk": "DFRJBMYBM",
  "ean": "3560238674697",
  "stock": 0,
  "min": 76.69,
  "max": 511.29,
  "previous": 86.91,
  "net": "86.9100",
  "gross": "104.29"
 },
 {
  "id": "2989",
  "pnk": "D9NJCTYBM",
  "ean": "3560238509708",
  "stock": 0,
  "min": 17.9,
  "max": 511.29,
  "previous": 22.49,
  "net": "22.4900",
  "gross": "26.99"
 },
 {
  "id": "2653",
  "pnk": "D36J6HYBM",
  "ean": "3560231638139",
  "stock": 0,
  "min": 158.5,
  "max": 511.29,
  "previous": 178.95,
  "net": "178.9500",
  "gross": "214.74"
 }
];
export async function GET(req: Request) {
  const headers = {"Cache-Control":"private, no-store, max-age=0","X-Robots-Tag":"noindex, nofollow","Referrer-Policy":"no-referrer"};
  const reject = () => new Response(null,{status:404,headers});
  const ref = new URL(req.url).searchParams.get("ref") || "";
  if (Date.now() > 1797795813471 || createHash("sha256").update(ref).digest("hex")!=="9aa3fe1829941595ec3b1c3c8d4ce189001ab856e2779a1b639ab1cb08d1641d") return reject();
  const saved = await get("feeds/emag-bg/offer-registry.json",{access:"private",useCache:false});
  if (!saved || saved.statusCode!==200) return reject();
  const {offers} = await new Response(saved.stream).json() as {offers:Entry[]};
  if(trial.length!==20 || new Set(trial.map(x=>x.id)).size!==20 || new Set(trial.map(x=>x.ean)).size!==20) return reject();
  const blocked=trial.filter(x=>{
    const candidates=offers.filter(o=>o.offerId===x.id||o.pnk===x.pnk||o.ean===x.ean);
    if(candidates.length!==1)return true;
    const o=candidates[0];
    return o.offerId!==x.id||o.pnk!==x.pnk||o.ean!==x.ean||o.status!=="1"||
      !Number.isInteger(x.stock)||x.stock<0||x.min>Number(x.net)||Number(x.net)>x.max||
      (x.stock>0?!parity(x.gross,x.net):Number(x.net)!==x.previous);
  });
  if(blocked.length)return Response.json({blocked:blocked.map(x=>x.id)},{status:409,headers});
  const xml='<?xml version="1.0" encoding="UTF-8"?>\n<offers>\n'+trial.map(x=>
    '<offer><vendor_ext_id>'+x.id+'</vendor_ext_id><sale_price>'+x.net+'</sale_price><stock>'+x.stock+'</stock></offer>'
  ).join('\n')+'\n</offers>';
  return new Response(xml,{headers:{...headers,"Content-Type":"application/xml; charset=utf-8"}});
}

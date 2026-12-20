import {createHash} from "node:crypto";

type Metadata = { market:string; items:number; sha256:string; report_sha256:string; generated_at:string };
const sha = (s:string) => createHash("sha256").update(s).digest("hex");

async function statuses(ids:string[]) {
  const base = process.env.HUB_WORKER_URL?.replace(/\/$/, "");
  const token = process.env.HUB_WORKER_TOKEN;
  if (!base || !token) throw Error("Worker missing");
  const res = await fetch(base + "/favi/variant-status", {
    method:"POST", headers:{authorization:"Bearer " + token, "content-type":"application/json"},
    body: JSON.stringify({ids}), cache:"no-store", signal:AbortSignal.timeout(100000)
  });
  if (!res.ok) throw Error("Status check failed");
  return await res.json();
}

export async function auditedPreview(request:Request, kind:"xml"|"report", manifest:Metadata,
  headers:Record<string,string>, source:string, reportText:string, lookup = statuses) {
  if (sha(source)!==manifest.sha256 || (kind==="report" && sha(reportText)!==manifest.report_sha256))
    throw Error("Unexpected snapshot");
  const ids:string[]=[];
  const itemPattern=/<item>[\s\S]*?<\/item>/g;
  for (const match of Array.from(source.matchAll(itemPattern))) {
    const id=match[0].match(/<g:id>shopifyv(\d+)<\/g:id>/)?.[1];
    if (!id) throw Error("Missing variant");
    ids.push(id);
  }
  if (ids.length!==manifest.items || new Set(ids).size!==ids.length) throw Error("Invalid source count");
  const {states,checked}=await lookup(ids);
  if (!Array.isArray(states) || states.length!==ids.length || !Number.isInteger(checked) ||
    !states.every(s=>["active","archived","draft","missing","offline","unlisted"].includes(s)))
    throw Error("Incomplete Shopify status");
  let i=0, items=0;
  const xml=source.replace(itemPattern,item=>{
    if(states[i++]!=="active") return "";
    items++;
    return item;
  });
  if(!items) throw Error("Empty feed requires review");
  const hash=sha(xml);
  let output=xml;
  if(kind==="report"){
    const report=JSON.parse(reportText);
    const key="favi_"+manifest.market.toLowerCase()+"_preflight_audit";
    report.source_preflight={xml:report.xml_preflight_audit,favi:report[key]};
    report.xml_preflight_audit={...report.xml_preflight_audit,items,unique_ids:items};
    report[key]={...report[key],items,warnings_scope:"Original snapshot before filtering"};
    report.shopify_status_check={checked_at:new Date(checked*1000).toISOString(),
      source_items:ids.length,source_sha256:manifest.sha256,removed:ids.length-items,
      archived_removed:states.filter(s=>s==="archived").length,
      missing_removed:states.filter(s=>s==="missing").length};
    report.xml_items=items;
    report.sha256=hash;
    output=JSON.stringify(report);
  }
  const digest=kind==="xml"?hash:sha(output);
  headers["ETag"]='"sha256-'+digest+'"';
  headers["X-Content-SHA256"]=digest;
  headers["X-Feed-Items"]=String(items);
  headers["X-Shopify-Checked-At"]=new Date(checked*1000).toISOString();
  headers["Cache-Control"]="public, max-age=0, s-maxage=60, must-revalidate, no-transform";
  delete headers["Last-Modified"];
  if(request.headers.get("if-none-match")===headers.ETag) return new Response(null,{status:304,headers});
  headers["Content-Length"]=String(Buffer.byteLength(output));
  return new Response(new Blob([output]).stream(),{headers});
}

import { auditedPreview } from "./faviStatusPreview";
import { get } from "@vercel/blob";

const prefix = "feeds/favi-bg/";
const digest = /^[a-f0-9]{64}$/;
type PreviewManifest = {
  version: number; channel: string; market: string; purpose: string;
  generated_at: string; items: number; bytes: number; sha256: string;
  report_sha256: string; xml_pathname: string; report_pathname: string;
  approved_by_favi: boolean; destination_subscriptions_changed: boolean;
};

export async function serveFaviBgPreview(request: Request, kind: "xml" | "report") {
  try {
    const pointer = await get(prefix + "current-preview.json", {
      access: "private", useCache: false, headers: { "Accept-Encoding": "identity" },
    });
    if (!pointer || pointer.statusCode !== 200) {
      return Response.json({ error: "Bulgarian preview is not ready" }, { status: 503 });
    }
    const manifest: PreviewManifest = await new Response(pointer.stream).json();
    if (manifest.version !== 1 || manifest.channel !== "favi" || manifest.market !== "BG"
      || manifest.purpose !== "partial_preview" || manifest.approved_by_favi !== false
      || manifest.destination_subscriptions_changed !== false
      || !digest.test(manifest.sha256) || !digest.test(manifest.report_sha256)
      || !Number.isInteger(manifest.items) || manifest.items < 1
      || !Number.isInteger(manifest.bytes) || manifest.bytes < 1 || manifest.bytes > 250 * 1024 * 1024
      || !Number.isFinite(Date.parse(manifest.generated_at))
      || manifest.xml_pathname !== prefix + "snapshots/" + manifest.sha256 + ".xml"
      || manifest.report_pathname !== prefix + "snapshots/" + manifest.report_sha256 + ".json") {
      return Response.json({ error: "Bulgarian preview metadata is invalid" }, { status: 503 });
    }
    const checksum = kind === "xml" ? manifest.sha256 : manifest.report_sha256;
    const etag = '"sha256-' + checksum + '"';
    const headers: Record<string, string> = {
      "Content-Type": kind === "xml" ? "application/xml; charset=utf-8" : "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=60, s-maxage=60, no-transform",
      "ETag": etag, "Last-Modified": new Date(manifest.generated_at).toUTCString(),
      "X-Content-SHA256": checksum, "X-Feed-Items": String(manifest.items),
      "X-Feed-Purpose": "partial_preview", "X-Content-Type-Options": "nosniff",
      "X-Robots-Tag": "noindex",
    };
    const read = async (path:string) => {
      const file = await get(path,{access:"private",headers:{"Accept-Encoding":"identity"}});
      if(!file || file.statusCode!==200) throw Error("Snapshot unavailable");
      return await new Response(file.stream).text();
    };
    const [xml, report] = await Promise.all([
      read(manifest.xml_pathname), kind==="report" ? read(manifest.report_pathname) : Promise.resolve("")
    ]);
    return await auditedPreview(request,kind,manifest,headers,xml,report);
  } catch {
    return Response.json({error:"Preview or Shopify status temporarily unavailable"},
      {status:503,headers:{"Cache-Control":"no-store","Retry-After":"60"}});
  }
}

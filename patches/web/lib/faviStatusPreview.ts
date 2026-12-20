import { createHash } from "node:crypto";

// Only these immutable November previews were audited in Shopify on 2026-12-20.
// One bit per source item, LSB first. A new snapshot never inherits an old mask.
const rules: Record<string, {market:string; items:number; archived:number; missing:number; bytes:number; sha256:string; exclude:string}> = {
  "2437fb50e893ff739c86e78ef0a3efb09d1db36edb15d8507ba06e8d875c5473": {
    "market": "RO",
    "items": 4507,
    "archived": 927,
    "missing": 1,
    "bytes": 5754404,
    "sha256": "5c2bf0e4167b287864a6b66724b7f28e34a6f0e52da7a076f6cd4132c84d2301",
    "exclude": "AAAIQQIAAACAAAAAoIYAGgUe/jQNAigCdmQqwBC1fAQEkBbAoGFIoEWFR4CGRHVRwgCzz/ArAape+fp3EK4S04uAJEgyxMOyk//9v68A+AbrbjyFtwCggCg97wAA3ihzhAhYITc5igUQCAAQCwhgABgAIAAAgA8AAAAHAAAAAAAMAAAAAPABAGAAAwgAgmmAv3dzXfAPAAAAAAAeAAAAAAAAAAAAAAAAAAAHADj/AwDgwQPgfzj8AAAAPwD4YAAAAJhBEAAAAAAAAAAAAAAAAACAgVC+LCIFAiLw+QMAAQAAgAEgAADADkEAOAAAEBgAwgkENwAADAAAAAAAgP8A+OH/eDj9BwAAAMAAAKn7A/z/GAAAAACAkeE5GhLCHwQAAAAAAAAAYKCjSXL0DqLDYDVIjOEDwueBvwsZ/J8BEMA/I8KABYfCAQAAOANkAAAQgADGHAGDwAMECADR42HC8UchJEAAAAQE8AAAAABwcAAAAAAAAAAAAAAAAAAAABgAAAAAAAAAYAAAAADwAAAAwH8AAAAAACBgEAAADwA4APDEwgbAPwCAAwEAAIBEAOARAQBDAAEAAAAAEDwABAAAAAAAAAAAAAA0AACAAAAAAKABABgAAAAAAAAAAAIAAFEBAAAAAAFQAAAAAAggCQAhCABgoAAAIAAAAAAAAAAAAwAAAAAAQgCAAAAQAgAAAAAEAAAACAgAgAEYAAAAAAAIAAAAAQAAAAAAAAACAAAAAAAAAAAAAAAAAAAAAAAOAAAAAAAAAAAASAgAAAAAAAAAAAAAAAAAAAAAAAAAAACADwADAAAAAAAAAAAAAwAA8AAIAAAAAAEAAAAAAAAAAAAAAAAAAAAAYAAAAAAAAAAAAAAAAAAAAAAAGAAAAAAAAAAAAPAAgAEAAAA="
  },
  "546d096dcb9b95908bc78ab6a8a8047f21a68af215cc464d9bd15f3b1709983e": {
    "market": "HU",
    "items": 3371,
    "archived": 841,
    "missing": 1,
    "bytes": 3645514,
    "sha256": "9eccdaf8c40a7fb0fe630de24c1c0983a5860b3cdb427541b5d999e8cca69984",
    "exclude": "AABBgjqARoGHP02DAIqAHZkKMEQtHwEBpAUwaBgSaFHhEaAhUV0lDDD7DL8SqHrl698gXCWmFwFJkGTisOzkf//vKwC+wbobT+EtACggSs878EaZI0TACrnJUSyAQAAgFhDAAAYACACADwAAOAAAAAAAYAAAAAB8AAAYwAACIJgG+Hs31wX/AAAAAADgAQAAAAAAAAAAAAAAAABwAIDzPwAAHjwA/ofDDwAA8APABwMAAMAMggAAAAAAAAAAAAAAAAAABkL5sogUCIjA5wAAAAAAMBAAALBDEAAOAAAEBoBwAgAAAAAAAP8B8MP/8XD6DwAAAMAAAKn7A/z/GAAAAACAkeE5GhLCHwQAAAAAAAAAYKCjSXL0DqLDYDVIjOEDwufh70IG/2cABPDPiDAgAMAZyAAAAgQw5ggYBB4gQACIHg8Tjj8KIUEAAAQE8AAAAHA4AAAAAAAAAAAAAAAAAAAwAAAAAAAAABgAAAAAPAAAAPgPAAAAAAOARAD4CMAAAkDwAAgAAAAAAAAAAAAAaAAAAAEAAAA0AMAAAAAAAAAAAgBABQAAAAACKAAAEAAgBAEADBQAAAQAAMAAAAAAAAgBAAIAQAgAAAAAAQAAQEAAAAzAAAAAAAAEABAAAAAAAAAIAAAAAAAAAAAAAAAAAAAAAAAAAIBCAAAAAAAAAAAAAAAAAHwAAAAADAAAAAA="
  },
  "b61fc2dfc435021f574cc60ce9cbd3ad2de6e2b47037036e67137cbbba5f393b": {
    "market": "GR",
    "items": 3558,
    "archived": 1023,
    "missing": 22,
    "bytes": 5748466,
    "sha256": "3cc5e02c74fbd32364becf7c5eb9c98bbbdda128acf5286d53a6b2c94373d0d5",
    "exclude": "gAgSAgAAAAAACTBQBtADaBR4+MlpGgIUAR8EoS8gU9QCDE+Mtnx4IBAg0gFMDQ8JatHwCDQkqlvCALPP8CuBqle+/g3CKzG9CCgNBCRNHM4u//t/XwHwDe6Os/AWABQQpecdAQAI++FbAjApgOAQZSUACLxRc4QIWCE3OcUBgABERwIAYMQCAgDwYA4f4AEAAAIAAADABzAAPwAAAAAABgAAAPgAAAAABjAAgf/x7xuYHwAAAAAAwAMAAAAAAAAAAAAOAAAAAAA4QIDzPwAA/uAB/A+HHwAA4AfwYQAAAMwAQQAAAAD+PwAAAAAAgAEADEL5ZRkpEJDA5wAAAABgAACAAAAAANghCIADAAgGIKdBcAMAMAAAAAAAwH8A/PB/PJz9BwAAAGAAgNT9Af5/DAAAAADAyPAcGy0YhRwSQAEIgcAfBAAAAAAAAAAAAPPQ0SQ5egfRYbAaJMbwAWEAwACA8/DvhQx8/zMAAvhnRBiw4DDbQ0MRcACcBwYAB0AAyCzAAAAIACEAAAAHQIBF5ggYBDxAgAAQ4ONhwvFHEcJcGgQACRAAAAEBAICHAQAAAAAAwAMAPACAwxkAAAAAAAAAAAAAAAAAAMAAAAAAAAAAAAAAAAAAAAAM/gAAEADwAAAAAAg2AAEAYAIA0IEAAMAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIADwAEAAAAAAAAAAACAAQAAAAAAAAAAAAAAAAAAAAAAAAAA4APAAAAAAAAA+AEAAAAwAAAAPAAA"
  }
};
const sha = (data: string) => createHash("sha256").update(data).digest("hex");

export async function auditedPreview(request: Request, kind: "xml" | "report", manifest: {
  market:string; items:number; sha256:string; report_sha256:string
}, headers: Record<string,string>, stream: ReadableStream<Uint8Array>) {
  const rule = rules[manifest.sha256];
  if (!rule || rule.market !== manifest.market) throw Error("Snapshot does not match market");
  if (manifest.items !== rule.items + rule.archived + rule.missing) throw Error("Unexpected preview count");
  const source = await new Response(stream).text();
  const isXml = kind === "xml";
  if (sha(source) !== (isXml ? manifest.sha256 : manifest.report_sha256)) throw Error("Unexpected snapshot");
  let output: string;
  if (isXml) {
    const mask = Buffer.from(rule.exclude, "base64");
    let index = 0;
    output = source.replace(/<item>[\s\S]*?<\/item>/g, item => {
      const i = index++;
      return mask[i >> 3] & (1 << (i % 8)) ? "" : item;
    });
    if (index !== manifest.items || sha(output) !== rule.sha256 || Buffer.byteLength(output) !== rule.bytes)
      throw Error("Unexpected output");
  } else {
    const report = JSON.parse(source);
    // Keep source diagnostics identifiable; never present the old preflight as a new run.
    const key = "favi_" + rule.market.toLowerCase() + "_preflight_audit";
    report.source_preflight = { xml: report.xml_preflight_audit, favi: report[key] };
    report.xml_preflight_audit = { ...report.xml_preflight_audit, items: rule.items, unique_ids: rule.items };
    report[key] = { ...report[key], items: rule.items, warnings_scope: "Original source snapshot, before status filtering" };
    report.shopify_status_check = { date: "2026-12-20", source_items: manifest.items,
      archived_removed: rule.archived, missing_removed: rule.missing, source_sha256: manifest.sha256 };
    report.xml_items = rule.items;
    report.sha256 = rule.sha256;
    output = JSON.stringify(report);
  }
  const hash = isXml ? rule.sha256 : sha(output);
  headers["ETag"] = '"sha256-' + hash + '"';
  headers["X-Content-SHA256"] = hash;
  headers["X-Feed-Items"] = String(rule.items);
  headers["Last-Modified"] = "Sun, 20 Dec 2026 13:18:00 GMT";
  if (request.headers.get("if-none-match") === headers.ETag) return new Response(null, {status:304, headers});
  headers["Content-Length"] = String(Buffer.byteLength(output));
  // Stream to support XML previews exceeding the buffered response size limit.
  return new Response(new Blob([output]).stream(), {headers});
}

export function needsStatusCheck(hash:string) { return !!rules[hash]; }

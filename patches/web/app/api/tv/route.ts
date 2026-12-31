import { GET as library } from '../social/library/route'
import type { Entry } from '../../../lib/socialLibrary'
type Asset = {clip?:string;mood?:boolean;libraryImage?:string}
async function mediaIndex(){
 const response=await library()
 if(!response.ok) throw Error('library offline')
 const {entries}=await response.json() as {entries:Entry[]}
 const assets=new Map<string,Asset>(),handles=new Set<string>()
 for(const e of entries.slice().reverse()){
 if(!e.tvEnabled||!e.rights||!e.tvVariant||!e.media)continue
 const url=new URL(e.url)
 const handle=decodeURIComponent(url.pathname.split('/')[2]||'')
 if(url.hostname==='homesector.bg'&&url.pathname.startsWith('/products/')&&valid(handle))handles.add(handle)
 const asset=assets.get(e.tvVariant)||{}
 if(/\.(mp4|webm)$/i.test(new URL(e.media).pathname)){asset.clip=e.media;asset.mood=!!e.tvMood}
 else asset.libraryImage=e.media
 assets.set(e.tvVariant,asset)
 }
 return {assets,handles}
}
import { get, put } from "@vercel/blob";
import QR from "qrcode";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
const key = process.env.VERCEL_ENV==="production"?"tv/yambol-v2.json":"tv-preview/yambol-v2.json" ,
  root = "https://homesector.bg";
type Pin = { id: string; handle: string };
const valid = (s: unknown) =>
  typeof s === "string" && /^[\p{L}\p{N}_-]{1,250}$/u.test(s);
const integer = (n: number, min: number, max: number) =>
  Number.isInteger(n) && n >= min && n <= max;
const idOK = (id: string) => typeof id === "string" && /^\d{8,20}$/.test(id);
function clean(c: any) {
  if (
    !c ||
    !integer(c.page, 1, 101) ||
    !["auto", "manual", "mix"].includes(c.mode) ||
    !integer(c.min, 0, 95) ||
    !integer(c.limit, 1, 30) ||
    !integer(c.sec, 8, 60) ||
    !integer(c.stock, 1, 99) ||
    !Array.isArray(c.pins) ||
    c.pins.length > 30 ||
    !Array.isArray(c.hide) ||
    c.hide.length > 300 ||
    !c.hide.every(idOK) ||
    !c.pins.every((p: Pin) => idOK(p.id) && valid(p.handle)) ||
    new Set(c.pins.map((p: Pin) => p.id)).size !== c.pins.length ||
    typeof c.strict !== "boolean" ||
    typeof c.brand !== "string" ||
    c.brand.length > 90 ||
    !["paper", "ink","cinema"].includes(c.skin)
  )
    throw Error();
  return {
    schedule:c.schedule!==false,
    page: c.page,
    mode: c.mode,
    min: c.min,
    limit: c.limit,
    sec: c.sec,
    stock: c.stock,
    strict: c.strict,
    brand: c.brand,
    skin: c.skin,
    pins: c.pins.map(({ id, handle }: Pin) => ({ id, handle })) as Pin[],
    hide: c.hide as string[],
  };
}
async function config() {
  const r = await get(key, { access: "private", useCache: false });
  if (!r) return clean({schedule:true,page:1,mode:'manual',min:5,limit:12,stock:2,strict:false,skin:'cinema',brand:'',hide:[],sec:15,pins:[{"id": "52097643643147", "handle": "pomoshchna-masa-atmosphera-alix-o38-sm"}, {"id": "53311246532875", "handle": "огледало-за-стена-atmosphera-homy-mdf-70-x-35-cm"}, {"id": "53474774974731", "handle": "декоративна-възглавница-atmosphera-mosai-каре-теракота-30x50-cm"}, {"id": "53462021079307", "handle": "комплект-4-чаши-secret-de-gourmet-ayla-стъкло-35-cl"}]});
  if (r.statusCode !== 200) throw Error();
  return clean(await new Response(r.stream).json());
}
export async function POST(req: Request) {
  if (!req.headers.get("content-type")?.startsWith("application/json"))
    return new Response(null, { status: 415 });
  let cfg;
  try {
    cfg = clean(await req.json());
  } catch {
    return new Response(null, { status: 400 });
  }
  try {
    await put(key, JSON.stringify(cfg), {
      access: "private",
      allowOverwrite: true,
      addRandomSuffix: false,
      contentType: "application/json",
      cacheControlMaxAge: 60,
    });
    return Response.json({ ok: true });
  } catch {
    return new Response(null, { status: 503 });
  }
}
const warehouse = "81609621771";
const yambol = process.env.TV_YAMBOL_LOCATION_ID || "";
const token = process.env.TV_SHOPIFY_ADMIN_TOKEN;
async function inventory(rows: Row[]) {
  if (!token || !idOK(yambol) || yambol === warehouse) return false;
  for (let i = 0; i < rows.length; i += 40) {
    const batch = rows.slice(i, i + 40);
    const query =
      'query($ids:[ID!]!){nodes(ids:$ids){... on ProductVariant{id inventoryItem{tracked wh:inventoryLevel(locationId:"gid://shopify/Location/' +
      warehouse +
      '"){quantities(names:["available"]){quantity}} store:inventoryLevel(locationId:"gid://shopify/Location/' +
      yambol +
      '"){quantities(names:["on_hand","available"]){quantity}}}}}}';
    const r = await fetch(
      "https://homesectorr.myshopify.com/admin/api/2026-10/graphql.json",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Shopify-Access-Token": token,
        },
        body: JSON.stringify({
          query,
          variables: {
            ids: batch.map((x) => "gid://shopify/ProductVariant/" + x.id),
          },
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(7000),
      },
    );
    const d = await r.json();
    if (!r.ok || d.errors) throw Error();
    batch.forEach((v, j) => {
      const a = d.data.nodes[j]?.inventoryItem;
      if (a?.tracked && a.wh && a.store?.quantities?.length === 2) {
        v.qty = a.wh.quantities[0].quantity;
        v.local = Math.max(
          ...a.store.quantities.map((x: { quantity: number }) => x.quantity),
        );
      }
    });
  }
  return true;
}
type Row = {
  id: string;
  handle: string;
  title: string;
  brand: string;
  sku: string;
  price: number;
  old: number;
  photo: string;
  qty: number | null;
  local: number | null;
  qr: string;
  link: string;
};
const scenes: Record<string, number> = {
  "45916941091083":2,"52152253874443":1,"52794949239051":1, "52097643643147": 11,
  "53311246532875": 1,
  "53474774974731": 3,
  "53462021079307": 3,
  "53318559760651": 1,
  "52101878382859": 1,
  "52812907577611": 1,
  "45180476457227": 1,
};
async function read(path: string,assets:Map<string,Asset>) {
  const r = await fetch(root + path, {
    cache: "no-store",
    signal: AbortSignal.timeout(8500),
  });
  if (!r.ok) throw Error();
  const d = await r.json();
  if (!d.products) {
    d.images = d.images.map((src: string) => ({
      src: src.startsWith("//") ? "https:" + src : src,
    }));
    for (const v of d.variants) {
      v.price /= 100;
      v.compare_at_price /= 100;
      if (v.featured_image?.src?.startsWith("//"))
        v.featured_image.src = "https:" + v.featured_image.src;
    }
  }
  return (d.products || [d]).flatMap((p: any) => {
    if (!valid(p.handle)) return [];
    return p.variants.flatMap((v: any) => {
      const id = String(v.id),
        price = Math.round(+v.price * 100),
        old = Math.round(+v.compare_at_price * 100);
      if (!idOK(id) || !v.available || !(price>0 && (old>price||assets.has(id)))) return [];
      const photo =
        p.images[scenes[id]]?.src || v.featured_image?.src || p.images[0]?.src;
      if (!photo?.startsWith("https://cdn.shopify.com/")) return [];
      const href =
        root + "/products/" + encodeURIComponent(p.handle) + "?variant=" + id;
      return [
        {
          id,
          handle: p.handle,
          title: p.title + (v.title === "Default Title" ? "" : " · " + v.title),
          brand: p.vendor || "",
          sku: v.sku || "",
          price,
          old,
          publicPhoto:photo+(photo.includes("?")?"&":"?")+"width=850",
          ...assets.get(id),
          photo: assets.get(id)?.libraryImage || photo + (photo.includes("?") ? "&" : "?") + "width=1150",
          qty: null,
          local: null,
          qr: "",
          link: href + "&utm_source=yambol_tv&utm_medium=qr",
        },
      ];
    });
  }) as Row[];
}
export async function GET(req: Request) {
  try {
    const cfg = await config();
    let mediaFailed=false
    const {assets,handles}=await mediaIndex().catch(()=>{mediaFailed=true;return {assets:new Map<string,Asset>(),handles:new Set<string>()}})
    const params = new URL(req.url).searchParams,
      h = params.get("handle");
    const start = Number(params.get("page") || cfg?.page || 1);
    if ((h !== null && !valid(h)) || !integer(start, 1, 101))
      return new Response(null, { status: 400 });
    const paths = h
      ? ["/products/" + encodeURIComponent(h) + ".js"]
      : Array.from(
          { length: 5 },
          (_, i) => "/products.json?limit=250&page=" + (start + i),
        );
    const rows = new Map<string, Row>();
    let failed = mediaFailed?1:0;
    async function gather(paths: string[]) {
      for (let i = 0; i < paths.length; i += 8) {
        const results = await Promise.allSettled(
          paths.slice(i, i + 8).map(path=>read(path,assets)),
        );
        for (const r of results)
          if (r.status === "fulfilled")
            r.value.forEach((x) => rows.set(x.id, x));
          else failed++;
      }
    }
    await gather(paths);
    if(!h)await gather([...handles].slice(0,20).map(handle=>'/products/'+encodeURIComponent(handle)+'.js'))
    if (!h && cfg?.mode !== "auto")
      await gather([
        ...new Set(
          (cfg?.pins || [])
            .filter((p) => !rows.has(p.id))
            .map((p) => "/products/" + encodeURIComponent(p.handle) + ".js"),
        ),
      ]);
    const list = [...rows.values()];
    let checked = false;
    try {
      checked = await inventory(list);
    } catch {
      for (const x of list) x.qty = x.local = null;
    }
    const code=await QR.toDataURL('https://homesector.bg/yambol', {
        scale: 3,
        margin: 4,
        errorCorrectionLevel: "M",
      });
    return Response.json(
      { cfg, rows: list, checked, failed,code },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json(
      { error: "TV временно не е достъпна" },
      { status: 503 },
    );
  }
}

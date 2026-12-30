import { defaultBrands } from "./socialDefaults";

export type Slot={network:"facebook"|"instagram"; at:string; state:"waiting"|"claimed"|"scheduled"; receipt?:string};
export type Entry = {
  brand: string; url: string; title: string; draft: string; media: string;
  tvMood?:boolean; tvVariant?:string; tvEnabled?:boolean; rights: boolean; approved: boolean;slots?:Slot[];
};

function https(value: string) {
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password;
  } catch { return false; }
}

export function validEntry(e: Entry) {
  return !!e && defaultBrands.some(b => b.name === e.brand)
    && [e.url,e.title,e.media,e.draft].every(s => typeof s === "string")
    && e.url.length <= 2048 && https(e.url) && e.media.length <= 2048 && (!e.media || https(e.media))
    && !!e.title.trim() && e.title.length <= 500 && e.draft.length <= 3000
    && typeof e.rights === "boolean" && typeof e.approved === "boolean"
    && (e.tvMood===undefined||typeof e.tvMood==="boolean")
    && (e.tvEnabled===undefined||typeof e.tvEnabled==="boolean")
    && (e.tvVariant===undefined||(typeof e.tvVariant==="string"&&(!e.tvVariant||/^\d{8,20}$/.test(e.tvVariant))))
    && (!e.tvEnabled||(e.rights&&!!e.tvVariant&&/\.(mp4|webm|jpg|jpeg|png|webp)(\?|$)/i.test(e.media)))
    && (!e.approved || (e.rights && !!e.draft.trim()));
}

export function recordKey(entry: Entry) {
  const url = new URL(entry.url);
  url.hash = "";
  for (const key of Array.from(url.searchParams.keys())) {
    if (/^(utm_|fbclid$|igsh$|gclid$)/i.test(key)) url.searchParams.delete(key);
  }
  url.searchParams.sort();
  return entry.brand + "|" + url.href.replace(/\/$/, "");
}


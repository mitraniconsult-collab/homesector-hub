import {week} from "./socialWeek";
import type {Entry,Slot} from "./socialLibrary";
export function slotsFor(entry:Entry, now=Date.now()):Slot[]{
  const index=week.findIndex(p=>p.url===entry.url && p.brand===entry.brand && p.day);
  if(index<0||!entry.approved||!entry.rights||!entry.media||!entry.draft.trim()||entry.draft.length>2200)return [];
  const item=week[index];
  const photo=new URL(entry.media);
  if(entry.media!==item.photo && (photo.origin!==new URL(item.url).origin || !photo.pathname.includes("/phototheque/") || !/\.(jpe?g|png|webp)$/i.test(photo.pathname)))return [];
  const date=new Date(Date.UTC(2026,11,31+index)).toISOString().slice(0,10);
  const slots:Slot[]=[{network:"facebook",at:date+(index===6?"T12":"T10")+":00:00+02:00",state:"waiting"},
    {network:"instagram",at:date+"T21:00:00+02:00",state:"waiting"}];
  return slots.filter(s=>Date.parse(s.at)>now);
}
export function ready(entry:Entry,slot:Slot,now=Date.now()){
  return slot.state==="waiting" && slotsFor(entry,now).some(s=>s.network===slot.network&&s.at===slot.at);
}

// Standard, non-fragmented Shopify MP4. Preserve video offsets, copy only video samples.
export function silentMp4(buffer:ArrayBuffer){
 const src=new Uint8Array(buffer),d=new DataView(buffer),out=new Uint8Array(src.length);
 const read=(n:number)=>d.getUint32(n);
 const name=(i:number)=>String.fromCharCode(...src.subarray(i,i+4));
 type Box={start:number,end:number,type:string};
 const check=(ok:boolean)=>{if(!ok)throw Error("Неподдържан формат на MP4")};
 function children(parent:Box){
  const boxes:Box[]=[];
  for(let i=parent.start+8;i<parent.end;){
   const size=read(i);check(size>=8 && i+size<=parent.end);
   boxes.push({start:i,end:i+size,type:name(i+4)});i+=size;
  }
  return boxes;
 }
 function one(parent:Box,type:string){
  const a=children(parent).filter(b=>b.type===type);check(a.length===1);return a[0];
 }
 function copy(start:number,end:number){out.set(src.subarray(start,end),start)}
 const root={start:-8,end:src.length,type:"root"};
 const movie=one(root,"moov"),data=one(root,"mdat");
 for(const b of children(root)){
  check(["ftyp","moov","free","mdat"].includes(b.type));
  copy(b.start,b.type==="mdat"||b.type==="free"?b.start+8:b.end);
 }
 let videos=0;
 for(const track of children(movie).filter(b=>b.type==="trak")){
  const media=one(track,"mdia"),handler=one(media,"hdlr");
  if(name(handler.start+16)!=="vide"){
   out.fill(0,track.start+4,track.end);out.set([102,114,101,101],track.start+4);continue;
  }
  videos++;
  const table=one(one(media,"minf"),"stbl"),offsets=one(table,"stco"),map=one(table,"stsc"),sizes=one(table,"stsz");
  const chunks=read(offsets.start+12),rows=read(map.start+12),fixed=read(sizes.start+12),samples=read(sizes.start+16);
  check(rows>0 && chunks>0 && samples>0 && samples<=1000000 && offsets.start+16+chunks*4<=offsets.end && map.start+16+rows*12<=map.end && sizes.start+20+(fixed?0:samples*4)<=sizes.end && read(map.start+16)===1);
  let sample=0,row=0;
  for(let i=1;i<=chunks;i++){
   if(row+1<rows && read(map.start+16+12*(row+1))===i)row++;
   const count=read(map.start+20+12*row),start=read(offsets.start+12+i*4);
   check(count>0 && sample+count<=samples);
   let end=start;
   for(let j=0;j<count;j++){end+=fixed||read(sizes.start+20+4*sample);sample++}
   check(start>=data.start+8 && end<=data.end);copy(start,end);
  }
  check(sample===samples);
 }
 check(videos===1);
 return out;
}
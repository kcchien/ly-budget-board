import '../public/committee-review.js'
import {shareHeading} from './share-heading.mjs'
// 40 × 48、單色 Noto Sans CJK TC 字形。來源與授權見 public/share-font-license.txt。
// 每個字形以四個像素的遮罩套色；固定六種字級的取樣表共用且有界。
const paintTables=new Map()
function paintTable(size) {
  if(paintTables.has(size)) return paintTables.get(size)
  const scale=size/40,width=Math.ceil(40*scale),words=[]
  for(let x=0;x<width;x+=4) {
    const columns=Array.from({length:Math.min(4,width-x)},(_,i)=>Math.min(39,Math.floor((x+i)/scale)))
    const parts=[...new Set(columns.map(gx=>gx>>3))].map(byte=>{
      const masks=new Uint32Array(256)
      for(let bits=0;bits<256;bits++) {
        let mask=0xffffffff
        for(let i=0;i<columns.length;i++) if((columns[i]>>3)===byte && (bits&(128>>(columns[i]&7)))) mask&=~(255<<(i*8))
        masks[bits]=mask
      }
      return {byte,masks}
    })
    words.push(parts)
  }
  const table={words,rows:Array.from({length:Math.ceil(48*scale)},(_,py)=>Math.min(47,Math.floor(py/scale))*5)}
  paintTables.set(size,table)
  return table
}
// 固定取樣表於執行個體初始化時建立，不在每張圖卡重算。
for(const size of [36,54,28,42,32,24]) paintTable(size)

// 固定 Huffman 碼只編連續同色位元組，不搜尋整張圖的重複字串。
// 工作量與固定 1200 × 630 畫布成正比，避免通用壓縮器的請求端成本。
const fixedCodes=Array.from({length:288},(_,symbol)=>{
  const length=symbol<144?8:symbol<256?9:symbol<280?7:8
  let code=symbol<144?48+symbol:symbol<256?400+symbol-144:symbol<280?symbol-256:192+symbol-280,reversed=0
  for(let bit=0;bit<length;bit++) {reversed=(reversed<<1)|(code&1);code>>>=1}
  return {code:reversed,length}
})
const lengthBases=[3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258]
const runCodes=Array.from({length:259},(_,size)=>{
  let index=0
  while(index<28 && size>=lengthBases[index+1]) index++
  return {symbol:index+257,extra:index<8 || index===28?0:Math.floor(index/4)-1,value:size-lengthBases[index]}
})
function pngZlib(raw) {
  const out=new Uint8Array(raw.length*2+16)
  out.set([0x78,0x01])
  let offset=2,bits=0,count=0,a=1,b=0
  function put(value,length) {
    bits|=value<<count;count+=length
    while(count>=8) {out[offset++]=bits&255;bits>>>=8;count-=8}
  }
  function symbol(value) {const entry=fixedCodes[value];put(entry.code,entry.length)}
  put(3,3) // 最後一個 DEFLATE 固定碼區塊。
  for(let i=0;i<raw.length;) {
    let size=0
    if(i && raw[i]===raw[i-1]) while(size<258 && i+size<raw.length && raw[i+size]===raw[i]) size++
    if(size>=3) {
      const run=runCodes[size]
      symbol(run.symbol);put(run.value,run.extra);put(0,5) // 距離 1，重複前一個位元組。
      i+=size
    } else symbol(raw[i++])
  }
  symbol(256)
  if(count) out[offset++]=bits&255
  for(let start=0;start<raw.length;start+=5552) {
    for(let i=start;i<Math.min(start+5552,raw.length);i++) {a+=raw[i];b+=a}
    a%=65521;b%=65521
  }
  new DataView(out.buffer).setUint32(offset,((b<<16)|a)>>>0)
  return out.subarray(0,offset+4)
}
const ranges=[[32,255],[0x3000,0x30ff],[0x3400,0x9fff],[0xff00,0xffef]]
function glyphIndex(char) {
  const code=char.codePointAt(0)
  let offset=0
  for (const [first,last] of ranges) {
    if (code>=first && code<=last) return offset+code-first
    offset+=last-first+1
  }
  return 31 // 不支援的字元顯示問號，不默默消失。
}
export function wrapText(text,limit) {
  const lines=[]
  let line=''
  for (const char of String(text)) {
    if (char==='\n' || Array.from(line).length===limit) {lines.push(line);line=''}
    if (char!=='\n') line+=char
  }
  if (line) lines.push(line)
  return lines
}
const crcTable=Uint32Array.from({length:256},(_,n)=>{
  for(let k=0;k<8;k++) n=(n&1)?0xedb88320^(n>>>1):n>>>1
  return n>>>0
})
function chunk(type,data) {
  const bytes=new Uint8Array(data.length+12),view=new DataView(bytes.buffer)
  view.setUint32(0,data.length)
  bytes.set(new TextEncoder().encode(type),4);bytes.set(data,8)
  let crc=0xffffffff
  for (const byte of bytes.subarray(4,-4)) crc=crcTable[(crc^byte)&255]^(crc>>>8)
  view.setUint32(bytes.length-4,(crc^0xffffffff)>>>0)
  return bytes
}
export async function renderSharePNG(model,glyphs) {
  if(glyphs.length!==6808320) throw Error('分享字形格式不符')
  const width=1200,height=630,rowSize=1+width,raw=new Uint8Array(rowSize*height)
  const ink=0,paper=1,orange=2
  raw.fill(paper)
  for(let y=0;y<height;y++) raw[y*rowSize]=0
  function rect(x,y,w,h,color) {
    for (let py=Math.max(0,y);py<Math.min(height,y+h);py++)
      raw.fill(color,py*rowSize+1+Math.max(0,x),py*rowSize+1+Math.min(width,x+w))
  }
  rect(0,0,width,100,orange);rect(48,468,1104,4,ink)
  const pixels=new DataView(raw.buffer)
  function text(value,x,y,size) {
    const table=paintTable(size),rows=table.rows,words=table.words
    for(const char of String(value)) {
      const start=glyphIndex(char)*240,tx=Math.round(x)
      for(let py=0;py<rows.length;py++) {
        const ty=Math.round(y)+py
        if(ty<0 || ty>=height) continue
        const source=start+rows[py],target=ty*rowSize+1+tx
        for(let word=0;word<words.length;word++) {
          const parts=words[word]
          let mask=parts[0].masks[glyphs[source+parts[0].byte]]
          if(parts.length===2) mask&=parts[1].masks[glyphs[source+parts[1].byte]]
          if(mask===0xffffffff || mask===-1) continue
          const left=tx+word*4,offset=target+word*4
          if(left>=0 && left+4<=width) pixels.setUint32(offset,pixels.getUint32(offset,true)&mask,true)
          else for(let i=0;i<4;i++) if(left+i>=0 && left+i<width && !((mask>>>(i*8))&255)) raw[offset+i]=ink
        }
      }
      x+=size*(char.codePointAt(0)<256?.6:1)
    }
  }
  text('國會進行式｜一起查原文',48,22,36)
  // 和分享文字共用完整標題規則，議案不借用預算卡的後備名稱。
  const heading=shareHeading(model.kind,model.heading,model.category)
  const title=model.review && Array.from(heading).length>20?'委員會｜完整名稱請見分享頁':heading
  const titleLength=Array.from(title).length
  wrapText(title,titleLength>20?Math.ceil(titleLength/2):20).forEach((line,i)=>text(line,48,122+i*60,54))
  if(model.review) {
    text([model.review.state,model.review.missing].filter(Boolean).join('。'),48,208,28)
    const wrapped=rows=>rows.flatMap(row=>wrapText(row,45))
    const lines=wrapped(globalThis.CommitteeReview.fit(model.review.records,rows=>wrapped(rows).length<=7))
    lines.forEach((line,i)=>text(line,48,250+i*30,24))
  } else {
    text(model.identity,48,260,28)
    const stateLines=wrapText(model.state,26)
    const state=stateLines.length<=3?stateLines:['來源列有程序紀錄，請開啟原文核對']
    state.forEach((line,i)=>text(line,48,304+i*50,42))
    if (state.length<=2 && model.cardNote) text(Array.from(model.cardNote).length<=38?model.cardNote:'請開啟卡片，核對程序與原始文件。',48,420,28)
  }
  text('資料日期 '+model.date,48,486,32)
  wrapText(model.warning,34).forEach((line,i)=>text(line,48,534+i*38,32))
  // 三色索引只需 2 位元；壓縮資料量減為四分之一，解碼後像素不變。
  const packedRow=1+width/4,packed=new Uint8Array(packedRow*height)
  for(let y=0;y<height;y++) for(let x=0;x<width;x+=4) {
    const word=pixels.getUint32(y*rowSize+1+x,true)
    packed[y*packedRow+1+x/4]=((word&3)<<6)|(((word>>>8)&3)<<4)|(((word>>>16)&3)<<2)|((word>>>24)&3)
  }
  const zipped=pngZlib(packed)
  const header=new Uint8Array(13),view=new DataView(header.buffer)
  view.setUint32(0,width);view.setUint32(4,height);header[8]=2;header[9]=3
  return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('PLTE',new Uint8Array([20,19,16,255,254,250,255,98,25])),chunk('IDAT',new Uint8Array(zipped)),chunk('IEND',new Uint8Array())],{type:'image/png'})
}

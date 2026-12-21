import {shareHeading} from './share-heading.mjs'
// 40 × 48、單色 Noto Sans CJK TC 字形。來源與授權見 public/share-font-license.txt。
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
  const width=1200,height=630,rowSize=1+width,raw=new Uint8Array(rowSize*height)
  const ink=0,paper=1,orange=2
  raw.fill(paper)
  for(let y=0;y<height;y++) raw[y*rowSize]=0
  function rect(x,y,w,h,color) {
    for (let py=Math.max(0,y);py<Math.min(height,y+h);py++)
      raw.fill(color,py*rowSize+1+Math.max(0,x),py*rowSize+1+Math.min(width,x+w))
  }
  rect(0,0,width,100,orange);rect(48,468,1104,4,ink)
  function text(value,x,y,size,color=ink) {
    const advance=size,scale=size/40
    for (const char of String(value)) {
      const start=glyphIndex(char)*240
      for(let py=0;py<Math.ceil(48*scale);py++)
        for(let px=0;px<Math.ceil(40*scale);px++) {
          const gx=Math.min(39,Math.floor(px/scale)),gy=Math.min(47,Math.floor(py/scale))
          if (glyphs[start+gy*5+(gx>>3)]&(128>>(gx&7))) {
            const tx=Math.round(x)+px,ty=Math.round(y)+py
            if(tx<0 || tx>=width || ty<0 || ty>=height) continue
            raw[ty*rowSize+1+tx]=color
          }
        }
      x+=advance*(char.codePointAt(0)<256?.6:1)
    }
  }
  text('國會進行式｜一起查原文',48,22,36)
  // 和分享文字共用完整標題規則，議案不借用預算卡的後備名稱。
  const title=shareHeading(model.kind,model.heading,model.category)
  const titleLength=Array.from(title).length
  wrapText(title,titleLength>20?Math.ceil(titleLength/2):20).forEach((line,i)=>text(line,48,122+i*60,54))
  text(model.identity,48,260,28)
  const stateLines=wrapText(model.state,26)
  const state=stateLines.length<=3?stateLines:['來源列有程序紀錄，請開啟原文核對']
  state.forEach((line,i)=>text(line,48,304+i*50,42))
  if (state.length<=2 && model.cardNote) text(Array.from(model.cardNote).length<=38?model.cardNote:'請開啟卡片，核對程序與原始文件。',48,420,28)
  text('資料日期 '+model.date,48,486,32)
  wrapText(model.warning,34).forEach((line,i)=>text(line,48,534+i*38,32))
  const zipped=await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()
  const header=new Uint8Array(13),view=new DataView(header.buffer)
  view.setUint32(0,width);view.setUint32(4,height);header[8]=8;header[9]=3
  return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('PLTE',new Uint8Array([20,19,16,255,254,250,255,98,25])),chunk('IDAT',new Uint8Array(zipped)),chunk('IEND',new Uint8Array())],{type:'image/png'})
}

import {supportedGlyphRanges} from './share-glyph-support.mjs'

export function supportedShareText(value) {
  return typeof value==='string' && value.length>0 && Array.from(value).every(char=>{
    const code=char.codePointAt(0)
    return supportedGlyphRanges.some(([first,last])=>code>=first && code<=last)
  })
}
// 圖卡標題最多兩行，每行 20 字；依實際字形表判斷，不以截字湊版面。
export const fitsShareHeading=value=>supportedShareText(value) && Array.from(value).length<=40
export const agendaCategory=type=>supportedShareText(type) && Array.from(type).length<=22?type:'議案'
export function shareHeading(kind,title,type) {
  if (fitsShareHeading(title)) return title
  if (kind==='agenda') return agendaCategory(type)+'｜完整案名請見原文'
  return (kind==='committees'?'委員會':'預算教學卡')+'｜完整名稱請見原文'
}

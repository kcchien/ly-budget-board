import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {inflateSync} from 'node:zlib'
import vm from 'node:vm'
import {shareTarget,shareModel,sharePage} from '../scripts/share.mjs'

const asset=name=>readFile(new URL('../public/'+name,import.meta.url))

// 解開 PNG 的所有掃描線，避免只驗檔頭卻放過損壞或空白圖示。
function decodePNG(bytes,size) {
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
  assert.equal(bytes.readUInt32BE(16),size)
  assert.equal(bytes.readUInt32BE(20),size)
  assert.equal(bytes[24],8)
  assert.equal(bytes[25],2)
  const chunks=[]
  for(let i=8;i<bytes.length;) {
    const length=bytes.readUInt32BE(i),type=bytes.toString('ascii',i+4,i+8)
    if(type==='IDAT') chunks.push(bytes.subarray(i+8,i+8+length))
    i+=12+length
  }
  const raw=inflateSync(Buffer.concat(chunks)),stride=size*3,pixels=Buffer.alloc(size*stride)
  assert.equal(raw.length,size*(stride+1))
  for(let y=0;y<size;y++) {
    const filter=raw[y*(stride+1)]
    assert.ok(filter<=4)
    for(let x=0;x<stride;x++) {
      const a=x>=3?pixels[y*stride+x-3]:0,b=y?pixels[(y-1)*stride+x]:0,c=y&&x>=3?pixels[(y-1)*stride+x-3]:0
      const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c)
      const predict=[0,a,b,Math.floor((a+b)/2),pa<=pb&&pa<=pc?a:pb<=pc?b:c][filter]
      pixels[y*stride+x]=(raw[y*(stride+1)+1+x]+predict)&255
    }
  }
  const at=(x,y)=>[...pixels.subarray((Math.floor(y*size)*size+Math.floor(x*size))*3,(Math.floor(y*size)*size+Math.floor(x*size))*3+3)]
  assert.deepEqual(at(0,0),[251,85,36])
  // 三根長條、底線與中間留白都要存在。
  for(const [x,y] of [[8/36,18/36],[17/36,16/36],[26/36,12/36],[18/36,28/36]]) assert.ok(at(x,y).every(c=>c<70))
  assert.ok(at(12/36,8/36)[0]>200)
}

test('SVG 沿用頁首橘底黑色長條圖，不受深淺背景影響',async()=>{
  const svg=(await asset('favicon.svg')).toString(),index=(await asset('index.html')).toString()
  assert.match(svg,/viewBox="0 0 36 36"/)
  for(const path of index.match(/<a class="logo"[\s\S]*?<\/svg/)[0].matchAll(/d="([^"]+)"/g)) assert.ok(svg.includes('d="'+path[1]+'"'))
  assert.match(svg,/fill="#000"/)
  assert.ok(!/https?:\/\//.test(svg.replace('http://www.w3.org/2000/svg','')))
})

test('ICO 內含可解碼的 16 與 32 像素圖，Apple Touch 為 180 像素',async()=>{
  const ico=await asset('favicon.ico')
  assert.deepEqual([...ico.subarray(0,6)],[0,0,1,0,2,0])
  for(const [i,size] of [16,32].entries()) {
    const entry=6+i*16,length=ico.readUInt32LE(entry+8),offset=ico.readUInt32LE(entry+12)
    assert.equal(ico[entry],size)
    assert.equal(ico[entry+1],size)
    assert.ok(offset+length<=ico.length)
    decodePNG(ico.subarray(offset,offset+length),size)
  }
  decodePNG(await asset('apple-touch-icon.png'),180)
})

test('首頁與三類分享頁均宣告相同根路徑，不依深連結位置解析',async()=>{
  const context={window:{}}
  vm.runInNewContext((await asset('data.js')).toString(),context)
  const catalog=context.window.BOARD
  const pages=[(await asset('index.html')).toString()]
  for(const [kind,id] of [['board','116-general'],['committees','finance'],['agenda','202110273310000']]) {
    const model=shareModel(shareTarget(kind,id),catalog,{at:new Date().toISOString(),rows:[{id,title:'測試議案',status:'交付審查',type:'法律案'}]})
    pages.push(sharePage(model,'https://example.test'))
  }
  for(const html of pages) {
    assert.match(html,/<link rel="icon" href="\/favicon.ico" sizes="16x16 32x32"/)
    assert.match(html,/<link rel="icon" href="\/favicon.svg" type="image\/svg\+xml" sizes="any"/)
    assert.match(html,/<link rel="apple-touch-icon" href="\/apple-touch-icon.png" sizes="180x180"/)
  }
})

import {mkdir,writeFile} from 'node:fs/promises'
import {makeShareBundle} from './share-snapshot.mjs'
import {checksum} from './publication.mjs'
export async function writeShareBackup(agenda,status,directory='public/share-backup') {
  const bundle=makeShareBundle(agenda,status),hashes={}
  await mkdir(directory,{recursive:true})
  for(const [key,raw] of Object.entries(bundle)) {
    hashes[key]=await checksum(raw)
    await writeFile(directory+'/'+key+'.json',raw)
  }
  await writeFile(directory+'/index.json',JSON.stringify({format:1,at:agenda.at,hashes}))
  console.log('分享備份',Object.keys(bundle).length,'個分片',agenda.rows.length,'個案號')
}

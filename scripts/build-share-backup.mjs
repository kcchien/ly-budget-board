import {mkdir,writeFile,readdir,unlink} from 'node:fs/promises'
import {makeShareBundle,shareShardCount} from './share-snapshot.mjs'
import {checksum} from './publication.mjs'
export async function writeShareBackup(agenda,status,directory='public/share-backup') {
  const bundle=makeShareBundle(agenda,status),hashes={}
  await mkdir(directory,{recursive:true})
  for(const file of await readdir(directory)) if(/^share-[0-9a-f]{2}\.json$/.test(file) && !Object.hasOwn(bundle,file.slice(0,-5)))
    await unlink(directory+'/'+file)
  for(const [key,raw] of Object.entries(bundle)) {
    hashes[key]=await checksum(raw)
    await writeFile(directory+'/'+key+'.json',raw)
  }
  await writeFile(directory+'/index.json',JSON.stringify({format:1,shards:shareShardCount,at:agenda.at,hashes}))
  console.log('分享備份',Object.keys(bundle).length,'個分片',agenda.rows.length,'個案號')
}

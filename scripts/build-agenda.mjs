import {writeFile} from 'node:fs/promises'
import {collectAgenda} from './agenda.mjs'
const data = await collectAgenda()
console.log(data.at, data.rows.length, '議案')
await writeFile('public/agenda.json', JSON.stringify(data))

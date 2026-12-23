// Emit an explicit static allowlist. No dynamic responses or API calls go into this cache.
import {readdir,readFile,writeFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {mxProtocol} from '../google/engine.js'
const {version}=JSON.parse(await readFile('package.json','utf8'))
const urls=['/index.html','/manifest.webmanifest','/favicon.png','/mx-light-horizontal.png','/mx-dark-horizontal.png','/icon-192.png','/icon-512.png','/urbanist.woff2',
 ...(await readdir('dist/assets')).filter(x=>/\.(js|css|woff2)$/.test(x)&&!x.startsWith('reference-')).sort().map(x=>'/assets/'+x)]
const hash=createHash('sha256')
for(const url of urls)hash.update(await readFile('dist'+url))
const cache='montx-shell-'+hash.digest('hex').slice(0,16)
const body=await readFile('scripts/worker.js','utf8')
await writeFile('dist/sw.js','const cacheName='+JSON.stringify(cache)+',urls='+JSON.stringify(urls)+';\n'+body)
await writeFile('dist/release.json',JSON.stringify({version,protocol:mxProtocol}))

import {readFile,writeFile} from 'node:fs/promises'
const [classic,ops,engine,releases,adapter]=await Promise.all(['classic','operations','engine','releases','bridge'].map(file=>readFile('google/'+file+'.js','utf8')))
const panel=await readFile('google/setup-panel.html','utf8')
const code='// MontX Nexus | Field workspace | Paste this whole file into Code.gs in a NEW, private Google Sheet.\n'+
  '// Save, reload the Sheet, then open MontX Nexus > Setup and site access. Use only test information.\n\n'+
  classic.replace(/^export /gm,'')+'\n'+ops.replace(/^import .*$/gm,'').replace(/^export /gm,'')+'\n'+engine.replace(/^import .*$/gm,'').replace(/^export /gm,'')+'\n'+releases+'\n'+adapter+'\nconst mxSetupMarkup_='+JSON.stringify(panel)+';\n'
for (const file of ['google/Code.gs','public/MontX-Code.gs.txt']){
  if(await readFile(file,'utf8').catch(()=>'')!==code)await writeFile(file,code)
}

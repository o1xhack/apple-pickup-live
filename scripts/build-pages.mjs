import {cp,readFile,readdir,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {mergeRedirects} from './pages-redirects.mjs';
const frozen = process.argv.includes('--archive');
await cp('dist','pages-dist',{recursive:true});
for(const name of ['_worker.js','_routes.json'])await rm('pages-dist/'+name,{force:true});
async function htmlFiles(dir){const files=[];for(const entry of await readdir(dir,{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory())files.push(...await htmlFiles(path));else if(entry.name.endsWith('.html'))files.push(path)}return files}
const snippet = frozen
  ? '<script>globalThis.APP_ARCHIVED=true;</script>'
  : '<script>globalThis.APP_API_ORIGIN="https://apple-pickup-live.o1xhack.workers.dev";</script>';
if (frozen) {
  await cp('state.local/retired/public', 'pages-dist/data/archive', {recursive: true});
}
for (const file of await htmlFiles('pages-dist')) {
  let html = await readFile(file, 'utf8');
  if (!html.includes('</head>')) continue;
  html = html.replace('</head>', snippet + '</head>');
  if (frozen) {
    html = html.replace('<body>', '<body><aside id="archive-notice" class="archive-notice">The data is preserved here and is no longer being updated.</aside>');
    html = html.replaceAll('Connecting to scanner', 'Saved snapshot');
    html = html.replaceAll('Live stock', 'Saved stock').replaceAll('实时库存', '库存快照');
  }
  await writeFile(file, html);
}
let existing='';try{existing=await readFile('pages-dist/_redirects','utf8')}catch(error){if(error.code!=='ENOENT')throw error}
await writeFile('pages-dist/_redirects',mergeRedirects(existing));

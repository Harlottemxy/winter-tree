// No network or npm install. Build either sample cards, a numbered photo folder,
// or an existing AES-GCM album. Never include the online link/key in a build.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { gzipSync } = require('node:zlib');
const root = path.join(__dirname, '..');
const src = file => fs.readFileSync(path.join(root, 'src', file), 'utf8');
const vendor = file => fs.readFileSync(path.join(root, 'vendor', file));
const b64 = bytes => bytes.toString('base64');
const jpg = bytes => 'data:image/jpeg;base64,' + b64(bytes);

function fromArchive(folder) {
  const key = Buffer.from(fs.readFileSync(path.join(folder, '.private-key'), 'utf8').trim(), 'base64url');
  function open(name) {
    const data = fs.readFileSync(path.join(folder, 'snowletter/dist/photos', name + '.bin'));
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, data.subarray(0, 12));
    decipher.setAuthTag(data.subarray(-16));
    return Buffer.concat([decipher.update(data.subarray(12, -16)), decipher.final()]);
  }
  const photos = JSON.parse(open('album').toString('utf8')).map(({title,src},i) =>
    ({title,src,full:jpg(open(i))}));
  return { photos, music:b64(open('music')), musicTitle:'慢倍速' };
}

function fromFolder(folder,musicFolder=folder) {
  const names = fs.readdirSync(folder, {withFileTypes:true}).filter(f=>f.isFile()).map(f=>f.name);
  const images = names.filter(name=>/^\d+.*\.(jpe?g|webp|png)$/i.test(name))
    .sort((a,b)=>parseInt(a,10)-parseInt(b,10)||a.localeCompare(b,'zh-CN'));
  const songs = fs.readdirSync(musicFolder,{withFileTypes:true}).filter(f=>f.isFile()&&/\.mp3$/i.test(f.name)).map(f=>f.name);
  if (songs.length>1) throw Error('素材目录最多放一首 MP3。');
  const photos=images.map((file,i)=>{
    const title=path.parse(file).name.replace(/^\d+[\s_.-]*/,'') || '回忆 '+(i+1);
    const kind=path.extname(file).slice(1).toLowerCase().replace(/^jpg$/,'jpeg');
    const full='data:image/'+kind+';base64,'+b64(fs.readFileSync(path.join(folder,file)));
    return {title,full};
  });
  return {photos,music:songs.length?b64(fs.readFileSync(path.join(musicFolder,songs[0]))):null,musicTitle:songs.length?path.parse(songs[0]).name:null};
}

function demo() {
  const colors=['#074344','#222b55','#503455','#743a40'];
  const photos=Array.from({length:27},(_,i)=>{
    const n=String(i+1).padStart(2,'0');
    const card='<svg xmlns="http://www.w3.org/2000/svg" width="720" height="900">'+
      '<rect width="720" height="900" fill="'+colors[i%4]+'"/>'+
      '<g text-anchor="middle" fill="#ffe4a7" font-family="serif">'+
      '<text x="360" y="265" font-size="80">✧</text>'+
      '<text x="360" y="545" font-size="260">'+n+'</text>'+
      '<text x="360" y="710" font-size="42">Merry Christmas</text></g></svg>';
    return {title:'示例回忆 '+n,full:'data:image/svg+xml;base64,'+b64(Buffer.from(card))};
  });
  return {photos,music:null};
}

const [mode='--local',folder,...rest]=process.argv.slice(2);
if(rest.length || !['--local','--demo','--media','--archive'].includes(mode) ||
    (['--local','--demo'].includes(mode) ? folder!==undefined : !folder)){
  throw Error('node tools/build.cjs [--demo | --media <素材目录> | --archive <在线版项目根目录>]');
}
const album = mode==='--local' ? fromFolder(path.join(root,'photos'),path.join(root,'music')) :
  mode==='--demo'? demo():mode==='--media'?fromFolder(folder):fromArchive(folder);
if(!album.photos.length || album.photos.length>27)throw Error('在 photos 中放 1 至 27 张带数字前缀的图片。仅体验功能可运行 node tools/build.cjs --demo。');
const assets = {};
for(const name of ['vision_bundle.mjs','vision_wasm_internal.js','vision_wasm_nosimd_internal.js',
    'vision_wasm_internal.wasm','vision_wasm_nosimd_internal.wasm','hand_landmarker.task']){
  const binary=/\.(wasm|task)$/.test(name);
  assets[name]=b64(binary?vendor(name+'.bin'):gzipSync(vendor(name)));
}
const css=src('style.css')
  .replace('night.webp','data:image/webp;base64,'+b64(fs.readFileSync(path.join(root,'src/night.webp'))))
  .replace('files/great-vibes-latin-400-normal.woff2','data:font/woff2;base64,'+b64(vendor('great-vibes-latin-400-normal.woff2')));
const data=JSON.stringify({album,assets}).replaceAll('<','\\u003c');
const licenses=['FONT-LICENSE.txt','APACHE-LICENSE.txt'].map(name=>vendor(name).toString()).join('\n');
const page=src('index.html')
  .replace('<!-- STYLE -->',()=>'<style>'+css+'</style>')
  .replace('<!-- BUNDLE -->',()=>'<script>const offline='+data+';</script>\n'+
    ['scene.js','app.js','gesture.js'].map(name=>'<script>\n'+src(name)+'\n</script>').join('\n'))
  +'\n<!--\n'+licenses.replaceAll('--','- -')+'\n-->\n';
const out=path.join(root,'out');
fs.mkdirSync(out,{recursive:true});
const target=path.join(out,mode==='--demo'?'demo.html':'Christmas.html');
fs.writeFileSync(target,page);
console.log(path.basename(target),album.photos.length+' photos',album.music?'with music':'without music',Buffer.byteLength(page)+' bytes');

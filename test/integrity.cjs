const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {gunzipSync}=require('node:zlib');
const root=path.join(__dirname,'..');
const body=fs.readFileSync(path.join(root,'out/demo.html'),'utf8');
assert(!body.includes('<script src='));
assert(!body.includes('<!-- BUNDLE -->'));
const data=JSON.parse(body.split('const offline=')[1].split(';</script>')[0]);
assert.equal(data.album.photos.length,27);
assert(data.album.photos.every(p=>p.full.startsWith('data:image/svg+xml;base64,')));
assert.equal(data.album.music,null);
assert.equal(Object.keys(data.assets).length,6);
for(const [name,value] of Object.entries(data.assets)){
  const unpacked=gunzipSync(Buffer.from(value,'base64'));
  assert(unpacked.length>100000,name);
  if(name.endsWith('.wasm'))assert(WebAssembly.validate(unpacked),name);
}
console.log('Demo and bundled hand recognition assets OK.');

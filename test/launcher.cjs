'use strict';
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const path=require('node:path');
const assert=require('node:assert/strict');
async function main(){
 const host=spawn(path.join(__dirname,'../out/LocalTree.exe'),['--test'],{windowsHide:true});
 const done=once(host,'exit');
 host.stderr.pipe(process.stderr);
 try{
   const [line]=await once(host.stdout,'data');
   const url=line.toString().trim();
   assert.match(url,/^http:\/\/127\.0\.0\.1:\d+\/[a-f0-9]{32}\/tree$/);
   assert.equal((await fetch(new URL('/photos/1.jpg',url))).status,404);
   const test=spawn(process.execPath,[path.join(__dirname,'offline.cjs'),url,process.argv[2]||'chrome'],{stdio:'inherit',windowsHide:true});
   const [result]=await once(test,'exit');
   assert.equal(result,0);assert.equal((await done)[0],0);
   console.log('Local launcher served just one page and exited');
 }finally{if(host.exitCode===null)host.kill()}
}
main().catch(e=>{console.error(e);process.exitCode=1});

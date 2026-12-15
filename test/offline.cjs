'use strict';
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const target=process.argv[2]||path.join(__dirname,'../out/demo.html');
const loopback=target.startsWith('http://127.0.0.1:');
const url=loopback?target:pathToFileURL(path.resolve(target)).href;
async function check(channel){
 const browser=await chromium.launch({channel,headless:true,args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
 try{
   const ctx=await browser.newContext({offline:!loopback,viewport:{width:1200,height:815}});
   const p=await ctx.newPage(),requested=[],errors=[];
   p.setDefaultTimeout(14000);
   p.on('request',r=>{if(/^https?:/.test(r.url()))requested.push(r.url())});
   p.on('pageerror',e=>errors.push(e.message.slice(0,180)));
   p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,170))});
   await p.goto(url);
   const count=await p.locator('.orb').count();
   assert(count>0);
   assert(!await p.isVisible('#nodes'));
   const initial=await p.evaluate(()=>scene.angle);
   await p.waitForTimeout(600);
   assert.notEqual(await p.evaluate(()=>scene.angle),initial);
   console.log(channel,count,'nodes, rotating, secure context',await p.evaluate(()=>isSecureContext));
   await p.click('#handsBtn');await p.click('#enable');
   await p.waitForFunction(()=>/镜头前|启动失败|权限|受限|未找到|占用|新版/.test(document.getElementById('feedback').textContent)&&!document.getElementById('feedback').textContent.startsWith('请允许使用'));
   await p.waitForTimeout(700);
   const status=await p.locator('#feedback').textContent();
   console.log('tracker:',status);
   assert(status.includes('镜头前'));
   await p.click('#handsBtn');
   assert(await p.evaluate(()=>document.querySelector('#camera').srcObject===null));
   if(await p.isVisible('#music')){
     await p.waitForFunction(()=>track.currentTime>0.2&&!track.paused);
     assert(await p.evaluate(()=>track.loop&&track.playbackRate===1));
     await p.click('#music');assert(await p.evaluate(()=>track.paused));
     await p.click('#music');console.log('audio',Math.round(await p.evaluate(()=>track.duration)),'s');
   }
   await p.mouse.click(590,382);await p.waitForTimeout(650);
   assert(await p.isVisible('#nodes'));
   await p.locator('.orb').last().click();
   await p.waitForSelector('#modal');
   assert.equal(await p.evaluate(()=>current),count-1);
   for(let i=0;i<count;i++){
     await p.waitForFunction(()=>document.getElementById('loading').hidden&&document.getElementById('photo').naturalWidth>0);
     await p.keyboard.press('ArrowUp')
   }
   await p.keyboard.press('Escape');
   assert(!await p.isVisible('#modal'));
   assert.deepEqual(errors,[]);assert.deepEqual(requested,loopback?[url]:[]);
   console.log('all photos decoded; no external requests');
 }finally{await browser.close()}
}
check(process.argv[3]||'chrome').catch(e=>{console.error(e);process.exitCode=1});

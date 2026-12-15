const {chromium}=require('playwright'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
 const p=await browser.newPage({offline:true,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
 p.on('pageerror',e=>console.error(e.message));
 await p.goto(pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'../out/demo.html'))).href);await p.waitForSelector('.orb',{state:'attached'});
 await p.evaluate(()=>{
   const send=handControls();let time=500;
   window.move=(type,x=.5,y=.55,dt=100)=>{
     const points=Array.from({length:21},()=>({x,y}));
     points[0]={x,y:y+.15};
     for(const i of [8,12,16,20]){
       points[i-2]={x,y:y-.02};points[i]={x,y:type==='fist'?y+.06:y-.15}
     }
     points[4]={x:x-.14,y};
     if(type==='pinch')points[4]=points[8];
     send(points,time+=dt)
   }
   move('open');move('open',.5,.55,260)
 });
 await p.waitForTimeout(750);assert(await p.isVisible('#nodes'));
 await p.evaluate(()=>{move('pinch',.5,.55,900);move('pinch')});await p.waitForSelector('#modal');
 const index=await p.evaluate(()=>current);
 for(const [x,y,k] of [[.78,.55,1],[.5,.29,2],[.26,.55,1],[.5,.81,0]]){
   const now=await p.evaluate(([x,y])=>{move('open',.5,.55,1050);move('open',x,y,160);return current},[x,y]);
   assert.equal(now,(index+k)%27)
 }
 await p.evaluate(()=>{move('fist',.5,.55,1050);move('fist',.5,.55,440)});
 assert(!await p.isVisible('#modal'));console.log('open, pinch, 4 waves, fist successful');
 const top=p.locator('.orb').last();
 await top.hover();await p.waitForTimeout(750);await p.mouse.move(6,185);await p.waitForTimeout(1450);assert(!await p.isVisible('#modal'));
 await top.hover();await p.waitForTimeout(2250);assert(await p.isVisible('#modal'));assert.equal(await p.evaluate(()=>current),26);
 console.log('hover, cancel, star OK')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

'use strict';
// MediaPipe outputs one set of 21 landmarks. Mirroring makes the cursor behave like a mirror.
function handControls(){
 let since=0,pose='',triggered=false,blockUntil=0,trail=[],aim=null,lostAt=0,pointing=false;
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
 function feedback(t){if($('feedback').textContent!==t)$('feedback').textContent=t}
 function resetAim(){
   $('cursor').hidden=true;
   if(pointing)cancel();
   pointing=false;aim=null
 }
 function update(hand,ms){
   if(!hand){
     if(!lostAt)lostAt=ms;
     if(ms-lostAt>220){
       trail=[];pose='';resetAim();feedback('请把一只手放在镜头前')
     }
     return
   }
   lostAt=0;
   const size=Math.max(.035,distance(hand[0],hand[9]));
   const fingers=[8,12,16,20].filter(i=>distance(hand[i],hand[0])>distance(hand[i-2],hand[0])+size*.25);
   const pinch=distance(hand[4],hand[8])/size<.35;
   const next=pinch&&fingers.length>0?'pinch':fingers.length===0?'fist':fingers.length>=3?'open':fingers.includes(8)?'aim':'other';
   if(next!==pose){since=ms;pose=next;triggered=false;trail=[]}
   if(ms<blockUntil){resetAim();trail=[];return}
   const center={x:1-hand[9].x,y:hand[9].y,ms};
   if(pose==='open'&&zoom>1.04){
     trail=trail.filter(v=>ms-v.ms<430);trail.push(center);
     const dx=center.x-trail[0].x,dy=center.y-trail[0].y;
     const delta=Math.abs(dx)>Math.abs(dy)?dx:dy;
     if(Math.abs(delta)>.165&&photos.length){
       const dir=-Math.sign(delta);
       view(modal.hidden?(dir>0?0:photos.length-1):current+dir);
       feedback(dir>0?'下一张':'上一张');
       trail=[];blockUntil=ms+780;resetAim();return
     }
   }else trail=[];
   if(pose==='fist'){
     resetAim();feedback('握拳返回');
     if(!triggered&&ms-since>350){
       if(!modal.hidden)closeView();else expand(1);
       triggered=true;blockUntil=ms+600
     }
     return
   }
   if(zoom<=1.04&&modal.hidden){
     feedback('五指张开，放大圣诞树');
     if(pose==='open'&&!triggered&&ms-since>180){
       expand();triggered=true;blockUntil=ms+600
     }
     return
   }
   if(!modal.hidden){resetAim();feedback('左 / 上挥下一张，右 / 下挥上一张 · 握拳返回');return}
   if(pose==='pinch'){
     if(triggered)return;
     if(ms-since<70)return;
     const target=selected||nearest();
     if(target){view(+target.dataset.index);blockUntil=ms+500;triggered=true;resetAim()}
     return
   }
   if(pose==='aim'){
     const x=clamp((.83-hand[8].x)/.66,0,1)*innerWidth;
     const y=clamp((hand[8].y-.1)/.68,0,1)*innerHeight;
     aim=aim?{x:aim.x*.57+x*.43,y:aim.y*.57+y*.43}:{x,y};
     const cursor=$('cursor');cursor.hidden=false;cursor.style.left=aim.x+'px';cursor.style.top=aim.y+'px';
     const target=nearest(aim);
     pointing=true;
     if(target){
       const rect=target.getBoundingClientRect();
       select(target,rect.left+rect.width/2,rect.top+rect.height/2);
       feedback('捏合打开，或停留 2 秒')
     }else{cancel();feedback('移动食指对准照片')}
   }else{resetAim();feedback('食指指向照片 · 捏合打开 · 挥手翻页 · 握拳返回')}
 }
 function nearest(pos){
   let result=null,min=Infinity;
   for(const el of document.querySelectorAll('.orb:not([hidden])')){
     const b=el.getBoundingClientRect(),x=b.left+b.width/2,y=b.top+b.height/2;
     if(x<0||y<0||x>innerWidth||y>innerHeight)continue;
     const d=Math.hypot(x-(pos?.x??innerWidth/2),y-(pos?.y??innerHeight/2));
     if(d<min&&(!pos||d<b.width*.8+15)){result=el;min=d}
   }
   return result
 }
 return update
}
// Load the same version of the model and runtime from memory on file:// and loopback.
async function openHandTracker(){
 const urls=[];
 async function unpack(name){
   const bytes=Uint8Array.from(atob(offline.assets[name]),ch=>ch.charCodeAt(0));
   const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
   return new Uint8Array(await new Response(stream).arrayBuffer())
 }
 async function url(name,type){
   const value=URL.createObjectURL(new Blob([await unpack(name)],{type}));
   urls.push(value);return value
 }
 try{
   const {HandLandmarker,FilesetResolver}=await import(await url('vision_bundle.mjs','text/javascript'));
   const files=await FilesetResolver.forVisionTasks('');
   const leaf=path=>path.split('/').pop();
   const [wasmLoaderPath,wasmBinaryPath,modelAssetBuffer]=await Promise.all([
     url(leaf(files.wasmLoaderPath),'text/javascript'),
     url(leaf(files.wasmBinaryPath),'application/wasm'),
     unpack('hand_landmarker.task')
   ]);
   return await HandLandmarker.createFromOptions({wasmLoaderPath,wasmBinaryPath},{
     baseOptions:{modelAssetBuffer},runningMode:'VIDEO',numHands:1,
     minHandDetectionConfidence:.53,minTrackingConfidence:.5
   })
 }finally{urls.forEach(item=>URL.revokeObjectURL(item))}
}
(()=>{
 const button=$('handsBtn'),guide=$('guide'),video=$('camera'),info=$('feedback');
 let stream,tracker,job=0,raf,timeout,lastFrame=0;
 function message(t){info.textContent=t;info.hidden=false}
 function stop(reason){
   job++;cancelAnimationFrame(raf);clearTimeout(timeout);
   stream?.getTracks().forEach(t=>t.stop());stream=null;
   video.pause();video.srcObject=null;video.hidden=true;
   tracker?.close();tracker=null;
   button.setAttribute('aria-pressed','false');button.querySelector('span').textContent='隔空手势';
   info.hidden=true;$('cursor').hidden=true;cancel();
   if(reason){message(reason);timeout=setTimeout(()=>info.hidden=true,6000)}
 }
 button.onclick=()=>{
   if(button.getAttribute('aria-pressed')==='true')stop();
   else guide.hidden=!guide.hidden
 };
 $('dismiss').onclick=()=>guide.hidden=true;
 $('enable').onclick=async()=>{
   guide.hidden=true;
   if(!navigator.mediaDevices?.getUserMedia||!window.isSecureContext||!window.DecompressionStream){
     stop('请用新版 Edge 或 Chrome 打开，或双击本机启动器');return
   }
   clearTimeout(timeout);const id=++job;
   button.setAttribute('aria-pressed','true');button.querySelector('span').textContent='关闭手势';
   message('请允许使用摄像头');
   try{
     const media=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:480},height:{ideal:360}}});
     if(id!==job){media.getTracks().forEach(t=>t.stop());return}
     stream=media;
     stream.getVideoTracks()[0].onended=()=>{if(id===job)stop('摄像头已关闭')};
     video.hidden=false;video.srcObject=stream;await video.play();
     if(id!==job)return;
     message('正在准备手势识别…');
     const model=await openHandTracker();
     if(id!==job){model.close();return}
     tracker=model;const update=handControls();
     message('请把一只手放在镜头前');
     function frame(ms){
       if(id!==job)return;
       if(ms-lastFrame>58&&video.readyState>=2){
         lastFrame=ms;
         try{update(tracker.detectForVideo(video,ms).landmarks[0],ms)}
         catch{stop('手势识别暂停，请重试或直接在屏幕上操作');return}
       }
       raf=requestAnimationFrame(frame)
     }
     raf=requestAnimationFrame(frame)
   }catch(e){
     if(job!==id)return;
     const reasons={
       NotAllowedError:'请允许摄像头权限。若本地文件受限，请双击本机启动器',
       NotFoundError:'未找到摄像头，请检查设备连接',
       NotReadableError:'摄像头可能正被占用，请关闭其他视频应用后重试'
     };
     console.error('Camera or hand tracker initialization failed:',e.name,e.message);
     stop(reasons[e.name]||'手势启动失败，请用新版 Edge 或 Chrome 重试')
   }
 };
 addEventListener('pagehide',()=>stop());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
})();

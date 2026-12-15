'use strict';
const $=id=>document.getElementById(id);
const stage=$('stage'),tree=$('tree'),modal=$('modal'),touch=matchMedia('(pointer:coarse)').matches;
let photos=offline.album.photos,selected,timer,origin,point,zoom=1,panX=0,panY=0,width,height,cx,cy,current=0,returnTo;
const pointers=new Map();
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
let dragged=false,pressed=null,zoomAnim=0,resumeTimer;
if(touch)$('zoomHint').textContent='轻点或双指放大看照片';
function notice(t){$('notice').hidden=false;$('notice').textContent=t}
function init(){
   photos.forEach(photo=>{if(!photo.src)photo.src=photo.full});
   photos.forEach(({src,title},i)=>{
     const btn=document.createElement('button');
     btn.className='orb';btn.dataset.index=i;btn.setAttribute('aria-label',title);
     btn.innerHTML='<span><img alt="" draggable="false"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="47" pathLength="100"/></svg></span>';
     btn.querySelector('img').src=src;
     btn.addEventListener('click',e=>{
       if(e.detail===0)view(i)
     });
     $('nodes').append(btn);
     const tile=document.createElement('button'),img=new Image();
     img.src=src;img.alt=title;tile.append(img);tile.onclick=()=>view(i);$('grid').append(tile)
   });
   $('album').disabled=false;
   layout()
}
function layout(){
 cancel();
 const w=stage.clientWidth,h=stage.clientHeight;
 const top=document.querySelector('header').getBoundingClientRect().bottom+h*.012;
 const bottom=h-58;
 height=Math.min(bottom-top,w*1.55);
 width=Math.min(height*1.2,w*1.108);
 cx=w/2;cy=(top+bottom)/2;
 tree.style.width=width+'px';tree.style.height=height+'px';
 document.querySelectorAll('.orb').forEach((b,i)=>{
   const size=scene.markers[i].size*Math.min(width/1110,height/1100);
   b.style.width=b.style.height=size+'px'
 });
 setZoom(zoom,cx,cy)
}
function release(delay=0){
 clearTimeout(resumeTimer);
 resumeTimer=setTimeout(()=>{if(!selected&&!pointers.size)scene.hold=false},delay)
}
function render(){
 const limitX=Math.max(0,width*.49*zoom-stage.clientWidth*.26),limitY=Math.max(0,height*.47*zoom-stage.clientHeight*.28);
 panX=clamp(panX,-limitX,limitX);panY=clamp(panY,-limitY,limitY);
 if(zoom<=1.04)panX=panY=0;
 const expanded=zoom>1.04;
 tree.style.transform='translate3d('+(cx+panX-width*zoom/2)+'px,'+(cy+panY-height*zoom/2)+'px,0) scale('+zoom+')';
 $('scale').textContent=Math.round(100*zoom)+'%';
 $('world').classList.toggle('zoomed',expanded);
 $('nodes').hidden=$('album').hidden=!expanded;
 scene.speed=expanded?.42:1;
 $('dwell').textContent=expanded?'点击或停留 2 秒':'拖动旋转';
 $('zoomHint').textContent=expanded?'上下拖动查看树顶和树底':touch?'轻点或双指放大看照片':'点击或滚轮放大看照片';
 $('less').disabled=zoom<=1;$('more').disabled=zoom>=3.6
}
function setZoom(z,x,y){
 cancelAnimationFrame(zoomAnim);cancel();
 const next=clamp(z,1,3.6),ratio=next/zoom;
 panX=(panX+cx-x)*ratio+x-cx;panY=(panY+cy-y)*ratio+y-cy;zoom=next;render()
}
function expand(target=1.24){
 const start=performance.now(),from=zoom;
 scene.kick=1;
 function step(now){
   const u=clamp((now-start)/460,0,1);
   setZoom(from+(target-from)*(1-(1-u)**3),cx,cy);
   if(u<1)zoomAnim=requestAnimationFrame(step)
 }
 step(start)
}
$('more').onclick=()=>expand(zoom*1.25);
$('less').onclick=()=>expand(zoom/1.25);
$('scale').onclick=()=>expand(1);
stage.addEventListener('wheel',e=>{
 e.preventDefault();setZoom(zoom*Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-200,200)*.0019),e.clientX,e.clientY)
},{passive:false});
function cancel(){
 clearTimeout(timer);selected?.classList.remove('active');selected=null;release(330)
}
function select(el,x,y){
 if(!el){if(selected)cancel();return}
 if(el!==selected||Math.hypot(origin.x-x,origin.y-y)>8){
   cancel();scene.hold=true;selected=el;origin={x,y};
   void el.offsetWidth;el.classList.add('active');
   timer=setTimeout(()=>{if(selected===el&&modal.hidden)view(+el.dataset.index)},2000)
 }
 const box=el.getBoundingClientRect();
 el.style.setProperty('--dx',clamp((x-box.left-box.width/2)*.18/zoom,-5,5)+'px');
 el.style.setProperty('--dy',clamp((y-box.top-box.height/2)*.18/zoom,-5,5)+'px')
}
function pinch(){
 const [a,b]=pointers.values();
 return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
}
stage.onpointerdown=e=>{
 cancelAnimationFrame(zoomAnim);
 const x=e.clientX,y=e.clientY;dragged=pointers.size>0;
 pointers.set(e.pointerId,{x,y});point={x,y};scene.hold=true;
 pressed=e.target.closest('.orb');
 if(pointers.size===1)select(pressed,x,y);else cancel();
 stage.setPointerCapture(e.pointerId)
};
stage.onpointermove=e=>{
 const x=e.clientX,y=e.clientY;
 if(!pointers.has(e.pointerId)){
   if(e.pointerType==='mouse'&&!pointers.size)select(e.target.closest('.orb'),x,y);
   return
 }
 const old=pointers.get(e.pointerId),before=pointers.size===2&&pinch();
 pointers.set(e.pointerId,{x,y});
 if(before){
   const next=pinch();setZoom(zoom*next.d/before.d,before.x,before.y);
   if(zoom>1){panX+=next.x-before.x;panY+=next.y-before.y;render()}
 }else if(dragged||Math.hypot(x-point.x,y-point.y)>8){
   dragged=true;cancel();
   scene.angle+=(x-old.x)*5.6/width;
   if(zoom>1){panY+=y-old.y;render()}
 }
};
stage.onpointerup=e=>{
 if(!pointers.has(e.pointerId))return;
 pointers.delete(e.pointerId);
 const click=!dragged&&!pointers.size&&Math.hypot(e.clientX-point.x,e.clientY-point.y)<9;
 if(click&&pressed&&pressed===document.elementFromPoint(e.clientX,e.clientY)?.closest('.orb')){
   view(+pressed.dataset.index)
 }else if(click&&zoom<=1.04)expand();
 else if(click){cancel();scene.kick=1}
 release(500)
};
stage.onpointercancel=e=>{pointers.delete(e.pointerId);cancel()};
stage.onpointerleave=e=>{if(e.pointerType==='mouse'&&!pointers.size)cancel()};
stage.oncontextmenu=e=>e.preventDefault();
window.addEventListener('blur',()=>{cancel();pointers.clear()});
addEventListener('resize',layout);document.fonts.ready.then(layout);
addEventListener('hashchange',()=>location.reload());
function show(grid){
 cancel();pointers.clear();
 if(modal.hidden){
   returnTo=document.activeElement;modal.hidden=false;$('world').inert=true;$('close').focus()
 }
 $('collection').hidden=!grid;$('viewer').hidden=grid
}
$('album').onclick=()=>show(true);
function closeView(){
 if(modal.hidden)return;
 modal.hidden=true;$('world').inert=false;returnTo?.focus({preventScroll:true})
}
$('close').onclick=closeView;
modal.onclick=e=>{if(ignoreBackdrop)return;if(e.target===modal||e.target===$('viewer')||e.target===$('collection'))closeView()};
async function view(i){
 show(false);
 $('frame').animate?.([{opacity:.35,transform:'scale(.9)'},{opacity:1,transform:'scale(1)'}],{duration:260,easing:'ease-out'});
 current=(i+photos.length)%photos.length;
 const n=current,photo=$('photo'),{title,src}=photos[n];
 $('viewer').classList.toggle('special',n===photos.length-1);
 $('caption').textContent=title;$('count').textContent=String(n+1).padStart(2,'0')+'  /  '+photos.length;
 photo.src=src;photo.alt=title;$('loading').hidden=false;$('loading').textContent='加载中…';
 try{
   photo.src=photos[n].full;await photo.decode();
   if(n===current)$('loading').hidden=true
 }catch(e){
   if(current===n)$('loading').textContent='轻点重试'
 }
}
$('loading').onclick=()=>view(current);
$('prev').onclick=()=>view(current-1);$('next').onclick=()=>view(current+1);
let swipe,ignoreBackdrop=false;
$('viewer').onpointerdown=e=>{
 if(e.target.closest('button'))return;
 swipe={x:e.clientX,y:e.clientY,id:e.pointerId};
 e.target.setPointerCapture(e.pointerId)
};
$('viewer').onpointercancel=()=>swipe=null;
$('viewer').onpointerup=e=>{
 if(!swipe||swipe.id!==e.pointerId)return;
 const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;swipe=null;
 const move=Math.abs(dx)>Math.abs(dy)?dx:dy;
 if(Math.abs(move)>40){
   view(current-Math.sign(move));ignoreBackdrop=true;setTimeout(()=>ignoreBackdrop=false,300)
 }
};
addEventListener('keydown',e=>{
 if(e.key==='Escape'){cancel();if(!modal.hidden)closeView();else setZoom(1,cx,cy)}
 if(modal.hidden||$('viewer').hidden)return;
 if(e.key==='ArrowLeft'||e.key==='ArrowDown')view(current-1);if(e.key==='ArrowRight'||e.key==='ArrowUp')view(current+1)
});
// No autoplay until the first click or tap.
const track=new Audio();
track.loop=true;
track.volume=.58;
const songTitle=offline.album.musicTitle||'背景音乐';
if(offline.album.music){
  track.src='data:audio/mpeg;base64,'+offline.album.music;
}else{
  $('music').hidden=true
}
let firstTouch=true,toastTimer;
function toast(t){
 clearTimeout(toastTimer);$('songStatus').textContent=t;$('songStatus').hidden=false;
 toastTimer=setTimeout(()=>$('songStatus').hidden=true,2200)
}
async function playSong(){
 if(!track.src)return;
 try{await track.play()}catch{toast('点右上角音符播放音乐')}
}
track.onplaying=()=>{
 $('music').setAttribute('aria-pressed','true');
 $('music').title='暂停音乐';$('music').setAttribute('aria-label',$('music').title);
 toast('♫  '+songTitle)
};
track.onpause=()=>{
 $('music').setAttribute('aria-pressed','false');
 $('music').title='播放音乐';$('music').setAttribute('aria-label',$('music').title)
};
function firstPlay(){
 if(!firstTouch)return;
 firstTouch=false;playSong()
}
$('music').onclick=()=>{
 firstTouch=false;
 if(track.paused)playSong();
 else{track.pause();toast('音乐已暂停')}
};
stage.addEventListener('pointerup',firstPlay);
stage.addEventListener('pointerdown',()=>{$('guide').hidden=true});
$('enable').addEventListener('click',firstPlay);
init();

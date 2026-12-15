// World coordinates are shared by the particle cone and the interactive ornaments.
const scene=(()=>{
 const snow=document.querySelector('#snow'),pine=document.querySelector('#pine');
 const s=snow.getContext('2d'),p=pine.getContext('2d');
 
 const tau=Math.PI*2, sin=Math.sin,cos=Math.cos;
 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 let seed=391, W,H,flakes=[],last=0;
 function rand(){seed=seed*16807%2147483647;return seed/2147483647}
 function jitter(){return rand()+rand()+rand()-1.5}
 function dot(ctx,x,y,r,fill){
   ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
 }
 function aura(ctx,x,y,r,color){
   const g=ctx.createRadialGradient(x,y,0,x,y,r);
   g.addColorStop(0,color);g.addColorStop(1,'rgba(0,0,0,0)');
   ctx.fillStyle=g;ctx.fillRect(x-r,y-r,2*r,2*r)
 }
 function sprite(color,star){
   const a=document.createElement('canvas');a.width=a.height=96;
   const ctx=a.getContext('2d');aura(ctx,48,48,48,color+'45');aura(ctx,48,48,21,color+'b0');
   if(star){
     ctx.fillStyle='#fff8da';ctx.beginPath();ctx.moveTo(48,1);
     ctx.quadraticCurveTo(50,46,85,48);ctx.quadraticCurveTo(50,50,48,95);
     ctx.quadraticCurveTo(46,50,11,48);ctx.quadraticCurveTo(46,46,48,1);ctx.fill()
   }
   dot(ctx,48,48,7,color);dot(ctx,48,48,4.6,'#fffdec');return a
 }
 const glow=[sprite('#ffae38'),sprite('#6effdf'),sprite('#ffa832',true),sprite('#c5e4ff',true),sprite('#ff373e')];
 function shine(ctx,x,y,r,n){ctx.drawImage(glow[n],x-r,y-r,r*2,r*2)}

 const state={angle:.25,hold:false,speed:1,markers:[],kick:0};
 const layers=[[],[],[],[],[],[]], bulbs=[], colors=['#0a776c','#11c599','#5ffdc0','#b8ffe6','#ffc351','#fff2ad'];
 const specks=colors.map(color=>{
   const tex=document.createElement("canvas");tex.width=tex.height=16;
   dot(tex.getContext("2d"),8,8,7.7,color);return tex
 });
 // Cylindrical coordinates: angle around Y, radius, height. Rotate tree, tinsel and photos together.
 function add(list,a,r,y,size,type){
   list.push({x:sin(a)*r,z:cos(a)*r,r,y,size,type,phase:rand()*tau})
 }
 for(let row=0;row<9;row++){
   const end=258+row*85,R=88+row*46;
   for(let branch=0;branch<64;branch++){
     const az=branch*2.4+rand()*.3, length=.78+.23*rand(),lift=jitter()*19;
     for(let k=0;k<41;k++){
       const u=rand(),a=az+jitter()*.16,r=R*length*(.34+.64*u)+jitter()*14;
       const y=end-(1-u)*(110+row*7)+lift+12*jitter();
       if(y<153)continue;
       const layer=Math.min(3,Math.floor(rand()*2.36+u*1.36));
       add(layers[layer],a,r,y,1.2+rand()*3.1);
       if(k===3||k===28)add(bulbs,a,r,y,9+rand()*18,rand()>.74?0:1)
     }
   }
 }
 for(let j=0;j<4350;j++){
   const t=rand(),a=t*tau*5.6+.88,r=50+424*t;
   add(layers[j%2+4],a+jitter()*.024,r+9*jitter(),176+t*795+jitter()*(j%4?10:37),1.6+rand()*3.4)
 }
 for(let j=0;j<390;j++){
   const t=j/390,a=t*tau*5.6+.88;
   add(bulbs,a,52+424*t,176+t*795,16+rand()*15,j%6?0:2)
 }
 for(let i=0;i<580;i++){
   const t=Math.sqrt(rand());
   add(bulbs,rand()*tau,(.6+rand()*.5)*(60+t*406),164+t*802,rand()*24+10,[4,0,1,2,3,0,0][i%7])
 }
 // Seven tiers, the oldest photographs at the base.
 const capacity=[7,6,4,4,3,2];
 let total=0;
 const bodyCount=offline.album.photos.length-1;
 capacity.forEach((slots,j)=>{
   const count=Math.round((total+slots)*bodyCount/26)-Math.round(total*bodyCount/26);
   total+=slots;
   for(let k=0;k<count;k++)add(state.markers,k*tau/count+j*2.17,451-j*69,921-j*128+11*sin(k*1.7),111)
 });
 add(state.markers,0,0,112,137);
 const star=document.createElement('canvas');star.width=star.height=500;
 const ctx=star.getContext('2d');ctx.translate(250,250);ctx.scale(1.52,1.52);
 aura(ctx,0,0,164,'#ffac3685');
 const tip=i=>{const r=i%2?53:111;return [r*sin(i*tau/10),-r*cos(i*tau/10)]};
 for(let i=0;i<10;i++){
   ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(...tip(i));ctx.lineTo(...tip(i+1));ctx.closePath();
   ctx.fillStyle=i%2?'#ffe999':'#fead30';ctx.fill();
   ctx.strokeStyle='#fff6ae';ctx.lineWidth=1.4;ctx.stroke()
 }
 for(let i=0;i<410;i++){
   const q=i%10,u=rand(),[x,y]=tip(q);
   dot(ctx,x*u+jitter()*13,y*u+jitter()*13,rand()*1.9,'#fffef1df')
 }
 function resize(){
   W=innerWidth;H=innerHeight;const d=Math.min(devicePixelRatio,1.7);
   snow.width=W*d;snow.height=H*d;s.setTransform(d,0,0,d,0,0);
   pine.width=W<700?1080:1560;pine.height=pine.width*11/12;
   flakes=Array.from({length:Math.min(380,W*H/3050+70)},()=>[rand()*W,rand()*(H+30),rand(),rand()*6])
 }
 const nodes=document.getElementById('nodes');
 function frame(ms){
   requestAnimationFrame(frame);
   if(ms-last<29||document.hidden||!document.getElementById('modal').hidden)return;
   const dt=Math.min(.11,(ms-last)/1000);last=ms;
   const t=reduce?0:ms*.001;
   if(!state.hold&&!reduce)state.angle+=dt*.48*state.speed;
   state.kick*=.91;
   const C=cos(state.angle),S=sin(state.angle),breath=1+.012*sin(2*t)+state.kick*.06;
   s.clearRect(0,0,W,H);
   for(const [x,y,k,a] of flakes){
     const yy=(y+t*(9+30*k))%(H+30)-15,xx=x+sin(a+t*.55)*16;
     s.globalAlpha=.5+sin(t+a)*.25;
     if(k>.95)shine(s,xx,yy,k*11,3);
     else dot(s,xx,yy,.45+k*k*2.1,'#f4fbff')
   }
   s.globalAlpha=1;
   const ratio=pine.width/1200;
   p.setTransform(ratio,0,0,ratio,600*ratio,0);p.clearRect(-600,0,1200,1100);
   p.save();p.translate(0,1010);p.scale(1,.14);aura(p,0,0,548,'#001128f2');aura(p,0,0,372,'#ffb94b80');p.restore();
   for(let i=0;i<6;i++)aura(p,0,235+i*130,146+i*56,'#00a47849');
   // Perspective projection, with the camera slightly above the centre of the tree.
   for(let l=0;l<layers.length;l++){
     p.fillStyle=colors[l];
     for(const v of layers[l]){
       const z=v.z*C-v.x*S,depth=z/(v.r+1),scale=2450/(2450-z);
       const x=(v.x*C+v.z*S)*scale*breath,y=v.y+z*.12;
       if(depth<-.08&&l<4&&v.phase<4.6)continue;
       const size=v.size*scale*(1+depth*.21);
       p.globalAlpha=depth<-.08?.12:(.46+.49*depth);
       if(size<3.1)p.fillRect(x,y,size,size);else p.drawImage(specks[l],x,y,size*1.23,size*1.23)
     }
   }
   p.globalCompositeOperation='lighter';
   for(const v of bulbs){
     const z=v.z*C-v.x*S,depth=z/v.r;
     if(depth<-.18)continue;
     const scale=2450/(2450-z),x=(v.x*C+v.z*S)*scale*breath,y=v.y+z*.12;
     const b=.7+.3*sin(t*(2+v.phase*.6)+v.phase*8);
     p.globalAlpha=b*(.45+.5*depth);shine(p,x,y,v.size*(.68+.4*b)*scale,v.type)
   }
   p.globalAlpha=1;p.globalCompositeOperation='source-over';
   const sy=W<H*.78?.8:1;
   p.drawImage(star,-164,116-164*sy,328,328*sy);
   shine(p,0,116-100*sy,24+5*sin(t*2),2);
   if(nodes.hidden){
     p.globalCompositeOperation='lighter';shine(p,0,115,57+sin(3*t)*15,2);
     p.globalCompositeOperation='source-over'
   }
   const w=nodes.clientWidth,h=nodes.clientHeight;
   state.markers.forEach((v,i)=>{
     const z=v.z*C-v.x*S,depth=v.r?z/v.r:1;
     const scale=2450/(2450-z),x=(v.x*C+v.z*S)*scale*breath,y=v.y+z*.12;
     const el=nodes.children[i];
     if(!nodes.hidden&&el){
       const visible=depth>-.12;
       el.hidden=!visible;
       if(!visible)return;
       el.style.opacity=Math.min(1,(depth+.12)*4.5);
       el.style.zIndex=Math.round(z+550);
       el.style.transform='translate3d('+(w*(x+600)/1200)+'px,'+(h*y/1100)+'px,0) translate(-50%,-50%) scale('+(scale*(.86+depth*.14))+')'
     }else if(v.r&&depth>-.1){
       const red=i%2,r=scale*12;
       const g=p.createRadialGradient(x-r*.34,y-r*.42,1,x,y,r);
       g.addColorStop(0,'#fffcd9');g.addColorStop(.33,red?'#ff6c50':'#ffd869');g.addColorStop(.85,red?'#b30819':'#b56210');g.addColorStop(1,'#ffe3a1');
       shine(p,x,y,32,red?4:0);dot(p,x,y,r,g)
     }
   })
 }
 resize();addEventListener('resize',resize);requestAnimationFrame(frame);
 return state
})();

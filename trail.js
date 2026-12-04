/* Gold star cursor trail.
   A small pool of gold four-point stars is dropped behind the cursor as it moves (one every
   ~30 ms, only after the pointer has actually travelled); each one twinkles in, then shrinks and
   drifts down as it fades — sparse stardust rather than a drawn line.
   Mouse/trackpad only; off when the visitor prefers reduced motion. Never takes clicks. */
(()=>{
  'use strict';
  const fine=window.matchMedia&&window.matchMedia('(pointer:fine)').matches;
  const reduce=window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if(!fine||reduce)return;

  const POOL=12;        // stars reused in turn
  const EVERY=30;       // ms between stars while moving
  const MIN_MOVE=6;     // px the cursor must travel before the next star
  const pool=[];
  let index=0,lastTime=0,lastX=null,lastY=null;

  function build(){
    for(let i=0;i<POOL;i++){
      const star=document.createElement('span');
      star.className='cursor-star';
      star.setAttribute('aria-hidden','true');
      star.addEventListener('animationend',()=>star.classList.remove('is-on'));
      document.body.appendChild(star);
      pool.push(star);
    }
  }
  if(document.body)build();else document.addEventListener('DOMContentLoaded',build);

  window.addEventListener('pointermove',event=>{
    if(!pool.length)return;
    if(event.pointerType&&event.pointerType!=='mouse'&&event.pointerType!=='pen')return;
    const now=performance.now();
    if(now-lastTime<EVERY)return;
    if(lastX!==null&&Math.hypot(event.clientX-lastX,event.clientY-lastY)<MIN_MOVE)return;
    lastTime=now;lastX=event.clientX;lastY=event.clientY;
    const star=pool[index++%POOL];
    const size=13+Math.random()*9;
    star.style.left=event.clientX+'px';
    star.style.top=event.clientY+'px';
    star.style.width=star.style.height=size.toFixed(1)+'px';
    star.style.setProperty('--spin',Math.round(Math.random()*90-45)+'deg');
    star.style.setProperty('--drift-x',(Math.random()*10-5).toFixed(1)+'px');
    star.style.setProperty('--drift-y',(6+Math.random()*10).toFixed(1)+'px');
    star.classList.remove('is-on');
    void star.offsetWidth; // restart the animation
    star.classList.add('is-on');
  },{passive:true});
})();

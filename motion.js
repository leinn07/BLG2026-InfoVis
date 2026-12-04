/* Shared motion for all pages:
   1. BLGMotion.lens()  — a frosted-glass frame that glides between targets; the target's
      content sits above the glass and is slightly magnified (calendar, treemap, top navigation).
   2. BLGMotion.go()    — page exit: the clicked element expands to fill the screen and its
      label flies to where the next page's heading sits.
      Every other link between pages fades the page out (see the click handler below).
   3. Page entry        — the label settles onto the real heading while the cover fades away
      and the content rises in.
   4. Small helpers used by the pages for in-page transitions (stagger, swapText, onVisible). */
(()=>{
  'use strict';
  const reduce=()=>window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canAnimate=()=>!reduce()&&!!document.body&&!!document.body.animate;
  const FLAG='blg-transition';
  const PAGE_BG='#090c10';
  const EASE_OUT='cubic-bezier(.2,.8,.2,1)';
  let arrivalUntil=0;

  /* ---------- 1. Glass lens ---------- */
  function lens(container,options){
    const opt=options||{};
    const inflate=Array.isArray(opt.inflate)?opt.inflate:[opt.inflate||0,opt.inflate||0];
    const el=document.createElement('div');
    el.className='glass-lens'+(opt.className?' '+opt.className:'');
    el.setAttribute('aria-hidden','true');
    let current=null;
    function place(target,animate){
      if(!el.isConnected)container.appendChild(el);
      if(current&&!current.isConnected)current=null;
      if(!target){
        el.style.opacity='0';
        if(current)current.classList.remove('lens-target');
        current=null;return;
      }
      const instant=!animate||current===null||reduce();
      const box={left:target.offsetLeft-inflate[0],top:target.offsetTop-inflate[1],width:target.offsetWidth+inflate[0]*2,height:target.offsetHeight+inflate[1]*2};
      if(instant)el.classList.add('no-anim');
      el.style.left=box.left+'px';el.style.top=box.top+'px';el.style.width=box.width+'px';el.style.height=box.height+'px';el.style.opacity='1';
      if(instant){void el.offsetWidth;el.classList.remove('no-anim')}
      else if(current!==target&&el.animate){
        // A small swell while travelling, like a liquid lens being dragged.
        el.animate([{transform:'scale(1)'},{transform:'scale(1.06,1.1)',offset:.35},{transform:'scale(.99)',offset:.75},{transform:'scale(1)'}],{duration:620,easing:'ease-out'});
      }
      if(current&&current!==target)current.classList.remove('lens-target');
      target.classList.add('lens-target');
      current=target;
    }
    let resizeTimer;
    window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{if(current&&current.isConnected)place(current,false)},80)});
    return {el,move:place,get target(){return current}};
  }

  /* ---------- Glass lens for every toggle group ----------
     The lens rests on the item whose aria-pressed is "true", follows the pointer like the
     top navigation, and glides back on leave. A MutationObserver keeps it in sync, so the
     page scripts only need to keep aria-pressed up to date. */
  function pressLens(host,selector,options){
    if(!host||host.dataset.pressLens)return null;
    const opt=options||{};
    host.dataset.pressLens='1';
    host.classList.add('press-lens-host');
    const glass=lens(host,{inflate:opt.inflate||0,className:'lens-press'+(opt.className?' '+opt.className:'')});
    const items=()=>[...host.querySelectorAll(selector)];
    const active=()=>items().find(node=>node.getAttribute('aria-pressed')==='true')||null;
    let hovering=null;
    function sync(animate){if(hovering&&hovering.isConnected)return;hovering=null;glass.move(active(),animate)}
    host.addEventListener('pointerover',event=>{
      const item=event.target.closest&&event.target.closest(selector);
      if(item&&host.contains(item)){if(item!==hovering){hovering=item;glass.move(item,true)}}
      else if(hovering){hovering=null;sync(true)}
    });
    host.addEventListener('pointerleave',()=>{hovering=null;sync(true)});
    host.addEventListener('click',()=>{hovering=null;requestAnimationFrame(()=>sync(true))});
    let queued=false;
    new MutationObserver(records=>{
      if(records.every(r=>r.type==='childList'&&[...r.addedNodes,...r.removedNodes].every(n=>n===glass.el)))return;
      if(queued)return;queued=true;
      requestAnimationFrame(()=>{queued=false;sync(true)});
    }).observe(host,{subtree:true,childList:true,attributes:true,attributeFilter:['aria-pressed']});
    requestAnimationFrame(()=>sync(false));
    return {sync,glass};
  }
  function autoPressLens(){
    pressLens(document.getElementById('game-tabs'),'button',{className:'lens-pill'});
    pressLens(document.querySelector('.chart-controls'),'button',{className:'lens-pill'});
    pressLens(document.getElementById('lane-list'),'.lane',{className:'lens-row'});
    pressLens(document.querySelector('.ranking-panel'),'.all-champions,.rank-row',{className:'lens-row'});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',autoPressLens);else autoPressLens();

  /* ---------- Top navigation lens ---------- */
  function navLens(){
    const nav=document.querySelector('.topnav');
    if(!nav)return;
    nav.classList.add('has-lens');
    const glass=lens(nav,{inflate:[15,8],className:'lens-nav'});
    const links=[...nav.querySelectorAll('a')];
    let active=nav.querySelector('[aria-current=page]');
    let hovering=null;
    const sectionLinks={};
    links.forEach(link=>{const href=link.getAttribute('href')||'';if(href.charAt(0)==='#')sectionLinks[href.slice(1)]=link});
    function fromScroll(){
      // Home page: follow the section in view.
      const mid=window.innerHeight*.5;
      const roster=document.getElementById('roster'),season=document.getElementById('season');
      if(roster&&sectionLinks.roster&&roster.getBoundingClientRect().top<=mid)return sectionLinks.roster;
      if(season&&sectionLinks.season&&season.getBoundingClientRect().top<=mid)return sectionLinks.season;
      return null;
    }
    const scrollDriven=Object.keys(sectionLinks).length>0;
    function update(animate){if(hovering)return;if(scrollDriven)active=fromScroll();glass.move(active,animate)}
    links.forEach(link=>{
      link.addEventListener('mouseenter',()=>{hovering=link;glass.move(link,true)});
      link.addEventListener('focus',()=>{hovering=link;glass.move(link,true)});
      link.addEventListener('blur',()=>{hovering=null;update(true)});
    });
    nav.addEventListener('mouseleave',()=>{hovering=null;update(true)});
    if(scrollDriven){let frame=0;window.addEventListener('scroll',()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>update(true))},{passive:true})}
    update(false);
    if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>{if(glass.target)glass.move(glass.target,false)});
  }

  /* ---------- 2. Page exit ---------- */
  // Where the destination page's headline sits (refined on arrival).
  function headingGuess(kind){
    const w=window.innerWidth;
    if(kind==='player'){
      const pad=w<=500?w*.05:w*.053,inner=w-pad*2,left=pad+Math.max(0,(inner-1440)/2);
      return {x:left,y:w<=900?205:212,size:Math.max(58,Math.min(105,w*.075))};
    }
    if(kind==='match'){
      // The opponent's big logo above their name.
      const pad=w<=700?w*.05:w*.053,inner=Math.min(1100,w-pad*2),left=(w-inner)/2;
      const gap=Math.max(18,Math.min(65,w*.05)),score=Math.max(110,Math.min(150,w*.1));
      const col=(inner-score-gap*2)/2,logo=w<=700?56:Math.max(64,Math.min(116,w*.08));
      return {x:left+col+score+gap*2+col/2-logo/2,y:w<=700?178:222,size:logo};
    }
    const pad=w<=700?w*.05:w*.053,inner=w-pad*2,left=pad+Math.max(0,(inner-1180)/2);
    return {x:left,y:w<=700?195:242,size:Math.max(56,Math.min(104,w*.07))};
  }
  const TARGETS={player:'h1',timeline:'h1',match:'#opponent-name'};
  const IMAGE_TARGETS={match:'#away-logo'};
  function makeImage(src,size){const img=document.createElement('img');img.className='morph-image';img.src=src;img.alt='';img.style.width=img.style.height=size+'px';document.body.appendChild(img);return img}
  function makeLabel(text,size,color){
    const label=document.createElement('div');
    label.className='morph-label';label.textContent=text;
    label.style.fontSize=size+'px';label.style.color=color;
    document.body.appendChild(label);
    return label;
  }
  const keepMusic=()=>{try{if(window.BLGMusic)window.BLGMusic.save()}catch(_){}};
  function storeFlag(kind,label,image){keepMusic();try{sessionStorage.setItem(FLAG,JSON.stringify({kind:kind||'fade',label:label||'',image:image||'',time:Date.now()}))}catch(_){}}
  let leaving=false;
  function go(url,source,options){
    const opt=options||{};
    if(leaving)return;
    if(!source||!canAnimate()){location.assign(url);return}
    leaving=true;
    const rect=source.getBoundingClientRect();
    const style=getComputedStyle(source);
    const cover=document.createElement('div');
    cover.className='morph-cover';
    document.body.appendChild(cover);
    const startBg=opt.background||style.backgroundColor;
    const frames=[
      {left:rect.left+'px',top:rect.top+'px',width:rect.width+'px',height:rect.height+'px',borderRadius:'6px',backgroundColor:startBg},
      {left:'0px',top:'0px',width:window.innerWidth+'px',height:window.innerHeight+'px',borderRadius:'0px',backgroundColor:PAGE_BG}
    ];
    const timing={duration:720,easing:'cubic-bezier(.76,0,.18,1)',fill:'forwards'};
    const run=cover.animate(frames,timing);
    const main=document.querySelector('main');
    if(main)main.animate([{opacity:1,transform:'scale(1)',filter:'blur(0px)'},{opacity:.35,transform:'scale(.97)',filter:'blur(6px)'}],{duration:720,easing:'cubic-bezier(.5,0,.2,1)',fill:'forwards'});
    if(opt.label){
      const target=headingGuess(opt.kind);
      const fromEl=opt.from||source;
      const from=fromEl.getBoundingClientRect();
      const fromSize=opt.fromSize||parseFloat(getComputedStyle(fromEl).fontSize)||20;
      const fromColor=opt.fromColor||getComputedStyle(fromEl).color;
      const label=makeLabel(opt.label,target.size,fromColor);
      const scale=fromSize/target.size;
      label.animate([
        {transform:`translate(${from.left}px,${from.top}px) scale(${scale})`,color:fromColor,opacity:opt.fadeLabelIn?0:1},
        {transform:`translate(${target.x}px,${target.y}px) scale(1)`,color:'#f2f4f5',opacity:1}
      ],timing);
    }
    if(opt.image){
      // Shared image (e.g. a team logo) flies to where it sits on the next page.
      const target=headingGuess(opt.kind);
      const from=(opt.from||source).getBoundingClientRect();
      const img=makeImage(opt.image,target.size);
      img.animate([
        {transform:`translate(${from.left}px,${from.top}px) scale(${Math.max(from.width,from.height)/target.size})`},
        {transform:`translate(${target.x}px,${target.y}px) scale(1)`}
      ],timing);
    }
    storeFlag(opt.kind,opt.label,opt.image);
    run.onfinish=()=>location.assign(url);
  }
  // Any other link to another page: the page softly fades and lifts away.
  function leave(url){
    if(leaving)return;
    if(!canAnimate()){location.assign(url);return}
    leaving=true;
    storeFlag('fade','');
    const main=document.querySelector('main');
    const parts=[main,document.querySelector('.page-footer')].filter(Boolean);
    let last=null;
    parts.forEach(part=>{last=part.animate([{opacity:1,transform:'translateY(0)',filter:'blur(0px)'},{opacity:0,transform:'translateY(-16px)',filter:'blur(4px)'}],{duration:380,easing:'cubic-bezier(.4,0,.6,1)',fill:'forwards'})});
    if(last)last.onfinish=()=>location.assign(url);else location.assign(url);
  }
  document.addEventListener('click',event=>{
    if(event.defaultPrevented||event.button||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const link=event.target.closest?event.target.closest('a[href]'):null;
    if(!link||link.target||link.hasAttribute('download')||link.dataset.motion==='custom')return;
    const href=link.getAttribute('href')||'';
    if(!/^[\w-]+\.html/.test(href))return;
    event.preventDefault();
    leave(href);
  },true);

  /* ---------- 3. Page entry ---------- */
  function readFlag(){
    let data=null;
    try{const raw=sessionStorage.getItem(FLAG);if(raw){data=JSON.parse(raw);sessionStorage.setItem(FLAG,'')}}catch(_){}
    if(!data||!data.time||Date.now()-data.time>6000)return null;
    return data;
  }
  const ENTER_ITEMS='.back-link,.timeline-heading .kicker,.tournament-picker,.calendar-heading,.calendar-weekdays,.calendar-footer,.match-panel,'+
    '.analytics-heading .kicker,.player-role,.analytics-filters,.ranking-panel,.performance-panel,'+
    '#match-context,.match-title h1,.team-logo,.series-score,.game-tabs,.breakdown-heading,.comparison-labels,.comparison,.lineup-heading,.lane-list,.player-detail,.no-match';
  function riseIn(delay){
    document.querySelectorAll(ENTER_ITEMS).forEach((item,index)=>item.animate([{opacity:0,transform:'translateY(22px)'},{opacity:1,transform:'translateY(0)'}],{duration:640,delay:delay+index*55,easing:EASE_OUT,fill:'backwards'}));
    document.querySelectorAll('.calendar-day').forEach((cell,index)=>cell.animate([{opacity:0,transform:'scale(.92)'},{opacity:1,transform:'scale(1)'}],{duration:460,delay:delay+80+index*14,easing:EASE_OUT,fill:'backwards'}));
  }
  // Arriving at index.html#roster etc.: jump to the section before the page fades in,
  // so the top of the page never flashes first.
  function jumpToHash(){
    const hash=window.__hash||location.hash;
    if(!hash||hash.length<2)return;
    const target=document.getElementById(decodeURIComponent(hash.slice(1)));
    if(!target)return;
    const margin=parseFloat(getComputedStyle(target).scrollMarginTop)||0;
    window.scrollTo({top:target.getBoundingClientRect().top+window.scrollY-margin,behavior:'instant'});
  }
  function enter(){
    const root=document.documentElement;
    const done=()=>root.classList.remove('motion-arriving');
    const data=readFlag();
    if(!data||!canAnimate()){done();return}
    arrivalUntil=Date.now()+900;
    if(data.kind==='fade'){
      const start=()=>{
        jumpToHash();
        done();
        const main=document.querySelector('main');
        if(main)main.animate([{opacity:0,transform:'translateY(18px)'},{opacity:1,transform:'translateY(0)'}],{duration:620,easing:EASE_OUT});
        riseIn(120);
      };
      if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>requestAnimationFrame(start));else requestAnimationFrame(start);
      return;
    }
    const cover=document.createElement('div');
    cover.className='morph-cover is-full';
    document.body.appendChild(cover);
    done();
    const guess=headingGuess(data.kind);
    const label=data.label?makeLabel(data.label,guess.size,'#f2f4f5'):null;
    if(label)label.style.transform=`translate(${guess.x}px,${guess.y}px)`;
    const image=data.image?makeImage(data.image,guess.size):null;
    if(image)image.style.transform=`translate(${guess.x}px,${guess.y}px)`;
    document.body.classList.add('is-arriving');
    const start=()=>{
      const heading=document.querySelector(TARGETS[data.kind]||'h1');
      if(label&&heading&&heading.offsetParent!==null){
        heading.style.opacity='0';
        const real=heading.getBoundingClientRect();
        const size=parseFloat(getComputedStyle(heading).fontSize)||guess.size;
        const anim=label.animate([
          {transform:`translate(${guess.x}px,${guess.y}px) scale(1)`},
          {transform:`translate(${real.left}px,${real.top}px) scale(${size/guess.size})`}
        ],{duration:520,easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'});
        anim.onfinish=()=>{heading.style.opacity='';label.animate([{opacity:1},{opacity:0}],{duration:160,fill:'forwards'}).onfinish=()=>label.remove()};
      }else if(label){label.animate([{opacity:1},{opacity:0}],{duration:300,fill:'forwards'}).onfinish=()=>label.remove()}
      const realImage=image&&document.querySelector(IMAGE_TARGETS[data.kind]||'');
      if(image&&realImage&&!realImage.hidden){
        realImage.style.opacity='0';
        const box=realImage.getBoundingClientRect();
        image.animate([
          {transform:`translate(${guess.x}px,${guess.y}px) scale(1)`},
          {transform:`translate(${box.left}px,${box.top}px) scale(${box.width/guess.size})`}
        ],{duration:520,easing:'cubic-bezier(.22,1,.36,1)',fill:'forwards'}).onfinish=()=>{realImage.style.opacity='';image.animate([{opacity:1},{opacity:0}],{duration:160,fill:'forwards'}).onfinish=()=>image.remove()};
      }else if(image){image.animate([{opacity:1},{opacity:0}],{duration:300,fill:'forwards'}).onfinish=()=>image.remove()}
      cover.animate([{opacity:1},{opacity:0}],{duration:560,delay:140,easing:'ease-out',fill:'forwards'}).onfinish=()=>cover.remove();
      riseIn(180);
      setTimeout(()=>document.body.classList.remove('is-arriving'),1600);
    };
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>requestAnimationFrame(start));
    else requestAnimationFrame(start);
  }

  /* ---------- 4. Helpers for in-page transitions ---------- */
  // Extra delay for page-load chart animations while the arrival cover is still fading.
  const arrivalDelay=()=>Math.max(0,arrivalUntil-Date.now());
  function stagger(nodes,options){
    const opt=options||{};
    if(!canAnimate())return;
    const list=[...nodes];
    const from=opt.from||{opacity:0,transform:'translateY(12px)'};
    const to=opt.to||{opacity:1,transform:'none'};
    list.forEach((node,index)=>node.animate([from,to],{duration:opt.duration||480,delay:(opt.delay||0)+index*(opt.step==null?35:opt.step),easing:opt.easing||EASE_OUT,fill:'backwards'}));
  }
  // Replace an element's text with a short out-and-in motion.
  function swapText(el,text,options){
    if(!el)return;
    if(el.textContent===text)return;
    if(!canAnimate()){el.textContent=text;return}
    const dir=(options&&options.dir)||1;
    el.getAnimations().forEach(anim=>anim.cancel());
    el.animate([{opacity:1,transform:'translateY(0)',filter:'blur(0px)'},{opacity:0,transform:`translateY(${-10*dir}px)`,filter:'blur(3px)'}],{duration:180,easing:'ease-in'}).onfinish=()=>{
      el.textContent=text;
      el.animate([{opacity:0,transform:`translateY(${12*dir}px)`,filter:'blur(3px)'},{opacity:1,transform:'translateY(0)',filter:'blur(0px)'}],{duration:380,easing:EASE_OUT});
    };
  }
  // Grow bars (elements with an inline width) from zero.
  function growWidths(nodes,options){
    const opt=options||{};
    if(!canAnimate())return;
    [...nodes].forEach((node,index)=>{const width=node.style.width||getComputedStyle(node).width;node.animate([{width:'0%'},{width}],{duration:opt.duration||700,delay:(opt.delay||0)+index*(opt.step==null?40:opt.step),easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'})});
  }
  // Run once when an element first scrolls into view.
  function onVisible(el,callback,threshold){
    if(!el)return;
    if(!('IntersectionObserver' in window)){callback();return}
    const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){observer.disconnect();callback()}})},{threshold:threshold||.25});
    observer.observe(el);
  }

  // Blurred photo behind the calendar / match / player pages; cross-fades when the event (or player) changes.
  // An explicit image path can be passed for keys that are not events.
  const BACKDROPS={LPL1:1,LPL2:1,LPL3:1,FST:1,MSI:1,Worlds:1};
  function backdrop(container,eventId,animate,imagePath,duration){
    if(!container)return;
    const path=imagePath!==undefined?imagePath:(BACKDROPS[eventId]?'assets/backgrounds/'+eventId+'.jpg':null);
    const src=path?((window.BLG_ASSETS&&window.BLG_ASSETS[path])||path):null;
    if(container.dataset.event===(eventId||''))return;
    container.dataset.event=eventId||'';
    const ms=duration||700,smooth=animate&&canAnimate();
    // Layers already on screen fade out (they sit above the new one, which is prepended underneath).
    const fadeOld=()=>{const old=[...container.querySelectorAll('.backdrop-photo:not(.is-entering)')].filter(node=>!node.dataset.leaving);
      old.forEach(node=>{node.dataset.leaving='1';if(smooth)node.animate([{opacity:getComputedStyle(node).opacity},{opacity:0}],{duration:ms,easing:'ease-in-out',fill:'forwards'}).onfinish=()=>node.remove();else node.remove()});};
    if(!src){fadeOld();if(smooth)setTimeout(()=>{if(container.dataset.event===(eventId||''))container.classList.remove('has-photo')},ms);else container.classList.remove('has-photo');return}
    container.classList.add('has-photo');
    const layer=document.createElement('div');
    layer.className='backdrop-photo is-entering';
    layer.dataset.key=eventId||'';
    layer.style.backgroundImage=`url("${src}")`;
    const key=container.dataset.event;
    const show=()=>{
      if(container.dataset.event!==key)return;              // a newer pick arrived while loading
      container.querySelectorAll('.backdrop-photo.is-entering').forEach(node=>{if(node!==layer)node.remove()});
      container.prepend(layer);
      if(smooth)layer.animate([{opacity:0,transform:'scale(1.07)'},{opacity:1,transform:'scale(1.03)'}],{duration:ms,easing:'ease-in-out'});
      fadeOld();                                            // older layers only: the new one is still marked as entering
      layer.classList.remove('is-entering');
    };
    // Wait for the picture so the cross-fade never shows an empty frame.
    const img=new Image();img.src=src;
    (img.decode?img.decode():Promise.resolve()).then(show,show);
  }
  window.BLGMotion={lens,pressLens,go,leave,reduce,canAnimate,stagger,swapText,growWidths,onVisible,arrivalDelay,backdrop};
  enter();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',navLens);else navLens();
})();

/* Page 1 — interactive prototype. Real event data from Oracle's Elixir, via data.js */
(()=>{
  'use strict';
  const events=(window.BLG_EVENTS||[]).slice().sort((a,b)=>a.order-b.order);
  const $=id=>document.getElementById(id);
  let selected='Worlds';
  const selectedData=()=>events.find(e=>e.event_id===selected)||events[events.length-1];
  const shortName=e=>({'LPL1':'LPL 1','LPL2':'LPL 2','LPL3':'LPL 3','FST':'FST','MSI':'MSI','Worlds':'Worlds'})[e.event_id]||e.name;
  const percent=v=>v.toFixed(1)+'%';
  let timer;
  function toast(message){let t=$('toast');t.textContent=message;t.hidden=false;clearTimeout(timer);timer=setTimeout(()=>t.hidden=true,4000)}
  const layoutTreemap=(nodes,w,h)=>{
    // A deterministic balanced slice-and-dice fallback for offline previews.
    const items=nodes.map(d=>({...d})).sort((a,b)=>b.games-a.games);
    const areaTotal=items.reduce((s,d)=>s+d.games,0);
    let rectangles=[];
    function rec(arr,x,y,width,height){
      if(!arr.length)return;
      if(arr.length===1){rectangles.push({...arr[0],x,y,width,height});return}
      const total=arr.reduce((s,d)=>s+d.games,0);
      let sum=0,k=0;
      for(let i=0;i<arr.length-1;i++){sum+=arr[i].games;k=i+1;if(sum>=total/2)break}
      const frac=sum/total;
      if(width>=height){rec(arr.slice(0,k),x,y,width*frac,height);rec(arr.slice(k),x+width*frac,y,width*(1-frac),height)}
      else{rec(arr.slice(0,k),x,y,width,height*frac);rec(arr.slice(k),x,y+height*frac,width,height*(1-frac))}
    }
    rec(items,0,0,w,h);
    return rectangles;
  };
  // Win-rate shading: 0 (lowest) .. 1 (highest) across the band the stages fall in.
  const shadeFor=pct=>(Math.max(55,Math.min(85,pct))-55)/30;
  // Tile colour under the Summoner's Rift art (the art supplies the light and detail, this the hue).
  function grayFor(pct){
    const t=(Math.max(55,Math.min(85,pct))-55)/30; // the stages sit between ~60% and 80%, so spread that band
    const lo=[24,40,60],hi=[56,108,148];
    const c=lo.map((v,k)=>Math.round(v+(hi[k]-v)*t));
    return `rgb(${c[0]},${c[1]},${c[2]})`;
  }
  function renderTreemap(){
    const root=$('treemap');if(!root||!events.length)return;
    const w=root.clientWidth,h=root.clientHeight;
    let rects=[];
    if(window.d3 && typeof d3.treemap==='function'){
      const tree=d3.hierarchy({children:events}).sum(d=>d.games||0).sort((a,b)=>b.value-a.value);
      d3.treemap().size([w,h]).paddingInner(3).round(true)(tree);
      rects=tree.leaves().map(d=>({...d.data,x:d.x0,y:d.y0,width:d.x1-d.x0,height:d.y1-d.y0}));
    } else rects=layoutTreemap(events,w,h);
    root.innerHTML='';
    for(const e of rects){
      const btn=document.createElement('button');
      btn.type='button';btn.className='treemap-rect'+(selected===e.event_id?' is-selected':'')+(e.width<85?' is-narrow':'');btn.dataset.eventId=e.event_id;btn.setAttribute('aria-pressed',String(selected===e.event_id));
      btn.style.left=e.x+'px';btn.style.top=e.y+'px';btn.style.width=e.width+'px';btn.style.height=e.height+'px';
      btn.style.backgroundColor=grayFor(e.game_win_rate);btn.style.setProperty('--dim',(.55*(1-shadeFor(e.game_win_rate))).toFixed(2));
      btn.setAttribute('aria-label',`${e.name}: ${e.games} games, ${percent(e.game_win_rate)} win rate`);
      btn.innerHTML=`<strong>${shortName(e)}</strong>`;
      addEventBadge(btn,e);
      btn.addEventListener('click',()=>select(e.event_id));root.appendChild(btn);
      fitLabel(btn);
      btn.addEventListener('dblclick',()=>openTimeline(e,btn));
      btn.addEventListener('mousemove',evt=>showTip(e,evt.clientX,evt.clientY));
      btn.addEventListener('focus',()=>{const r=btn.getBoundingClientRect();showTip(e,r.left+12,r.bottom-8)});
      btn.addEventListener('blur',hideTip);
    }
    tip=document.createElement('div');tip.className='treemap-tip';tip.setAttribute('aria-hidden','true');tip.hidden=true;root.appendChild(tip);
    root.onmouseleave=hideTip;
    treemapLens=window.BLGMotion?BLGMotion.lens(root,{inflate:4,className:'lens-treemap'}):null;
    moveTreemapHighlight(false);
  }
  // Hover label for treemap tiles: games played, record and win rate.
  let tip=null;
  function showTip(e,x,y){
    const root=$('treemap');if(!tip||!root)return;
    tip.innerHTML=`<b>${e.name}</b><span>${e.games} games · ${e.game_wins}–${e.game_losses}</span><span>${percent(e.game_win_rate)} win rate</span>`;
    tip.hidden=false;
    const box=root.getBoundingClientRect();
    let left=x-box.left+14,top=y-box.top+16;
    if(left+tip.offsetWidth>box.width)left=x-box.left-tip.offsetWidth-14;
    if(top+tip.offsetHeight>box.height)top=y-box.top-tip.offsetHeight-12;
    tip.style.left=Math.max(0,left)+'px';tip.style.top=Math.max(0,top)+'px';
  }
  function hideTip(){if(tip)tip.hidden=true}
  // Event logo centred in the space below the tile's name.
  function addEventBadge(tile,e){
    const src=window.BLGLogos&&BLGLogos.event(e.event_id);if(!src)return;
    const pad=e.width<85?6:Math.max(9,Math.min(18,window.innerWidth*.011));
    const top=pad+30,room=Math.min(e.width-pad*2,e.height-top-pad);
    const size=Math.round(Math.min(110,room*.8));
    if(size<18)return;
    const badge=document.createElement('span');badge.className='event-badge'+(BLGLogos.eventIsLight(e.event_id)?' is-light':'');badge.setAttribute('aria-hidden','true');
    badge.style.width=badge.style.height=size+'px';
    badge.style.left=Math.round((e.width-size)/2)+'px';
    badge.style.top=Math.round(top+(e.height-top-pad-size)/2)+'px';
    const img=document.createElement('img');img.src=src;img.alt='';img.decoding='async';badge.appendChild(img);tile.appendChild(badge);
  }
  // Keep a tile's name on one line: shrink it until it fits (leaving room for the lens zoom).
  function fitLabel(tile){
    const label=tile.querySelector('strong');if(!label)return;
    label.style.whiteSpace='nowrap';
    const pad=parseFloat(getComputedStyle(tile).paddingLeft)||0;
    const room=(tile.clientWidth-pad*2)/1.1;
    let size=parseFloat(getComputedStyle(label).fontSize)||16;
    while(label.scrollWidth>room&&size>9){size-=1;label.style.fontSize=size+'px'}
  }
  const ns='http://www.w3.org/2000/svg';
  const svgEl=(tag,attrs,content)=>{const el=document.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs||{}))el.setAttribute(k,v);if(content!==undefined)el.textContent=content;return el};
  function renderTrend(){
    const svg=$('trend-chart');if(!svg)return;
    const w=650,h=365,m={left:48,right:30,top:36,bottom:56};
    svg.setAttribute('viewBox',`0 0 ${w} ${h}`);svg.innerHTML='';
    const inset=26; // keep the first/last logo clear of the axis labels
    const x=i=>m.left+inset+(w-m.left-m.right-inset*2)*i/(events.length-1);
    const y=p=>m.top+(h-m.top-m.bottom)*(100-p)/60; // 40–100% visible range
    const bottom=y(40);
    const defs=svgEl('defs');
    defs.innerHTML='<linearGradient id="trend-line" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#785a28"/><stop offset=".45" stop-color="#c8aa6e"/><stop offset="1" stop-color="#f0e6d2"/></linearGradient>'
      +'<linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c8aa6e" stop-opacity=".26"/><stop offset="1" stop-color="#c8aa6e" stop-opacity="0"/></linearGradient>';
    svg.appendChild(defs);
    for(const t of [40,55,70,85,100]){
      svg.appendChild(svgEl('line',{x1:m.left,x2:w-m.right,y1:y(t),y2:y(t),class:t===40?'baseline':'grid-line'}));
      svg.appendChild(svgEl('text',{x:m.left-12,y:y(t)+3,'text-anchor':'end',class:'axis-label'},t+'%'));
    }
    const coords=events.map((e,i)=>[x(i),y(e.game_win_rate)]);
    let d;
    if(window.d3 && typeof d3.line==='function')d=d3.line().curve(d3.curveMonotoneX)(coords);
    else d=coords.map(([a,b],i)=>(i?'L':'M')+a+','+b).join(' ');
    svg.appendChild(svgEl('path',{d:`${d} L${coords[coords.length-1][0]},${bottom} L${coords[0][0]},${bottom} Z`,class:'trend-area'}));
    const pathNode=svgEl('path',{d,class:'line-path'});
    svg.appendChild(pathNode);
    trendPath=pathNode;
    // Path length at each data point, so the selection ring can glide along the line.
    const total=pathNode.getTotalLength();
    trendLengths=coords.map(([cx])=>{let lo=0,hi=total;for(let k=0;k<30;k++){const mid=(lo+hi)/2;if(pathNode.getPointAtLength(mid).x<cx)lo=mid;else hi=mid}return (lo+hi)/2});
    events.forEach((e,i)=>{
      const cx=x(i),cy=y(e.game_win_rate);
      svg.appendChild(svgEl('text',{x:cx,y:bottom+26,'text-anchor':'middle',class:'axis-label event'},shortName(e)));
      const point=svgEl('g',{class:'trend-point',role:'button',tabindex:'0','data-event-id':e.event_id,'aria-label':`${e.name}: ${percent(e.game_win_rate)} win rate`});
      point.appendChild(svgEl('circle',{cx,cy,r:26,fill:'transparent'}));
      point.appendChild(svgEl('circle',{cx,cy,r:19,class:'point-plate'}));
      const logo=window.BLGLogos&&BLGLogos.event(e.event_id);
      if(logo){const img=svgEl('image',{x:cx-13,y:cy-13,width:26,height:26,href:logo,preserveAspectRatio:'xMidYMid meet'});point.appendChild(img)}
      else point.appendChild(svgEl('circle',{cx,cy,r:4,class:'point-core'}));
      point.addEventListener('click',()=>select(e.event_id));
      point.addEventListener('keydown',evt=>{if(evt.key==='Enter'||evt.key===' '){evt.preventDefault();select(e.event_id)}});
      point.addEventListener('mousemove',evt=>showChartTip(e,evt.clientX,evt.clientY));
      point.addEventListener('mouseleave',hideChartTip);
      point.addEventListener('focus',()=>{const r=point.getBoundingClientRect();showChartTip(e,r.right,r.top)});
      point.addEventListener('blur',hideChartTip);
      svg.appendChild(point);
    });
    trendMarker=svgEl('circle',{r:24,class:'trend-ring'});
    svg.appendChild(trendMarker);
    trendMarkerLen=null;
    moveTrendMarker(false);
  }
  // Hover label for the line chart points (same look as the treemap label).
  let chartTip=null;
  function showChartTip(e,cx,cy){
    const wrap=document.querySelector('.line-chart-wrap');if(!wrap)return;
    if(!chartTip){chartTip=document.createElement('div');chartTip.className='treemap-tip';chartTip.setAttribute('aria-hidden','true');wrap.appendChild(chartTip)}
    chartTip.innerHTML=`<b>${e.name}</b><span>${e.games} games · ${e.game_wins}–${e.game_losses}</span><span>${percent(e.game_win_rate)} win rate</span>`;
    chartTip.hidden=false;
    const box=wrap.getBoundingClientRect();
    let left=cx-box.left+16,top=cy-box.top-chartTip.offsetHeight-12;
    if(left+chartTip.offsetWidth>box.width)left=cx-box.left-chartTip.offsetWidth-16;
    if(top<0)top=cy-box.top+18;
    chartTip.style.left=Math.max(0,left)+'px';chartTip.style.top=top+'px';
  }
  function hideChartTip(){if(chartTip)chartTip.hidden=true}
  function markSelectedPoint(){document.querySelectorAll('#trend-chart .trend-point').forEach(node=>node.classList.toggle('is-selected',node.dataset.eventId===selected))}
  // Selection marker on the line chart: glides along the curve to the selected point.
  let trendPath=null,trendLengths=[],trendMarker=null,trendMarkerLen=null,trendFrame=0;
  const reduceMotion=()=>window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const easeInOut=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
  function placeMarker(len){const p=trendPath.getPointAtLength(len);trendMarker.setAttribute('cx',p.x.toFixed(2));trendMarker.setAttribute('cy',p.y.toFixed(2));trendMarkerLen=len}
  function moveTrendMarker(animate){
    if(!trendPath||!trendMarker)return;
    markSelectedPoint();
    const index=Math.max(0,events.findIndex(e=>e.event_id===selected));
    const target=trendLengths[index];
    cancelAnimationFrame(trendFrame);
    if(!animate||trendMarkerLen==null||reduceMotion()){placeMarker(target);return}
    const start=trendMarkerLen,steps=Math.abs(target-start)/((trendLengths[trendLengths.length-1]||1)/Math.max(1,events.length-1));
    const duration=Math.min(900,380+steps*90),t0=performance.now();
    trendMarker.classList.add('is-moving');
    const tick=now=>{const t=Math.min(1,(now-t0)/duration);placeMarker(start+(target-start)*easeInOut(t));if(t<1)trendFrame=requestAnimationFrame(tick);else trendMarker.classList.remove('is-moving')};
    trendFrame=requestAnimationFrame(tick);
  }
  // Treemap: a frosted-glass lens glides to the selected tile (see motion.js).
  let treemapLens=null;
  function moveTreemapHighlight(animate){
    const root=$('treemap');if(!root||!treemapLens)return;
    treemapLens.move(root.querySelector('.treemap-rect.is-selected'),animate);
  }
  // Double-click a tile (or use the explore button): the tile expands into the calendar page.
  function openTimeline(e,tile){
    const url='timeline.html?event='+encodeURIComponent(e.event_id);
    try{sessionStorage.setItem('blg-selected-event',e.event_id)}catch(_){}
    if(window.BLGMotion&&tile)BLGMotion.go(url,tile,{kind:'timeline',label:e.name,from:tile.querySelector('strong')});
    else location.assign(url);
  }
  function updateFocusText(){}
  function select(id){
    selected=id;const e=selectedData();
    updateFocusText();
    if(!trendMarker)renderTrend();else moveTrendMarker(true);
    const treemap=$('treemap');
    if(!treemap.childElementCount)renderTreemap();
    else{treemap.querySelectorAll('.treemap-rect').forEach(node=>{const active=node.dataset.eventId===id;node.classList.toggle('is-selected',active);node.setAttribute('aria-pressed',String(active))});moveTreemapHighlight(true)}
    try{sessionStorage.setItem('blg-selected-event',id)}catch(_){}
  }
  // Charts draw in the first time the overview scrolls into view.
  function playCharts(){
    const scene=$('season');if(!scene)return;
    scene.classList.remove('charts-pending');
    const M=window.BLGMotion;if(!M||!M.canAnimate())return;
    const path=document.querySelector('#trend-chart .line-path');
    if(path){const length=path.getTotalLength();path.animate([{strokeDasharray:length+' '+length,strokeDashoffset:length},{strokeDasharray:length+' '+length,strokeDashoffset:0}],{duration:1300,easing:'cubic-bezier(.6,0,.25,1)'})}
    const dots=[...document.querySelectorAll('#trend-chart .trend-point')];
    document.querySelectorAll('#trend-chart .trend-area').forEach(area=>area.animate([{opacity:0},{opacity:1}],{duration:900,delay:500,fill:'backwards'}));
    dots.forEach((dot,index)=>dot.animate([{opacity:0,transform:'scale(0)'},{opacity:1,transform:'scale(1)'}],{duration:420,delay:150+index*(1150/Math.max(1,dots.length)),easing:'cubic-bezier(.3,1.6,.5,1)',fill:'backwards'}));
    if(trendMarker)trendMarker.animate([{opacity:0,transform:'scale(0)'},{opacity:1,transform:'scale(1)'}],{duration:520,delay:1350,easing:'cubic-bezier(.3,1.6,.5,1)',fill:'backwards'});
    document.querySelectorAll('#trend-chart .grid-line,#trend-chart .baseline,#trend-chart .axis-label').forEach((node,index)=>node.animate([{opacity:0},{opacity:1}],{duration:500,delay:index*25,fill:'backwards'}));
    const tiles=[...document.querySelectorAll('#treemap .treemap-rect')];
    tiles.forEach((tile,index)=>{
      tile.animate([{opacity:0,transform:'scale(.82)'},{opacity:1,transform:'scale(1)'}],{duration:620,delay:200+index*90,easing:'cubic-bezier(.22,1.2,.36,1)',fill:'backwards'});
      const badge=tile.querySelector('.event-badge');
      if(badge)badge.animate([{opacity:0,transform:'translateY(10px) scale(.7)'},{opacity:1,transform:'none'}],{duration:520,delay:420+index*90,easing:'cubic-bezier(.3,1.4,.5,1)',fill:'backwards'});
    });
    if(treemapLens)treemapLens.el.animate([{opacity:0,transform:'scale(1.18)'},{opacity:1,transform:'scale(1)'}],{duration:560,delay:300+tiles.length*90,easing:'cubic-bezier(.3,1.3,.5,1)',fill:'backwards'});
  }
  // Roster cards: hovering "draws" the card — one spin past its back, landing face up with a light sweep.
  function setupCardDraw(){
    const wide=window.matchMedia?window.matchMedia('(hover:hover) and (min-width:801px)'):null;
    document.querySelectorAll('.roster-grid .player-card').forEach(card=>{
      const back=document.createElement('span');back.className='card-back';back.setAttribute('aria-hidden','true');
      const logo=window.BLGLogos&&BLGLogos.team('Bilibili Gaming');
      if(logo){const img=document.createElement('img');img.src=logo;img.alt='';back.appendChild(img)}
      const shine=document.createElement('span');shine.className='card-shine';shine.setAttribute('aria-hidden','true');
      card.append(back,shine);
      let spin=null;
      const draw=()=>{
        const M=window.BLGMotion;
        if(!M||!M.canAnimate()||(wide&&!wide.matches))return;
        if(spin&&spin.playState==='running')return;
        // Quick flip to the back, a short hold while the crest glows, then the reveal.
        spin=card.animate([
          {rotate:'y 0deg',easing:'cubic-bezier(.5,0,.3,1)'},
          {rotate:'y 180deg',offset:.28,easing:'ease-in-out'},
          {rotate:'y 196deg',offset:.52,easing:'cubic-bezier(.6,0,.2,1)'},
          {rotate:'y 366deg',offset:.86,easing:'ease-out'},
          {rotate:'y 360deg'}
        ],{duration:1250});
        const crest=back.querySelector('img');
        if(crest)crest.animate([{transform:'scale(.85)',filter:'drop-shadow(0 0 6px rgba(63,179,255,.4))'},{transform:'scale(1.08)',filter:'drop-shadow(0 0 26px rgba(63,179,255,1))',offset:.6},{transform:'scale(1)',filter:'drop-shadow(0 0 16px rgba(63,179,255,.75))'}],{duration:620,delay:200,easing:'ease-out'});
        shine.animate([{opacity:0,backgroundPosition:'120% 0'},{opacity:1,offset:.25},{opacity:0,backgroundPosition:'-20% 0'}],{duration:760,delay:1000,easing:'ease-out'});
      };
      card.addEventListener('mouseenter',draw);
      card.addEventListener('focus',()=>{if(card.matches(':focus-visible'))draw()});
    });
  }
  function initScroll(){
    const top=$('topbar');const change=()=>top.classList.toggle('is-scrolled',window.scrollY>60);
    window.addEventListener('scroll',change,{passive:true});change();
    if('IntersectionObserver' in window){
      const observer=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('visible');observer.unobserve(e.target)}}),{threshold:.1});
      document.querySelectorAll('[data-reveal]').forEach(e=>observer.observe(e));
    } else document.querySelectorAll('[data-reveal]').forEach(e=>e.classList.add('visible'));
  }
  function init(){
    initScroll();
    try{const prev=sessionStorage.getItem('blg-selected-event');if(events.some(e=>e.event_id===prev))selected=prev}catch(_){}
    const scene=$('season');
    if(scene&&window.BLGMotion&&BLGMotion.canAnimate()){scene.classList.add('charts-pending');BLGMotion.onVisible(scene.querySelector('.overview-charts')||scene,playCharts,.2)}
    if(events.length)select(selected);
    setupCardDraw();
    const explore=$('explore-btn');if(explore)explore.addEventListener('click',()=>openTimeline(selectedData(),$('treemap').querySelector('.treemap-rect.is-selected')));
    document.querySelectorAll('[data-player]').forEach(node=>node.addEventListener('click',()=>{const p=node.dataset.player;try{sessionStorage.setItem('blg-selected-player',p)}catch(_){}const url='player.html?player='+encodeURIComponent(p);const name=node.querySelector('.player-meta strong');if(window.BLGMotion)BLGMotion.go(url,node,{kind:'player',label:name?name.textContent:p,from:name});else location.assign(url)}));
    let resizeTimer;window.addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{renderTreemap();renderTrend()},120)})
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();

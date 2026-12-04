(()=>{
  'use strict';
  const events=window.BLG_EVENTS||[];
  const series=window.BLG_SERIES||[];
  const select=document.getElementById('event-select');
  const title=document.getElementById('event-title');
  const monthTitle=document.getElementById('month-title');
  const previous=document.getElementById('previous-month');
  const next=document.getElementById('next-month');
  const grid=document.getElementById('calendar-grid');
  const detail=document.getElementById('match-detail');
  let selected='Worlds';
  let currentMonth;
  let selectedDate;
  let matches=[];
  let calendarLens=null;
  let pendingMotion=null; // {type:'month',dir} | {type:'event'} — how the next render should animate
  let firstRender=true;
  const M=()=>window.BLGMotion&&BLGMotion.canAnimate()?BLGMotion:null;
  // Double-click a date / MATCH BREAKDOWN: the day cell opens into the match page.
  function openMatch(match,cell){
    try{sessionStorage.setItem('blg-selected-series',match.series_id)}catch(error){}
    const url='match.html?series='+encodeURIComponent(match.series_id);
    if(window.BLGMotion&&cell){const logo=cell.querySelector('.day-teams img');if(logo)BLGMotion.go(url,cell,{kind:'match',image:logo.currentSrc||logo.src,from:logo});else BLGMotion.go(url,cell,{kind:'match',label:match.opponent,fromSize:14,fadeLabelIn:true})}
    else location.assign(url);
  }
  const placeLens=animate=>{if(calendarLens)calendarLens.move(grid.querySelector('button.calendar-day.selected'),animate)};
  try{const saved=sessionStorage.getItem('blg-selected-event');if(events.some(event=>event.event_id===saved))selected=saved}catch(error){}
  const requestedEvent=new URLSearchParams(location.search).get('event');
  if(events.some(event=>event.event_id===requestedEvent)){selected=requestedEvent;try{sessionStorage.setItem('blg-selected-event',selected)}catch(error){}}
  events.forEach(event=>{const option=document.createElement('option');option.value=event.event_id;option.textContent=event.name;select.appendChild(option)});
  const monthNumber=date=>Number(date.slice(0,4))*12+Number(date.slice(5,7))-1;
  const dateLabel=date=>new Intl.DateTimeFormat('en',{month:'short',day:'numeric',timeZone:'UTC'}).format(new Date(date+'T12:00:00Z'));
  function selectEvent(){
    const event=events.find(item=>item.event_id===selected)||events[0];
    matches=series.filter(match=>match.event_id===event.event_id).sort((first,second)=>first.series_index_in_event-second.series_index_in_event);
    if(pendingMotion&&pendingMotion.type==='event'&&M())M().swapText(title,event.name);else title.textContent=event.name;
    if(window.BLGMotion)BLGMotion.backdrop(document.querySelector('.timeline-background'),event.event_id,!!pendingMotion);
    select.value=event.event_id;
    let savedSeries;
    try{savedSeries=sessionStorage.getItem('blg-selected-series')}catch(error){}
    selectedDate=(matches.find(match=>match.series_id===savedSeries)||matches[0])?.start_date.slice(0,10);
    currentMonth=monthNumber(selectedDate);
    render();
  }
  function render(){
    const year=Math.floor(currentMonth/12);
    const month=currentMonth%12;
    const monthText=new Intl.DateTimeFormat('en',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(year,month,1)));
    if(pendingMotion&&M())M().swapText(monthTitle,monthText,{dir:pendingMotion.dir||1});else monthTitle.textContent=monthText;
    const months=matches.map(match=>monthNumber(match.start_date));
    previous.disabled=currentMonth<=Math.min(...months);
    next.disabled=currentMonth>=Math.max(...months);
    grid.replaceChildren();
    const start=(new Date(Date.UTC(year,month,1)).getUTCDay()+6)%7;
    for(let index=0;index<start;index++){const blank=document.createElement('div');blank.className='calendar-day blank';blank.setAttribute('aria-hidden','true');grid.appendChild(blank)}
    const count=new Date(Date.UTC(year,month+1,0)).getUTCDate();
    for(let day=1;day<=count;day++){
      const date=`${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
      const dayMatches=matches.filter(match=>match.start_date.slice(0,10)===date);
      const cell=document.createElement(dayMatches.length?'button':'div');
      cell.className='calendar-day'+(dayMatches.length?' has-match':'')+(date===selectedDate?' selected':'');
      const inner=document.createElement('span');inner.className='day-inner';cell.appendChild(inner);
      const number=document.createElement('span');number.className='day-number';number.textContent=day;inner.appendChild(number);
      if(dayMatches.length){
        cell.type='button';cell.dataset.date=date;cell.setAttribute('aria-pressed',String(date===selectedDate));
        cell.setAttribute('aria-label',`${dateLabel(date)}: ${dayMatches.map(match=>`vs ${match.opponent}, ${match.score}, ${match.won_series?'win':'loss'}`).join('; ')}`);
        const wins=dayMatches.filter(match=>match.won_series).length;
        cell.classList.add(wins===dayMatches.length?'is-win':wins===0?'is-loss':'is-mixed');
        dayMatches.forEach(match=>{
          // Opponent logo only; win / loss is carried by the cell colour.
          const teams=document.createElement('span');teams.className='day-teams';
          const src=window.BLGLogos&&BLGLogos.team(match.opponent);
          if(src){const img=document.createElement('img');img.src=src;img.alt=match.opponent;img.title=match.opponent;img.decoding='async';teams.appendChild(img)}
          else{const text=document.createElement('b');text.textContent=match.opponent;teams.appendChild(text)}
          inner.append(teams);
        });
        cell.addEventListener('click',()=>{selectedDate=date;grid.querySelectorAll('button.calendar-day').forEach(node=>{const active=node.dataset.date===selectedDate;node.classList.toggle('selected',active);node.setAttribute('aria-pressed',String(active))});placeLens(true);renderDetails()});
        if(dayMatches.length===1)cell.addEventListener('dblclick',()=>openMatch(dayMatches[0],cell));
      }
      grid.appendChild(cell);
    }
    if(window.BLGMotion){grid.classList.add('has-lens');calendarLens=calendarLens||BLGMotion.lens(grid,{inflate:3,className:'lens-calendar'});placeLens(false)}
    const motion=M();
    if(motion&&pendingMotion){
      const cells=grid.querySelectorAll('.calendar-day');
      if(pendingMotion.type==='month'){
        const dir=pendingMotion.dir;
        motion.stagger(cells,{from:{opacity:0,transform:`translateX(${dir*34}px)`},step:9,duration:460});
      }else{
        motion.stagger(cells,{from:{opacity:0,transform:'scale(.9)'},step:12,duration:460});
      }
      if(calendarLens)calendarLens.el.animate([{opacity:0,transform:'scale(1.15)'},{opacity:1,transform:'scale(1)'}],{duration:480,delay:260,easing:'cubic-bezier(.3,1.3,.5,1)',fill:'backwards'});
    }
    pendingMotion=null;
    renderDetails();
  }
  // Keep the match card vertically centred beside the calendar grid (not the heading above it).
  function alignPanel(){
    // The tournament picker and the card move together as one stack.
    const panel=detail.closest('.side-stack')||detail.closest('.match-panel'),section=grid.closest('.calendar-section');
    if(!panel||!section)return;
    if(window.matchMedia('(max-width: 900px)').matches){panel.style.marginTop='';return}
    const top=grid.offsetTop-section.offsetTop,offset=top+Math.max(0,(grid.offsetHeight-panel.offsetHeight)/2);
    panel.style.marginTop=Math.round(offset)+'px';
  }
  window.addEventListener('resize',()=>requestAnimationFrame(alignPanel));
  function renderDetails(){
    detail.replaceChildren();
    const dayMatches=matches.filter(match=>match.start_date.slice(0,10)===selectedDate);
    // Panel tint follows the result: blue when BLG won the series, red when they lost.
    const panel=detail.closest('.match-panel');if(panel){const one=dayMatches.length===1?dayMatches[0]:null;panel.classList.toggle('is-win',!!one&&!!one.won_series);panel.classList.toggle('is-loss',!!one&&!one.won_series)}
    if(!dayMatches.length){const empty=document.createElement('p');empty.className='empty-detail';empty.textContent='Select a match date';detail.appendChild(empty);return}
    // Scoreboard card: TAG [logo] 2 / 1 [logo] TAG, with an event / stage / format strip underneath.
    const L=window.BLGLogos;
    const el=(tag,cls,text)=>{const node=document.createElement(tag);if(cls)node.className=cls;if(text!=null)node.textContent=text;return node};
    const logo=(src,alt)=>{if(!src)return null;const img=el('img','mc-logo');img.src=src;img.alt=alt;return img};
    dayMatches.forEach(match=>{
      const card=el('div','match-detail-card');
      const main=el('div','mc-main');
      const [blgScore,oppScore]=String(match.score).split(':');
      const score=el('div','mc-score');
      score.append(el('b',match.won_series?'is-winner':'',blgScore),el('i',null,'/'),el('b',match.won_series?'':'is-winner',oppScore));
      const home=el('div','mc-team is-home');home.append(el('span','mc-tag','BLG'));const homeLogo=logo(L&&L.team('Bilibili Gaming'),'BLG');if(homeLogo)home.append(homeLogo);
      const away=el('div','mc-team is-away');const awayLogo=logo(L&&L.team(match.opponent),match.opponent);if(awayLogo)away.append(awayLogo);
      const awayTag=el('span','mc-tag',L?L.abbr(match.opponent):match.opponent);awayTag.title=match.opponent;away.append(awayTag);
      main.append(home,score,away);
      const foot=el('div','mc-foot');
      const badge=el('span','mc-event');const eventSrc=L&&L.event(match.event_id);if(eventSrc){const img=el('img');img.src=eventSrc;img.alt=match.event_name||'';badge.append(img)}
      foot.append(badge,el('span','mc-stage',`${match.event_name||''}${match.stage?' • '+match.stage:''}`),el('span','mc-format',(match.format||'').replace(/^BO/i,'Bo')));
      card.append(main,foot);detail.appendChild(card);
    });
    alignPanel();
    // Panel content slides in whenever the selected date changes (not on first paint).
    if(!firstRender&&M())M().stagger(detail.querySelectorAll('.match-detail-card>*'),{from:{opacity:0,transform:'translateX(18px)'},step:30,duration:420});
    firstRender=false;
  }
  function changeMonth(change){pendingMotion={type:'month',dir:change};currentMonth+=change;const first=matches.find(match=>monthNumber(match.start_date)===currentMonth);selectedDate=first?.start_date.slice(0,10);render()}
  previous.addEventListener('click',()=>changeMonth(-1));
  next.addEventListener('click',()=>changeMonth(1));
  select.addEventListener('change',()=>{pendingMotion={type:'event'};selected=select.value;try{sessionStorage.setItem('blg-selected-event',selected)}catch(error){}const url=new URL(location.href);if(url.searchParams.has('event')){url.searchParams.set('event',selected);history.replaceState(null,'',url)}selectEvent()});
  selectEvent();
})();

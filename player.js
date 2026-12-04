(()=>{
  'use strict';
  const byId=id=>document.getElementById(id);
  const players=window.BLG_CHAMPIONS||[];
  const metricsData=window.BLG_PLAYER_METRICS||[];
  const events=window.BLG_EVENTS||[];
  const playerSelect=byId('player-select');
  const scopeSelect=byId('scope-select');
  const params=new URLSearchParams(location.search);
  let selectedPlayer=params.get('player');
  let selectedScope;
  try{selectedPlayer=selectedPlayer||sessionStorage.getItem('blg-selected-player');selectedScope=sessionStorage.getItem('blg-selected-event')}catch(error){}
  if(!players.some(player=>player.player===selectedPlayer))selectedPlayer='Bin';
  if(!events.some(event=>event.event_id===selectedScope))selectedScope='All';
  // Players with a photo for the blurred page background (Flandre / Wenbo keep the plain backdrop).
  const PLAYER_PHOTOS={Bin:'bin',Xun:'xun',Knight:'knight',Viper:'viper',ON:'on'};
  let selectedChampion=null;
  let view='dot';
  let shownView=null,shownChampion=null,shownKey=null,enterTimer=0;
  let rankingKey=null,firstRender=true;
  const M=()=>window.BLGMotion&&BLGMotion.canAnimate()?BLGMotion:null;
  const metricKeys=[['KDA','kda'],['DPM','dpm'],['CSPM','cspm'],['Earned GPM','earned_gpm'],['Kill participation','kill_participation'],['Damage share','damage_share'],['VSPM','vspm'],['GD@15','golddiffat15']];
  players.forEach(player=>{const option=document.createElement('option');option.value=player.player;option.textContent=player.player;playerSelect.appendChild(option)});
  const fullOption=document.createElement('option');fullOption.value='All';fullOption.textContent='Full season';scopeSelect.appendChild(fullOption);
  events.forEach(event=>{const option=document.createElement('option');option.value=event.event_id;option.textContent=event.name;scopeSelect.appendChild(option)});
  function currentData(){const player=players.find(item=>item.player===selectedPlayer);const measures=metricsData.find(item=>item.player===selectedPlayer);const ranking=(selectedScope==='All'?player?.all_season:player?.events?.[selectedScope])?.ranking||[];const championMetrics=selectedScope==='All'?measures?.full_season_champions:measures?.events?.[selectedScope]?.champions;return {player,measures,ranking,championMetrics:championMetrics||[]}}
  function render(){
    const {player,measures,ranking,championMetrics}=currentData();
    if(!player||!measures)return;
    playerSelect.value=selectedPlayer;scopeSelect.value=selectedScope;
    if(window.BLGMotion){const photo=PLAYER_PHOTOS[selectedPlayer];const champ=selectedChampion?String(selectedChampion).replace(/[^A-Za-z0-9]/g,''):null;
      // Selected champion -> its splash art; otherwise the player's photo. Cross-fades either way.
      BLGMotion.backdrop(document.querySelector('.analytics-background'),champ?'champ-'+champ:'player-'+selectedPlayer,!firstRender,champ?'assets/splash/'+champ+'.jpg':(photo?'assets/backgrounds/player-'+photo+'.jpg':null),1100)}
    const motion=firstRender?null:M();const setText=(el,text)=>{if(motion)motion.swapText(el,text);else el.textContent=text};setText(byId('player-name'),player.player.toUpperCase());byId('player-role').textContent=player.position+'  /  BILIBILI GAMING';
    const rankingRoot=byId('ranking');const key=selectedPlayer+'|'+selectedScope;const rebuild=key!==rankingKey;rankingKey=key;if(rebuild)rankingRoot.replaceChildren();byId('ranking-empty').hidden=ranking.length>0;
    const max=Math.max(1,...ranking.map(item=>item.picks));
    byId('all-champions').setAttribute('aria-pressed',String(selectedChampion===null));
    if(!rebuild)rankingRoot.querySelectorAll('.rank-row').forEach(row=>row.setAttribute('aria-pressed',String(row.dataset.champion===selectedChampion)));
    if(rebuild)ranking.forEach(item=>{const button=document.createElement('button');button.dataset.champion=item.champion;button.type='button';button.className='rank-row';button.setAttribute('aria-pressed',String(item.champion===selectedChampion));button.setAttribute('aria-label',`${item.champion}: ${item.picks} picks, ${item.wins} wins, ${item.losses} losses, ${item.win_rate==null?'N/A':item.win_rate.toFixed(1)+'%'} win rate`);const name=document.createElement('span');name.className='rank-name';const champIcon=window.BLGLogos&&BLGLogos.champion(item.champion);if(champIcon){const icon=document.createElement('img');icon.className='rank-icon';icon.src=champIcon;icon.alt='';icon.loading='lazy';icon.onerror=()=>icon.remove();name.appendChild(icon)}const nameText=document.createElement('span');nameText.textContent=item.champion;name.appendChild(nameText);const track=document.createElement('span');track.className='rank-track';const wins=document.createElement('span');wins.className='rank-wins';wins.style.width=(item.wins/max*100)+'%';const losses=document.createElement('span');losses.className='rank-losses';losses.style.width=(item.losses/max*100)+'%';track.append(wins,losses);const count=document.createElement('span');count.className='rank-count';count.textContent=item.picks;const rate=document.createElement('span');rate.className='rank-winrate';rate.textContent=item.win_rate==null?'N/A':item.win_rate.toFixed(1)+'%';button.append(name,track,count,rate);button.addEventListener('click',()=>{selectedChampion=selectedChampion===item.champion?null:item.champion;render()});rankingRoot.appendChild(button)});
    const play=M();
    if(rebuild&&play){const wait=firstRender?Math.max(120,play.arrivalDelay()):0;play.stagger(rankingRoot.children,{from:{opacity:0,transform:'translateX(-12px)'},delay:wait,step:28,duration:420});play.growWidths(rankingRoot.querySelectorAll('.rank-wins,.rank-losses'),{delay:wait+80,step:22,duration:720})}
    const selected=ranking.find(item=>item.champion===selectedChampion);
    const selectedPanel=byId('ranking-selected');selectedPanel.replaceChildren();
    if(selected){const name=document.createElement('strong');name.textContent=selected.champion;selectedPanel.appendChild(name);[`${selected.picks} picks`,`${selected.wins}–${selected.losses} record`,`${selected.win_rate==null?'N/A':selected.win_rate.toFixed(1)+'%'} win rate`].forEach(text=>{const span=document.createElement('span');span.textContent=text;selectedPanel.appendChild(span)});if(play&&selectedChampion!==shownChampion)play.stagger(selectedPanel.children,{from:{opacity:0,transform:'translateY(8px)'},step:45,duration:380})}
    const champion=championMetrics.find(item=>item.champion===selectedChampion);
    const single=selectedScope==='All'&&selectedChampion===null;
    const scopeName=events.find(event=>event.event_id===selectedScope)?.name||'Full season';
    const comparisonLabel=selectedChampion||`${scopeName} · all champions`;
    const comparison=selectedChampion?champion:(selectedScope==='All'?measures.season_baseline:{games:measures.events?.[selectedScope]?.games??0,metrics:measures.events?.[selectedScope]?.scope_metrics});
    setText(byId('comparison-title'),single?'Full season · all champions':`Full season vs ${comparisonLabel}`);
    byId('comparison-legend').hidden=single;byId('champion-legend').textContent=comparisonLabel;byId('season-sample').textContent='n = '+measures.season_baseline.games;byId('champion-sample').textContent='n = '+(comparison?.games??0);
    byId('dot-view').setAttribute('aria-pressed',String(view==='dot'));byId('radar-view').setAttribute('aria-pressed',String(view==='radar'));byId('dot-container').hidden=view!=='dot';byId('radar-container').hidden=view!=='radar';const switched=view!==shownView||selectedChampion!==shownChampion||key!==shownKey;shownView=view;shownChampion=selectedChampion;shownKey=key;
    const baseline=measures.season_baseline.metrics;
    renderDots(baseline,comparison?.metrics,comparisonLabel,single);
    renderRadar(baseline,comparison?.metrics,comparisonLabel,single);
    const seasonSample=baseline.golddiffat15?.n??0;const comparisonSample=comparison?.metrics?.golddiffat15?.n??0;if(switched)playEnter(byId(view==='dot'?'dot-container':'radar-container'));
    finishRender();
  }
  function playEnter(container){document.querySelectorAll('.is-entering').forEach(node=>node.classList.remove('is-entering'));void container.offsetWidth;container.classList.add('is-entering');clearTimeout(enterTimer);enterTimer=setTimeout(()=>container.classList.remove('is-entering'),1500)}
  const finishRender=()=>{firstRender=false};
  const percent=value=>value==null?'N/A':Number(value).toFixed(1);
  function renderDots(baseline,chosen,comparisonLabel,single){const chart=byId('dot-chart');chart.replaceChildren();metricKeys.forEach(([label,key],rowIndex)=>{const season=baseline?.[key],comparison=chosen?.[key];const first=season?.percentile,second=comparison?.percentile;const row=document.createElement('div');row.className='dot-row';row.style.setProperty('--i',rowIndex);row.setAttribute('role','img');const description=`${label}: full season percentile ${percent(first)}, n = ${season?.n??0}`+(single?'':`; ${comparisonLabel} percentile ${percent(second)}, n = ${comparison?.n??0}`);row.setAttribute('aria-label',description);row.title=description;const name=document.createElement('span');name.textContent=label;const track=document.createElement('span');track.className='dot-track';track.style.setProperty('--i',rowIndex);if(!single&&first!=null&&second!=null){const line=document.createElement('span');line.className='dot-connect'+(second<first?' rev':'');line.style.left=Math.min(first,second)+'%';line.style.width=Math.abs(first-second)+'%';track.appendChild(line)}if(first!=null){const point=document.createElement('span');point.className='plot-dot';point.style.left=first+'%';track.appendChild(point)}if(!single&&second!=null){const point=document.createElement('span');point.className='plot-dot champion';point.style.left=second+'%';track.appendChild(point)}else if(!single){const missing=document.createElement('span');missing.className='plot-missing';missing.textContent='N/A';track.appendChild(missing)}row.append(name,track);chart.appendChild(row)})}
  function renderRadar(baseline,chosen,comparisonLabel,single){const svg=byId('radar-chart');const season=metricKeys.map(([,key])=>baseline?.[key]?.percentile);const comparison=metricKeys.map(([,key])=>chosen?.[key]?.percentile);const complete=season.every(value=>value!=null)&&(single||comparison.every(value=>value!=null));byId('radar-empty').hidden=complete;svg.hidden=!complete;if(!complete){svg.replaceChildren();svg.removeAttribute('aria-label');return}const centerX=220,centerY=195,radius=126;const point=(index,value)=>{const angle=-Math.PI/2+index*Math.PI/4;return [centerX+Math.cos(angle)*radius*value/100,centerY+Math.sin(angle)*radius*value/100]};const polygon=values=>values.map((value,index)=>point(index,value).map(number=>number.toFixed(1)).join(',')).join(' ');const ring=value=>polygon(Array(8).fill(value));let content='<defs>'+'<radialGradient id="radar-bg" cx="50%" cy="50%" r="50%"><stop offset="0%" stop-color="#17323c" stop-opacity=".6"/><stop offset="100%" stop-color="#0a1218" stop-opacity=".2"/></radialGradient>'+'<linearGradient id="radar-fill-hex" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0ac8b9" stop-opacity=".34"/><stop offset="100%" stop-color="#0397ab" stop-opacity=".07"/></linearGradient>'+'<linearGradient id="radar-fill-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#c8aa6e" stop-opacity=".55"/><stop offset="100%" stop-color="#785a28" stop-opacity=".18"/></linearGradient>'+'</defs>';content+=`<polygon class="radar-base" points="${ring(100)}"></polygon>`;[25,50,75].forEach((value,index)=>{content+=`<polygon class="radar-grid" style="--i:${index}" points="${ring(value)}"></polygon>`});metricKeys.forEach(([label],index)=>{const [x,y]=point(index,100),[labelX,labelY]=point(index,119);const anchor=index===0||index===4?'middle':index<4?'start':'end';content+=`<line class="radar-spoke" style="--i:${index}" x1="${centerX}" y1="${centerY}" x2="${x}" y2="${y}"></line><text class="radar-label" style="--i:${index}" x="${labelX}" y="${labelY+4}" text-anchor="${anchor}">${label}</text>`});content+=`<polygon class="radar-grid outer" style="--i:3" points="${ring(100)}"></polygon>`;const nodes=(values,kind)=>values.map((value,index)=>{const [x,y]=point(index,value);return `<circle class="radar-node ${kind}" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.2"></circle>`}).join('');if(single){content+=`<polygon class="radar-season is-main" points="${polygon(season)}"></polygon>`+nodes(season,'season')}else{content+=`<polygon class="radar-season" points="${polygon(season)}"></polygon><polygon class="radar-champion" points="${polygon(comparison)}"></polygon>`+nodes(comparison,'champion')}svg.innerHTML=content;svg.setAttribute('aria-label',`Percentiles: ${metricKeys.map(([label],index)=>`${label}, full season ${percent(season[index])}`+(single?'':`, ${comparisonLabel} ${percent(comparison[index])}`)).join('; ')}`)}
  playerSelect.addEventListener('change',()=>{selectedPlayer=playerSelect.value;try{sessionStorage.setItem('blg-selected-player',selectedPlayer)}catch(error){}const url=new URL(location.href);url.searchParams.set('player',selectedPlayer);history.replaceState(null,'',url);selectedChampion=null;render()});
  scopeSelect.addEventListener('change',()=>{selectedScope=scopeSelect.value;if(selectedScope!=='All'){try{sessionStorage.setItem('blg-selected-event',selectedScope)}catch(error){}}selectedChampion=null;render()});
  byId('all-champions').addEventListener('click',()=>{selectedChampion=null;render()});
  byId('dot-view').addEventListener('click',()=>{view='dot';render()});byId('radar-view').addEventListener('click',()=>{view='radar';render()});
  render();
})();

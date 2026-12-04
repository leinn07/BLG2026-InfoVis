(()=>{
  'use strict';
  const byId=id=>document.getElementById(id);
  const params=new URLSearchParams(window.location.search);
  let seriesId=params.get('series');
  if(!seriesId){try{seriesId=sessionStorage.getItem('blg-selected-series')}catch(error){}}
  const series=(window.BLG_SERIES||[]).find(item=>item.series_id===seriesId);
  if(!series){byId('no-match').hidden=false;return}
  const games=(window.BLG_GAMES||[]).filter(game=>game.series_id===series.series_id).sort((first,second)=>first.game_number-second.game_number);
  if(!games.length){byId('no-match').hidden=false;return}
  try{sessionStorage.setItem('blg-selected-series',series.series_id);sessionStorage.setItem('blg-selected-event',series.event_id)}catch(error){}
  let gameIndex=Math.max(0,games.findIndex(game=>game.game_number===Number(params.get('game'))));
  let laneIndex=0;
  let firstRender=true;
  const M=()=>window.BLGMotion&&BLGMotion.canAnimate()?BLGMotion:null;
  byId('breakdown').hidden=false;
  if(window.BLGMotion)BLGMotion.backdrop(document.querySelector('.breakdown-background'),series.event_id,false);
  byId('series-score').append(document.createTextNode(series.score.replace(':',' : ')));
  const scoreLabel=document.createElement('small');scoreLabel.textContent='SERIES RESULT';byId('series-score').appendChild(scoreLabel);
  byId('opponent-name').textContent=series.opponent;
  const Logos=window.BLGLogos;
  [['home-logo','Bilibili Gaming'],['away-logo',series.opponent],['compare-home-logo','Bilibili Gaming'],['compare-away-logo',series.opponent]].forEach(([id,name])=>{const src=Logos&&Logos.team(name);const img=byId(id);if(img&&src){img.src=src;img.alt=name;img.hidden=false}});
  byId('compare-opponent').textContent=series.opponent;
  byId('lineup-opponent').textContent=series.opponent;
  const metrics=[['KILLS','kills'],['GOLD','totalgold'],['DAMAGE','damagetochampions'],['TOWERS','towers'],['DRAGONS','dragons'],['BARONS','barons']];
  const display=value=>value===null||value===undefined?'N/A':Number(value).toLocaleString('en-US');
  const compact=(value,key)=>value===null||value===undefined?'N/A':(key==='totalgold'||key==='damagetochampions'?(value/1000).toFixed(1)+'k':String(value));
  const kda=player=>[player?.kills,player?.deaths,player?.assists].map(value=>value===null||value===undefined?'N/A':value).join('/');
  function render(){
    const game=games[gameIndex];
    const tabs=byId('game-tabs');tabs.replaceChildren();games.forEach((item,index)=>{const button=document.createElement('button');button.type='button';button.setAttribute('aria-pressed',String(index===gameIndex));button.textContent='GAME '+item.game_number;if(item.blg_win!==null)button.classList.add(item.blg_win?'is-win':'is-loss');button.setAttribute('aria-label','Game '+item.game_number+(item.blg_win===null?'':item.blg_win?', BLG win':', BLG loss'));button.addEventListener('click',()=>{gameIndex=index;laneIndex=0;const url=new URL(window.location.href);url.searchParams.set('series',series.series_id);url.searchParams.set('game',String(item.game_number));history.replaceState(null,'',url);render()});tabs.appendChild(button)});
    const motion=firstRender?null:M();
    const setText=(el,text)=>{if(motion)motion.swapText(el,text);else el.textContent=text};
    setText(byId('game-context'),`GAME ${game.game_number} / TEAM COMPARISON`);
    const duration=game.duration_seconds==null?'N/A':`${Math.floor(game.duration_seconds/60)}:${String(game.duration_seconds%60).padStart(2,'0')}`;
    setText(byId('game-outcome'),(game.blg_win===null?'N/A':game.blg_win?'WIN':'LOSS')+' · '+duration);
    const comparison=byId('comparison');comparison.replaceChildren();
    metrics.forEach(([label,key])=>{const left=game.teams?.blg?.[key],right=game.teams?.opponent?.[key];const total=left+right;const row=document.createElement('div');row.className='metric'+(left==null||right==null?'':left>right?' lead-left':right>left?' lead-right':' even');const leftValue=document.createElement('strong');leftValue.textContent=compact(left,key);const leftBar=document.createElement('div');leftBar.className='metric-bar left';const leftFill=document.createElement('i');leftFill.style.width=left!=null&&right!=null&&total>0?(left/total*100)+'%':'0%';leftBar.appendChild(leftFill);const metricLabel=document.createElement('span');metricLabel.className='metric-name';const icon=Logos&&Logos.stat(key);if(icon){const img=document.createElement('img');img.src=icon;img.alt='';metricLabel.appendChild(img)}const labelText=document.createElement('span');labelText.textContent=label;metricLabel.appendChild(labelText);const rightBar=document.createElement('div');rightBar.className='metric-bar right';const rightFill=document.createElement('i');rightFill.style.width=left!=null&&right!=null&&total>0?(right/total*100)+'%':'0%';rightBar.appendChild(rightFill);const rightValue=document.createElement('strong');rightValue.textContent=compact(right,key);row.append(leftValue,leftBar,metricLabel,rightBar,rightValue);comparison.appendChild(row)});
    const lanes=game.lanes||[];if(laneIndex>=lanes.length)laneIndex=0;
    const list=byId('lane-list');list.replaceChildren();
    lanes.forEach((lane,index)=>{const button=document.createElement('button');button.type='button';button.className='lane';button.setAttribute('aria-pressed',String(index===laneIndex));button.append(playerNode(lane.blg,false));const position=document.createElement('span');position.className='position';position.textContent=lane.position||'N/A';button.append(position,playerNode(lane.opponent,true));button.addEventListener('click',()=>{laneIndex=index;renderLanesSelection()});list.appendChild(button)});
    byId('partial-note').hidden=game.data_completeness!=='partial'&&!metrics.some(([,key])=>game.teams?.blg?.[key]==null||game.teams?.opponent?.[key]==null);
    renderLanesSelection();
    // Bars grow out from the centre line; rows and matchups rise in.
    const play=M();
    if(play){
      const wait=firstRender?Math.max(150,play.arrivalDelay()):0;
      play.growWidths(comparison.querySelectorAll('.metric-bar i'),{delay:wait,step:45,duration:780});
      play.stagger(comparison.querySelectorAll('.metric strong'),{from:{opacity:0},delay:wait+120,step:25,duration:500});
      play.stagger(list.querySelectorAll('.lane'),{from:{opacity:0,transform:'translateY(14px)'},delay:wait+180,step:55,duration:520});
    }
    firstRender=false;
  }
  function playerNode(player,opponent){const element=document.createElement('span');element.className='player'+(opponent?' opponent':'');const placeholder=document.createElement('span');placeholder.className='champion-placeholder';placeholder.setAttribute('aria-hidden','true');const champIcon=player?.champion&&Logos&&Logos.champion(player.champion);if(champIcon){const img=document.createElement('img');img.src=champIcon;img.alt='';img.loading='lazy';img.onerror=()=>{img.remove();placeholder.textContent=player.champion.slice(0,1)};placeholder.classList.add('has-icon');placeholder.appendChild(img)}else placeholder.textContent=player?.champion?.slice(0,1)||'?';const text=document.createElement('span');const name=document.createElement('strong');name.textContent=player?.player||'N/A';const sub=document.createElement('small');sub.textContent=`${player?.champion||'N/A'} · ${kda(player)}`;text.append(name,sub);if(opponent)element.append(text,placeholder);else element.append(placeholder,text);return element}
  function renderLanesSelection(){const lanes=games[gameIndex].lanes||[];const detail=byId('player-detail');detail.replaceChildren();byId('lane-list').querySelectorAll('.lane').forEach((node,index)=>node.setAttribute('aria-pressed',String(index===laneIndex)));const lane=lanes[laneIndex];if(!lane){detail.hidden=true;return}detail.hidden=false;const title=document.createElement('div');const label=document.createElement('span');label.className='detail-label';label.textContent=(lane.position||'N/A')+' MATCHUP';const names=document.createElement('strong');names.className='detail-title';names.textContent=`${lane.blg?.player||'N/A'} vs ${lane.opponent?.player||'N/A'}`;title.append(label,names);const stats=document.createElement('div');stats.className='detail-stats';[['DAMAGE','damagetochampions'],['GOLD','totalgold']].forEach(([labelText,key])=>{const row=document.createElement('div');row.append(document.createTextNode(labelText+' '));const values=document.createElement('b');values.textContent=`${display(lane.blg?.[key])} / ${display(lane.opponent?.[key])}`;row.appendChild(values);stats.appendChild(row)});detail.append(title,stats);if(!firstRender&&M())M().stagger(detail.children,{from:{opacity:0,transform:'translateY(10px)'},step:60,duration:420})}
  render();
})();

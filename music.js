/* Background music: "Know My Name" (2026 Worlds song, instrumental).
   Starts on load; the vinyl button in the top bar pauses / resumes it.
   Browsers block sound until the visitor interacts with the page, so if autoplay is refused
   the music starts on the first click or key press anywhere.
   The play position and on/off choice are kept for the session, so moving between pages
   continues the track instead of restarting it.
   In the single-file preview the player lives in the outer shell (window.__musicBridge),
   so it keeps playing across page changes. */
(()=>{
  'use strict';
  const KEY='blg-music';
  const SRC='assets/audio/know-my-name.mp3';
  const VOLUME=.8;
  const START_AT=10; // the instrumental's first ~10 s are very quiet; a fresh visit starts where the beat comes in
  const button=document.getElementById('music-toggle');
  if(!button)return;

  function load(){try{return JSON.parse(sessionStorage.getItem(KEY)||'')||{}}catch(_){return {}}}
  function save(next){try{sessionStorage.setItem(KEY,JSON.stringify(next))}catch(_){}}
  const state=Object.assign({on:true,time:0},load());

  function paint(playing){
    button.classList.toggle('is-playing',playing);
    button.setAttribute('aria-pressed',String(playing));
    button.setAttribute('aria-label',playing?'Pause music':'Play music');
    button.title=playing?'Pause music':'Play music';
  }

  /* ---- Preview: the outer shell owns the audio so it keeps playing across pages ----
     Calls go straight into the shell during the click itself (so the browser counts it as the
     visitor starting playback); if the shell still can't play, this page plays the track itself. */
  let shell=null;
  if(window.__musicBridge&&window.parent!==window){
    try{shell=window.parent.__blgMusic||null}catch(_){shell=null}
    const send=message=>{try{window.parent.postMessage({blgMusic:message},'*')}catch(_){}};
    let local=false;
    window.addEventListener('message',event=>{
      if(event.source!==window.parent||!event.data||local)return;
      if(typeof event.data.blgMusicState==='boolean')paint(event.data.blgMusicState);
      if(event.data.blgMusicFallback){local=true;startLocal(event.data.blgMusicFallback)}
    });
    const onClick=()=>{if(local)return;if(shell)shell.toggle();else send('toggle')};
    const onGesture=event=>{if(local||button.contains(event.target))return;if(shell)shell.unlock();else send('unlock')};
    button.addEventListener('click',onClick);
    document.addEventListener('pointerdown',onGesture,{capture:true});
    document.addEventListener('keydown',onGesture,{capture:true});
    if(shell)paint(shell.playing());
    send('hello');
    return;
  }
  startLocal(SRC);
  function startLocal(source){

  /* ---- Normal site ---- */
  const audio=new Audio(source);
  audio.loop=true;audio.preload='auto';audio.volume=0;
  let fadeFrame=0,waiting=false;
  // Timer-based fade (frame callbacks can be throttled in embedded previews); always lands on the target.
  function fadeTo(target,duration,done){
    clearInterval(fadeFrame);
    const start=audio.volume,t0=Date.now();
    fadeFrame=setInterval(()=>{
      const t=Math.min(1,(Date.now()-t0)/duration);
      audio.volume=Math.min(1,Math.max(0,start+(target-start)*t));
      if(t>=1){clearInterval(fadeFrame);audio.volume=target;if(done)done()}
    },40);
  }
  function play(){
    const attempt=audio.play();
    if(attempt&&attempt.then){
      attempt.then(()=>{waiting=false;paint(true);fadeTo(VOLUME,1200)}).catch(()=>{waiting=true;paint(false)});
    }else{paint(true);fadeTo(VOLUME,1200)}
  }
  function pause(){paint(false);fadeTo(0,300,()=>audio.pause())}
  function remember(){save({on:state.on,time:audio.currentTime||state.time||0})}

  // Resume where the previous page left off.
  audio.addEventListener('loadedmetadata',()=>{const at=state.time||START_AT;if(at<audio.duration)audio.currentTime=at},{once:true});
  let lastSave=0;
  audio.addEventListener('timeupdate',()=>{const now=Date.now();if(now-lastSave>1000){lastSave=now;remember()}});
  window.addEventListener('pagehide',remember);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')remember()});

  button.addEventListener('click',()=>{
    if(!audio.paused&&!waiting){state.on=false;pause()}
    else{state.on=true;waiting=false;play()}
    remember();
  });
  // Autoplay refused: start on the first interaction anywhere (the button handles its own click).
  const unlock=event=>{
    if(!waiting||!state.on||button.contains(event.target))return;
    play();
  };
  document.addEventListener('pointerdown',unlock,{capture:true});
  document.addEventListener('keydown',unlock,{capture:true});

  paint(false);
  if(state.on)play();
  window.BLGMusic={save:remember};
  }
})();

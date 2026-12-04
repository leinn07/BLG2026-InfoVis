/* Event and team logos, champion icons and match-stat icons (LoL Esports / Riot Games, for course use).
   Team names follow series-data.js `opponent`; files are named by team abbreviation. */
(()=>{
  'use strict';
  const asset=path=>(window.BLG_ASSETS&&window.BLG_ASSETS[path])||path;
  const EVENTS={LPL1:'LPL',LPL2:'LPL',LPL3:'LPL',FST:'FST',MSI:'MSI',Worlds:'Worlds'};
  const LIGHT_EVENTS={MSI:1,Worlds:1}; // white logos: drawn dark on the light treemap tiles
  const TEAMS={
    "Bilibili Gaming":"BLG","Anyone's Legend":"AL","BNK FEARX":"BFX","Dplus Kia":"DK","EDward Gaming":"EDG",
    "G2 Esports":"G2","Gen.G":"GEN","Hanwha Life Esports":"HLE","Invictus Gaming":"IG","JD Gaming":"JDG",
    "Karmine Corp":"KC","LGD Gaming":"LGD","LYON":"LYON","Movistar KOI":"MKOI","Ninjas in Pyjamas":"NIP",
    "T1":"T1","Team Liquid":"TLAW","Team WE":"WE","ThunderTalk Gaming":"TT","Top Esports":"TES","Weibo Gaming":"WBG"
  };
  const lower={};Object.keys(TEAMS).forEach(name=>{lower[name.toLowerCase()]=TEAMS[name]});
  // Champion display names whose Data Dragon file id differs; every other champion uses its name.
  const CHAMPION_IDS={"Cho'Gath":"Chogath","Dr. Mundo":"DrMundo","Jarvan IV":"JarvanIV","K'Sante":"KSante","Kai'Sa":"Kaisa",
    "Kha'Zix":"Khazix","Kog'Maw":"KogMaw","LeBlanc":"Leblanc","Lee Sin":"LeeSin","Miss Fortune":"MissFortune","Rek'Sai":"RekSai",
    "Renata Glasc":"Renata","Twisted Fate":"TwistedFate","Vel'Koz":"Velkoz","Wukong":"MonkeyKing","Xin Zhao":"XinZhao"};
  const STATS={kills:'kills.svg',totalgold:'totalgold.svg',damagetochampions:'damagetochampions.svg',towers:'towers.png',dragons:'dragons.png',barons:'barons.png'};
  window.BLGLogos={
    event:id=>EVENTS[id]?asset('assets/events/'+EVENTS[id]+'.png'):null,
    eventIsLight:id=>!!LIGHT_EVENTS[EVENTS[id]],
    abbr:name=>{const abbr=TEAMS[name]||lower[String(name||'').toLowerCase()];return abbr==='TLAW'?'TL':abbr||String(name||'').split(/\s+/).map(w=>w[0]).join('').toUpperCase().slice(0,4)},
    team:name=>{const abbr=TEAMS[name]||lower[String(name||'').toLowerCase()];return abbr?asset('assets/teams/'+abbr+'.png'):null},
    champion:name=>name?asset('assets/champions/'+(CHAMPION_IDS[name]||String(name).replace(/[^A-Za-z0-9]/g,''))+'.jpg'):null,
    stat:key=>STATS[key]?asset('assets/stats/'+STATS[key]):null
  };
})();

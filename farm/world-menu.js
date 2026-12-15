import { MODES, ROSTERS } from './mode-catalog.js';

export function createWorldMenu({portraits,onPlay,onSelectHero,onFocus,initialMode='farm',remembered={}}) {
 const root=document.getElementById('intro');
 const track=document.getElementById('worldTrack');
 const chars=document.getElementById('worldCharacters');
 const tabs=document.getElementById('worldTabs');
 const launch=document.getElementById('launchMode');
 const start=document.getElementById('start');
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let index=Math.max(0,MODES.findIndex(m=>m.id===initialMode));
 let hero=null,drag=null,lastSwipe=-1000,wheelLocked=false;
 const tiles=[];

 function selectHero(id) {
  const h=ROSTERS[MODES[index].id].find(h=>h.id===id);
  if(!h)return;
  hero=id;onSelectHero(MODES[index].id,id);
  for(const b of document.querySelectorAll('#heroGrid button'))b.setAttribute('aria-pressed',String(b.dataset.hero===id));
  document.getElementById('heroDescription').textContent=h.name+' · '+h.role;
 }
 function syncMedia() {
  for(let i=0;i<tiles.length;i++) {
   const video=tiles[i].querySelector('video');
   if(!video)continue;
   const play=i===index&&!root.hidden&&!document.hidden&&chars.hidden&&!reduced.matches;
   if(play) {
    // Only the focused clip is decoded. Neighbours use their full-resolution poster.
    if(!video.getAttribute('src'))video.src=MODES[i].video;
    video.play().catch(()=>{});
   } else {
    video.pause();
    // release the hardware decoder while the game runs (old iPads run out of GPU memory)
    if(root.hidden&&video.getAttribute('src')){video.removeAttribute('src');video.load();}
   }
  }
 }
 function render() {
  const m=MODES[index];
  root.dataset.world=m.id;
  root.style.setProperty('--world-accent',m.color);
  root.style.setProperty('--world-dark',m.dark);
  root.style.setProperty('--world-theme',m.theme);
  document.getElementById('worldCounter').textContent=String(index+1).padStart(2,'0')+' / 06';
  document.getElementById('worldStatus').textContent=m.status;
  for(let i=0;i<tiles.length;i++) {
   let offset=i-index;if(offset>3)offset-=6;if(offset< -3)offset+=6;
   const tile=tiles[i];
   tile.style.setProperty('--offset',offset);tile.dataset.side=offset<0?'prev':'next';
   tile.classList.toggle('is-active',i===index);
   tile.classList.toggle('is-neighbor',Math.abs(offset)===1);
   tile.setAttribute('aria-hidden',String(Math.abs(offset)>1));
   tile.tabIndex=Math.abs(offset)===1?0:-1;
   tabs.children[i].setAttribute('aria-selected',String(i===index));
  }
  launch.textContent=m.available?'Starten':'Demnächst';
  launch.disabled=!m.available;
  launch.setAttribute('aria-label',m.available?m.name+' starten':m.name+' ist später verfügbar');
  syncMedia();onFocus?.(m,!root.hidden);
 }
 function select(next) {
  if(!chars.hidden)return;
  index=(next+MODES.length)%MODES.length;
  render();
 }
 function requestFullscreen() {
  if(!document.fullscreenElement&&document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>{});
 }
 function closeCharacters() {
  chars.hidden=true;render();launch.focus();
 }
 function openCharacters() {
  const m=MODES[index];if(!m.available)return;
  chars.hidden=false;syncMedia();
  document.getElementById('characterWorld').textContent=m.name;
  document.getElementById('characterHeading').textContent='Charakter wählen';
  const grid=document.getElementById('heroGrid');grid.replaceChildren();grid.style.setProperty('--hero-cols',String(ROSTERS[m.id].length));grid.classList.toggle('wide',ROSTERS[m.id].length>4);
  for(const h of ROSTERS[m.id]) {
   const b=document.createElement('button');b.type='button';b.className='hero-card';b.dataset.hero=h.id;
   b.setAttribute('aria-label',h.name+', '+h.role);b.setAttribute('aria-pressed','false');
   const img=document.createElement('img');img.src=portraits.get(h.id)||'';img.alt=h.name;
   const n=document.createElement('strong');n.textContent=h.name;
   const role=document.createElement('small');role.textContent=h.role;
   b.append(img,n,role);b.onclick=()=>selectHero(h.id);grid.append(b);
  }
  selectHero(ROSTERS[m.id].some(h=>h.id===remembered[m.id])?remembered[m.id]:ROSTERS[m.id][0].id);
  start.disabled=false;start.textContent='Spielen';grid.firstElementChild.focus();
 }
 for(const [i,m] of MODES.entries()) {
  const tile=document.createElement('article');tile.className='world-tile';tile.dataset.mode=m.id;
  tile.style.setProperty('--tile-accent',m.color);tile.style.setProperty('--tile-dark',m.dark);tile.style.setProperty('--tile-theme',m.theme);
  tile.setAttribute('role','button');tile.setAttribute('aria-label',m.name+' auswählen');
  const art=document.createElement('img');art.src=m.image;art.alt='';art.className='world-art';art.decoding='async';tile.append(art);
  if(m.video) {
   const v=document.createElement('video');v.dataset.src=m.video;v.poster=m.image;v.muted=true;v.defaultMuted=true;v.loop=true;v.playsInline=true;v.preload='none';v.className='world-video';v.disablePictureInPicture=true;v.setAttribute('aria-label',m.name+' Spielvorschau');
   v.addEventListener('error',()=>{v.hidden=true;});tile.append(v);
  }
  if(m.hero) {
   const img=document.createElement('img');img.className='world-hero';img.src=m.hero;img.alt='';img.decoding='async';tile.append(img);
  }
  if(m.sparkle) {
   const stars=document.createElement('div');stars.className='world-sparkles';stars.setAttribute('aria-hidden','true');
   for(let n=0;n<20;n++) {
    const s=document.createElement('i');s.style.cssText=`--sx:${(n*37+13)%100}%;--sy:${(n*23+7)%100}%;--delay:${-(n%7)*.73}s;--size:${n%4===0?12:4}px`;stars.append(s);
   }
   tile.append(stars);
  }
  const copy=document.createElement('div');copy.className='world-tile-copy';
  const label=document.createElement('span');label.className='world-kicker';label.textContent=m.status;
  const title=document.createElement('h2');title.textContent=m.name;
  tile.style.setProperty('--title-vw',m.name.length>8?'10vw':m.name.length>6?'12vw':'17vw');
  copy.append(label,title);tile.append(copy);
  const side=document.createElement('span');side.className='world-side-title';side.textContent=m.name;side.setAttribute('aria-hidden','true');tile.append(side);
  tile.onclick=()=>{if(performance.now()-lastSwipe<450)return;if(i!==index)select(i);else requestFullscreen();};
  tile.addEventListener('keydown',e=>{if(e.code==='Enter'||e.code==='Space'){e.preventDefault();select(i);}});
  track.append(tile);tiles.push(tile);
  const dot=document.createElement('button');dot.type='button';dot.role='tab';dot.setAttribute('aria-label',m.name);dot.title=m.name;dot.style.setProperty('--dot-color',m.color);dot.onclick=()=>select(i);tabs.append(dot);
 }
 launch.onclick=()=>{requestFullscreen();openCharacters();};
 document.getElementById('worldFullscreen').onclick=requestFullscreen;
 document.getElementById('charactersBack').onclick=closeCharacters;
 start.onclick=()=>{remembered[MODES[index].id]=hero;onPlay(MODES[index].id,hero);};
 root.addEventListener('pointerdown',e=>{
  if(!chars.hidden||e.target.closest('button'))return;
  drag={id:e.pointerId,x:e.clientX,y:e.clientY};
 });
 root.addEventListener('pointerup',e=>{
  if(!drag||e.pointerId!==drag.id)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag=null;
  if(Math.abs(dx)>40&&Math.abs(dx)>Math.abs(dy)*1.2){lastSwipe=performance.now();select(index+(dx<0?1:-1));}
 });
 root.addEventListener('pointercancel',()=>drag=null);
 root.addEventListener('wheel',e=>{
  if(!chars.hidden||Math.abs(e.deltaX)<15)return;
  e.preventDefault();if(wheelLocked)return;
  select(index+(e.deltaX>0?1:-1));wheelLocked=true;setTimeout(()=>wheelLocked=false,350);
 },{passive:false});
 addEventListener('keydown',e=>{
  if(root.hidden||document.getElementById('menu').classList.contains('show'))return;
  if(e.code==='Tab'&&!chars.hidden) {
   const list=[...chars.querySelectorAll('button:not(:disabled)')];
   if(e.shiftKey&&document.activeElement===list[0]){e.preventDefault();list.at(-1).focus();}
   else if(!e.shiftKey&&document.activeElement===list.at(-1)){e.preventDefault();list[0].focus();}return;
  }
  if(!['ArrowLeft','ArrowRight','Enter','Escape'].includes(e.code))return;
  // Settings and fullscreen controls retain native keyboard activation.
  if(e.code==='Enter'&&chars.hidden&&document.activeElement?.closest('.world-header,.world-tabs,.world-tile'))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(e.code==='Escape'){if(!chars.hidden)closeCharacters();return;}
  if(!chars.hidden) {
   if(e.code==='Enter'){start.click();return;}
   const roster=ROSTERS[MODES[index].id],n=roster.length;selectHero(roster[(roster.findIndex(h=>h.id===hero)+(e.code==='ArrowRight'?1:n-1))%n].id);
  } else if(e.code==='Enter')openCharacters();
  else select(index+(e.code==='ArrowRight'?1:-1));
 },true);
 document.addEventListener('visibilitychange',syncMedia);reduced.addEventListener('change',syncMedia);
 render();
 return {
  show(mode){root.hidden=false;chars.hidden=true;if(mode)index=Math.max(0,MODES.findIndex(m=>m.id===mode));render();},
  hide(){root.hidden=true;syncMedia();onFocus?.(MODES[index],false);},select,openCharacters,get mode(){return MODES[index].id;}
 };
}

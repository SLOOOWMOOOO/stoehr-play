{
const I={
 home:'<rect x="3" y="3" width="8" height="8" rx="2.5" fill="currentColor" stroke="none"/><rect x="13" y="3" width="8" height="8" rx="2.5" fill="currentColor" stroke="none"/><rect x="3" y="13" width="8" height="8" rx="2.5" fill="currentColor" stroke="none"/><rect x="13" y="13" width="8" height="8" rx="2.5" fill="currentColor" stroke="none"/>',
 yt:'<rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3z" fill="currentColor"/>',
 tv:'<rect x="3" y="7" width="18" height="12" rx="3"/><path d="m8 3 4 4 4-4M7 22h10"/>',
 ev:'<rect x="4" y="3" width="10" height="18" rx="2"/><path d="M14 9h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-3-3M10 7l-2 4h3l-2 4"/>',
 games:'<path d="M6 8h12a4 4 0 0 1 4 4l-.5 4a3 3 0 0 1-5.3 1.6L15 16H9l-1.2 1.6A3 3 0 0 1 2.5 16L2 12a4 4 0 0 1 4-4zM7 11v4M5 13h4"/><circle cx="16" cy="12" r=".6" fill="currentColor"/><circle cx="18" cy="14" r=".6" fill="currentColor"/>',
 sun:'<circle cx="12" cy="12" r="4.5"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
 moon:'<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
 lock:'<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
 back:'<path d="M15 5l-7 7 7 7"/>',
 pause:'<path d="M8 5v14M16 5v14"/>',
 play:'<path d="M7 4v16l13-8z" fill="currentColor"/>',
 ear:'<path d="M3 14v-2a9 9 0 0 1 18 0v2"/><rect x="2" y="14" width="5" height="7" rx="2"/><rect x="17" y="14" width="5" height="7" rx="2"/>',
 close:'<path d="M6 6l12 12M18 6 6 18"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
 eye:'<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
};
const ic=n=>`<svg viewBox="0 0 24 24">${I[n]}</svg>`;
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=s=>document.querySelector(s);
const sstore={get(k){try{return sessionStorage.getItem(k)}catch(e){return null}},set(k,v){try{sessionStorage.setItem(k,v)}catch(e){}},del(k){try{sessionStorage.removeItem(k)}catch(e){}}};
const lstore={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
const jget=(k,d)=>{try{return JSON.parse(lstore.get(k))??d}catch(e){return d}};
const jset=(k,v)=>lstore.set(k,JSON.stringify(v));
const CFG=window.SP_CONFIG||{};

const S=[
 {id:'yt',name:'YouTube',tab:'YouTube',sub:'Videos im Stand'},
 {id:'tv',name:'Live-TV',tab:'Live-TV',sub:'Bild im Stand, Ton bei der Fahrt'},
 {id:'ev',name:'Ladesäulen',tab:'Laden',sub:'Karte mit Navi',step:3,
  text:'Alle Ladesäulen in deiner Nähe auf einer Karte, mit Filter und Übergabe ans Navi.',
  list:['Filter nach Leistung (kW) und Anbieter','Supercharger und Fremdlader','Ein Tipp: Route ans Navi senden']},
 {id:'games',name:'Spiele',tab:'Spiele',sub:'Für Pausen und Laden',step:4,
  text:'Touch-freundliche Browserspiele für die Ladepause.',
  list:['Kurze Runden für zwischendurch','Groß und mit dem Finger spielbar','Highscores auf diesem Gerät']}
];

/* ---------- Theme ---------- */
const root=document.documentElement;
function setMode(m){root.dataset.mode=m;lstore.set('sp-mode',m);$('#theme').innerHTML=ic(m==='light'?'moon':'sun')}
let m=lstore.get('sp-mode');
if(!m){const vt=root.dataset.theme;m=vt||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark')}
setMode(m);
$('#theme').onclick=()=>setMode(root.dataset.mode==='light'?'dark':'light');

/* ---------- PIN ---------- */
const PIN_SALT='3d679ad74bcd4864864c2021608e0825',PIN_HASH='c7be0647388727a0beb07f462e7060291a7f38948d1e6924286404b9837f0e62';let entry='';
async function hashPin(p){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(PIN_SALT+p));return[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
const keys=['1','2','3','4','5','6','7','8','9','','0','del'];
$('#pad').innerHTML=keys.map(k=>k===''?'<span></span>':k==='del'?`<button class="ghost" data-k="del" aria-label="Löschen">${ic('back')}</button>`:`<button data-k="${k}">${k}</button>`).join('');
function dots(){[...$('#dots').children].forEach((d,i)=>d.classList.toggle('on',i<entry.length))}
function press(k){
 if(k==='del'){entry=entry.slice(0,-1);dots();return}
 if(entry.length>=4)return;
 entry+=k;dots();$('#msg').textContent='';
 if(entry.length===4)setTimeout(check,150);
}
async function check(){
 let ok=false;try{ok=(await hashPin(entry))===PIN_HASH}catch(e){}
 if(ok){sstore.set('sp-ok','1');unlock()}
 else{const d=$('#dots');d.classList.remove('err');void d.offsetWidth;d.classList.add('err');$('#msg').textContent='Falsche PIN';entry='';dots()}
}
$('#pad').onclick=e=>{const b=e.target.closest('button');if(b)press(b.dataset.k)};
addEventListener('keydown',e=>{if($('#lock').classList.contains('gone'))return;if(/^[0-9]$/.test(e.key))press(e.key);else if(e.key==='Backspace')press('del')});
function unlock(){$('#lock').classList.add('gone');$('#app').hidden=false;$('#nav').hidden=false;entry='';dots()}
function lock(){tv.stop();yt.close();sstore.del('sp-ok');$('#lock').classList.remove('gone');$('#app').hidden=true;$('#nav').hidden=true;$('#msg').textContent=''}
$('#lockbtn').innerHTML=ic('lock');$('#lockbtn').onclick=()=>lock();

/* ---------- Tiles + placeholder views ---------- */
$('#tiles').innerHTML=S.map(s=>`<button class="tile neu" data-go="${s.id}"><div class="top"><div class="round">${ic(s.id)}</div>${s.step?`<div class="tag in">Schritt ${s.step}</div>`:'<div class="tag in">Bereit</div>'}</div><b>${s.name}</b><span>${s.sub}</span></button>`).join('');
S.filter(s=>s.step).forEach(s=>{$('#v-'+s.id).innerHTML=`<h2>${s.name}</h2><div class="soon neu"><div class="round">${ic(s.id)}</div><div><h3>Kommt in Schritt ${s.step}</h3><p>${s.text}</p><ul>${s.list.map(x=>`<li>${x}</li>`).join('')}</ul></div></div>`});

/* ---------- Live-TV ---------- */
const CH=[
 {id:'ard',n:'Das Erste',s:'ARD',c:'#00325f',g:'Hauptsender',u:['https://daserste-live.ard-mcdn.de/daserste/live/hls/de/master.m3u8','https://daserste-live.ard-mcdn.de/daserste/live/hls/int/master.m3u8']},
 {id:'zdf',n:'ZDF',s:'ZDF',c:'#fa7d19',g:'Hauptsender',u:['https://zdf-hls-15.akamaized.net/hls/live/2016498/de/high/master.m3u8']},
 {id:'ts24',n:'tagesschau24',s:'ts24',c:'#0a3e7a',g:'Nachrichten',u:['https://tagesschau.akamaized.net/hls/live/2020115/tagesschau/tagesschau_1/master.m3u8']},
 {id:'phx',n:'phoenix',s:'phx',c:'#2c8fd1',g:'Nachrichten',u:['https://zdf-hls-19.akamaized.net/hls/live/2016502/de/high/master.m3u8']},
 {id:'zinfo',n:'ZDFinfo',s:'info',c:'#8b9a1e',g:'Doku',u:['https://zdf-hls-17.akamaized.net/hls/live/2016500/de/high/master.m3u8']},
 {id:'zneo',n:'ZDFneo',s:'neo',c:'#3aa8a8',g:'Serien',u:['https://zdf-hls-16.akamaized.net/hls/live/2016499/de/high/master.m3u8']},
 {id:'3sat',n:'3sat',s:'3sat',c:'#c4161c',g:'Kultur',u:['https://zdf-hls-18.akamaized.net/hls/live/2016501/dach/high/master.m3u8']},
 {id:'arte',n:'ARTE',s:'arte',c:'#f15a22',g:'Kultur',u:['https://artesimulcast.akamaized.net/hls/live/2030993/artelive_de/index.m3u8']},
 {id:'kika',n:'KiKA',s:'KiKA',c:'#7ab929',g:'Kinder',u:['https://kikageohls.akamaized.net/hls/live/2022693/livetvkika_de/master.m3u8','https://kikahls.akamaized.net/hls/live/2022690/livetvkika_ww/master.m3u8']},
 {id:'alpha',n:'ARD alpha',s:'α',c:'#4a6b8a',g:'Wissen',u:['https://mcdn.br.de/br/fs/ard_alpha/hls/de/master.m3u8']},
 {id:'br',n:'BR Fernsehen',s:'BR',c:'#0070bb',g:'Regional',u:['https://mcdn.br.de/br/fs/bfs_sued/hls/de/master.m3u8']},
 {id:'hr',n:'hr-fernsehen',s:'hr',c:'#00508c',g:'Regional',u:['https://hrhls.akamaized.net/hls/live/2024525/hrhls/index.m3u8']},
 {id:'ndr',n:'NDR',s:'NDR',c:'#0c4da2',g:'Regional',u:['https://mcdn.ndr.de/ndr/hls/ndr_fs/ndr_nds/master.m3u8']},
 {id:'wdr',n:'WDR',s:'WDR',c:'#00345e',g:'Regional',u:['https://wdr-live.ard-mcdn.de/wdr/live/hls/de/master.m3u8']},
 {id:'swr',n:'SWR BW',s:'SWR',c:'#e2001a',g:'Regional',u:['https://swrbwd-hls.akamaized.net/hls/live/2018672/swrbwd/master.m3u8']},
 {id:'mdr',n:'MDR Sachsen',s:'MDR',c:'#0059a6',g:'Regional',u:['https://mdrtvsnhls.akamaized.net/hls/live/2016928/mdrtvsn/index.m3u8']},
 {id:'rbb',n:'rbb Berlin',s:'rbb',c:'#e31d1a',g:'Regional',u:['https://rbb-hls-berlin.akamaized.net/hls/live/2017824/rbb_berlin/index.m3u8']},
 {id:'welt',n:'WELT',s:'WELT',c:'#0b2a4a',g:'Nachrichten · YouTube',yt:'UCZMsvbAhhRblVGXmEXW8TSA'},
 {id:'dw',n:'DW English',s:'DW',c:'#05a6e6',g:'International',u:['https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/master.m3u8']}
];

const EXT=[
 {n:'ProSieben',s:'P7',c:'#e3001b',g:'bei Joyn, kostenlos',u:'https://www.joyn.de/live-tv'},
 {n:'SAT.1',s:'SAT1',c:'#0d6bbf',g:'bei Joyn, kostenlos',u:'https://www.joyn.de/live-tv'},
 {n:'Kabel eins',s:'k1',c:'#2a2a2a',g:'bei Joyn, kostenlos',u:'https://www.joyn.de/live-tv'},
 {n:'RTL',s:'RTL',c:'#1a1a1a',g:'bei RTL+, Abo nötig',u:'https://plus.rtl.de/'},
 {n:'VOX',s:'VOX',c:'#c8102e',g:'bei RTL+, Abo nötig',u:'https://plus.rtl.de/'},
 {n:'ntv',s:'ntv',c:'#d4001a',g:'bei RTL+, Abo nötig',u:'https://plus.rtl.de/'}
];
/* Vollbild: Kino-Modus per CSS (geht überall, auch im Tesla) + echtes Vollbild, wo der Browser es kann */
const kino={
 on:null,
 kx(stage){if(!stage.querySelector('.kx')){const b=document.createElement('button');b.className='kx';b.setAttribute('aria-label','Vollbild beenden');b.innerHTML=ic('close');b.onclick=e=>{e.stopPropagation();kino.exit()};stage.appendChild(b)}},
 enter(stage){
  this.kx(stage);this.on=stage;stage.classList.add('kino');document.body.classList.add('kino');
  const d=document.documentElement,f=d.requestFullscreen||d.webkitRequestFullscreen;
  if(f){try{const p=f.call(d);if(p&&p.catch)p.catch(()=>{})}catch(e){}}
 },
 exit(){
  if(this.on){this.on.classList.remove('kino');this.on=null}
  document.body.classList.remove('kino');
  const x=document.exitFullscreen||document.webkitExitFullscreen;
  if((document.fullscreenElement||document.webkitFullscreenElement)&&x){try{const p=x.call(document);if(p&&p.catch)p.catch(()=>{})}catch(e){}}
 },
 toggle(stage){this.on?this.exit():this.enter(stage)}
};
['fullscreenchange','webkitfullscreenchange'].forEach(ev=>document.addEventListener(ev,()=>{if(!(document.fullscreenElement||document.webkitFullscreenElement)&&kino.on)kino.exit()}));
addEventListener('keydown',e=>{if(e.key==='Escape'&&kino.on)kino.exit()});

const tv={
 ch:null,mode:'video',el:null,hls:null,userPause:false,urlIx:0,switching:false,
 note(t){const n=$('#tvNote');$('#tvNoteTxt').textContent=t||'';n.classList.toggle('show',!!t)},
 ui(){
  $('#tvMode').innerHTML=this.mode==='video'?ic('ear')+'<span>Nur Ton</span>':ic('eye')+'<span>Bild an</span>';
  $('#tvMode').classList.toggle('on',this.mode==='audio');
  $('#tvMode').hidden=!!(this.ch&&this.ch.yt);$('#tvPlay').hidden=!!(this.ch&&this.ch.yt);
  const playing=this.el&&!this.el.paused;
  $('#tvPlay').innerHTML=ic(playing?'pause':'play');$('#tvPlay').setAttribute('aria-label',playing?'Pause':'Abspielen');
  document.querySelectorAll('.ch').forEach(b=>b.classList.toggle('act',this.ch&&b.dataset.ch===this.ch.id));
  $('#tvTitle').textContent=this.ch?this.ch.n:'Kein Sender';
  $('#tvSub').textContent=this.ch&&this.ch.yt?'Live über YouTube':!this.ch?'Video im Stand, Ton auch während der Fahrt':this.mode==='audio'?'Nur Ton, spart Daten und läuft während der Fahrt':'Live';
  home();
 },
 teardown(){
  if(this.hls){try{this.hls.destroy()}catch(e){}this.hls=null}
  if(this.el){this.el.onpause=null;try{this.el.pause();this.el.removeAttribute('src');this.el.load()}catch(e){}this.el.remove();this.el=null}
 },
 stop(){if(kino.on===$('#tvStage'))kino.exit();this.teardown();this.ch=null;$('#tvStage').innerHTML='<div class="empty">Wähle einen Sender.</div>';this.note('');this.ui()},
 start(ch,mode){
  yt.close();
  this.teardown();this.ch=ch;this.mode=mode||this.mode;this.userPause=false;this.urlIx=0;
  lstore.set('sp-tv-last',ch.id);
  this.load();
 },
 load(){
  const ch=this.ch,st=$('#tvStage');
  if(ch.yt){
   this.mode='video';
   st.innerHTML=`<iframe allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen src="https://www.youtube-nocookie.com/embed/live_stream?channel=${encodeURIComponent(ch.yt)}&autoplay=1&playsinline=1&rel=0"></iframe>`;
   kino.kx(st);this.note('Dieser Sender kommt über YouTube. Hier gibt es keinen Nur-Ton-Modus, während der Fahrt stoppt er.');this.ui();return;
  }
  const url=ch.u[this.urlIx],audio=this.mode==='audio';
  st.innerHTML=audio?`<div class="audio"><div class="wave"><i></i><i></i><i></i><i></i><i></i></div><b>${esc(ch.n)}</b><span>Nur Ton. Das Bild ist aus, damit es auch während der Fahrt weiterläuft.</span></div>`:'';
  const el=document.createElement(audio?'audio':'video');
  el.playsInline=true;el.setAttribute('playsinline','');el.autoplay=true;el.preload='auto';
  if(audio)el.style.display='none';
  st.appendChild(el);this.el=el;
  el.onplay=el.onplaying=()=>{this.ui()};
  el.onpause=()=>this.onPause();
  if(window.Hls&&Hls.isSupported()){
   const h=new Hls({capLevelToPlayerSize:!audio,startLevel:audio?0:-1,maxBufferLength:audio?20:30});
   this.hls=h;
   if(audio)h.on(Hls.Events.MANIFEST_PARSED,()=>{h.autoLevelCapping=0;h.currentLevel=0});
   h.on(Hls.Events.MANIFEST_PARSED,()=>{el.play().catch(()=>this.note('Tippe auf Abspielen, um den Ton zu starten.'))});
   h.on(Hls.Events.ERROR,(e,d)=>{if(!d.fatal)return;
    if(d.type===Hls.ErrorTypes.MEDIA_ERROR){try{h.recoverMediaError()}catch(x){}return}
    this.fail()});
   h.loadSource(url);h.attachMedia(el);
  }else if(el.canPlayType('application/vnd.apple.mpegurl')){
   el.src=url;el.onerror=()=>this.fail();el.play().catch(()=>{});
  }else{this.note('Dieser Browser kann keine Live-Streams abspielen.')}
  this.ui();
 },
 fail(){
  if(this.urlIx<this.ch.u.length-1){this.urlIx++;this.teardown();this.load();return}
  this.teardown();
  $('#tvStage').innerHTML='<div class="empty">Der Sender ist gerade nicht erreichbar. Viele Sender laufen nur in Deutschland.</div>';
  this.note('');this.ui();
 },
 onPause(){
  this.ui();
  if(this.switching||this.userPause||!this.el)return;
  // Video wurde nicht von uns gestoppt: im Tesla passiert das beim Losfahren. Dann auf Ton umschalten.
  if(this.mode==='video'&&!document.hidden){
   this.switching=true;
   setTimeout(()=>{this.switching=false;if(!this.el||!this.el.paused||this.userPause)return;
    this.mode='audio';this.teardown();this.load();
    this.note('Das Bild wurde gestoppt, vermutlich weil das Auto fährt. Der Ton läuft weiter. Im Stand: „Bild an“ tippen.')},400);
  }
 },
 toggleMode(){if(!this.ch||this.ch.yt)return;this.mode=this.mode==='video'?'audio':'video';this.userPause=false;this.note('');this.teardown();this.load()},
 togglePlay(){
  if(!this.ch){const c=CH.find(c=>c.id===lstore.get('sp-tv-last'))||CH[0];this.start(c);return}
  if(this.ch.yt)return;
  if(!this.el){this.load();return}
  if(this.el.paused){this.userPause=false;this.note('');
   if(this.hls){try{this.hls.startLoad()}catch(e){}}
   this.el.play().catch(()=>{})}
  else{this.userPause=true;this.el.pause()}
  this.ui();
 }
};
$('#tvList').innerHTML=CH.map(c=>`<button class="ch" data-ch="${c.id}"><span class="logo" style="background:${c.c}">${esc(c.s)}</span><div><b>${esc(c.n)}</b><span>${esc(c.g)}</span></div></button>`).join('')+`<p class="chhead">Privatsender öffnen sich in der offiziellen App-Seite</p>`+EXT.map(c=>`<a class="ch ext" href="${c.u}" target="_blank" rel="noopener"><span class="logo" style="background:${c.c}">${esc(c.s)}</span><div><b>${esc(c.n)} ↗</b><span>${esc(c.g)}</span></div></a>`).join('');
$('#tvList').onclick=e=>{const b=e.target.closest('.ch');if(b)tv.start(CH.find(c=>c.id===b.dataset.ch))};
$('#tvMode').onclick=()=>tv.toggleMode();
$('#tvPlay').onclick=()=>tv.togglePlay();
$('#tvFull').onclick=()=>{if(!tv.ch){tv.togglePlay()}kino.toggle($('#tvStage'))};
$('#tvStage').addEventListener('dblclick',()=>{if(tv.ch)kino.toggle($('#tvStage'))});

/* ---------- YouTube ---------- */
const YTAPI='https://www.googleapis.com/youtube/v3/';
const CATS=[['home','Startseite'],['subs','Meine Kanäle'],['liked','Mag ich',1],['lists','Playlists',1],['10','Musik'],['20','Gaming'],['17','Sport'],['24','Unterhaltung'],['25','Nachrichten'],['2','Autos'],['28','Wissen & Technik'],['23','Comedy'],['hist','Verlauf']];
const CATQ={'10':'Musik','20':'Gaming','17':'Sport','24':'Unterhaltung','25':'Nachrichten','2':'Autos','28':'Technik','23':'Comedy'};
/* Google-Anmeldung (nur Lesen: Abos, Playlists, Mag ich). Der Zugang bleibt nur in diesem Browser. */
const auth={
 scope:'https://www.googleapis.com/auth/youtube.readonly',
 tok(){const t=jget('sp-yt-tok',null);return t&&t.exp>Date.now()?t.at:''},
 me(){return jget('sp-yt-me',null)},
 ok(){return!!(CFG.googleClientId&&this.tok())},
 login(){
  const st=Math.random().toString(36).slice(2);try{sessionStorage.setItem('sp-oauth-st',st)}catch(e){}
  const p=new URLSearchParams({client_id:CFG.googleClientId,redirect_uri:location.origin+location.pathname.replace(/index\.html$/,''),response_type:'token',scope:this.scope,include_granted_scopes:'true',state:st});
  if(!this.me())p.set('prompt','select_account');
  location.href='https://accounts.google.com/o/oauth2/v2/auth?'+p;
 },
 clearCache(){try{Object.keys(sessionStorage).filter(k=>k.startsWith('sp-yc:')).forEach(k=>sessionStorage.removeItem(k))}catch(e){}},
 logout(){const t=this.tok();if(t)fetch('https://oauth2.googleapis.com/revoke?token='+encodeURIComponent(t),{method:'POST'}).catch(()=>{});
  try{localStorage.removeItem('sp-yt-tok');localStorage.removeItem('sp-yt-me')}catch(e){}this.clearCache()},
 expire(){try{localStorage.removeItem('sp-yt-tok')}catch(e){}},
 catch(){
  const h=new URLSearchParams(location.hash.slice(1));
  if(!h.get('access_token')&&!h.get('error'))return;
  let st=null;try{st=sessionStorage.getItem('sp-oauth-st');sessionStorage.removeItem('sp-oauth-st')}catch(e){}
  if(h.get('access_token')&&st&&h.get('state')===st){jset('sp-yt-tok',{at:h.get('access_token'),exp:Date.now()+((+h.get('expires_in')||3600)-60)*1000});this.clearCache()}
  history.replaceState(null,'',location.pathname+location.search+'#yt');
 }
};
auth.catch();
async function yapi(path,params){
 const k=yt.key();if(!k)throw new Error('Kein Schlüssel');
 const p=new URLSearchParams({...params,key:k});const url=YTAPI+path+'?'+p;
 const t=auth.ok()?auth.tok():'';
 const ck='sp-yc:'+(t?'u:':'')+path+'?'+new URLSearchParams(params);
 try{const c=JSON.parse(sessionStorage.getItem(ck));if(c&&Date.now()-c.t<6e5)return c.d}catch(e){}
 const r=await fetch(url,t?{headers:{Authorization:'Bearer '+t}}:{});const j=await r.json();
 if(r.status===401&&t){auth.expire();renderAcc();throw new Error('Die Anmeldung ist abgelaufen. Tippe oben auf „Anmelden“.')}
 if(j.error)throw new Error(j.error.errors?.[0]?.reason==='quotaExceeded'?'Tageslimit von YouTube erreicht, morgen geht es wieder.':(j.error.message||'Fehler'));
 try{sessionStorage.setItem(ck,JSON.stringify({t:Date.now(),d:j}))}catch(e){}
 return j;
}
function isoDur(s){const m=String(s||'').match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);return m?((+m[1]||0)*86400+(+m[2]||0)*3600+(+m[3]||0)*60+(+m[4]||0)):0}
function nViews(n){n=+n||0;return n>=1e6?(n/1e6).toFixed(1).replace('.',',')+' Mio. Aufrufe':n>=1e3?Math.round(n/1e3)+'.000 Aufrufe'.replace('.000',' Tsd.'):n+' Aufrufe'}
function ago(d){const s=(Date.now()-new Date(d))/1000;const u=[[31536000,'Jahr','Jahren'],[2592000,'Monat','Monaten'],[604800,'Woche','Wochen'],[86400,'Tag','Tagen'],[3600,'Stunde','Stunden'],[60,'Minute','Minuten']];for(const[x,a,b]of u){const n=Math.floor(s/x);if(n>=1)return'vor '+n+' '+(n===1?a:b)}return'gerade eben'}
function mapVid(it){const sn=it.snippet||{},cd=it.contentDetails||{},st=it.statistics||{};return{id:it.id,title:sn.title||'',ch:sn.channelTitle||'',chId:sn.channelId||'',dur:isoDur(cd.duration),views:st.viewCount,pub:sn.publishedAt,live:sn.liveBroadcastContent==='live'}}
async function details(ids){ids=ids.filter(Boolean);if(!ids.length)return[];const j=await yapi('videos',{part:'snippet,contentDetails,statistics',id:ids.join(','),hl:'de'});const m=new Map((j.items||[]).map(it=>[it.id,mapVid(it)]));return ids.map(i=>m.get(i)).filter(Boolean)}

const yt={
 player:null,cur:null,timer:null,apiReady:null,view:'home',more:null,
 key(){return CFG.youtubeKey||lstore.get('sp-yt-key')||''},
 hist(){return jget('sp-yt-hist',[])},
 saveHist(h){jset('sp-yt-hist',h.slice(0,40))},
 subs(){return jget('sp-yt-subs',[])},
 async allSubs(){
  const loc=this.subs();if(!auth.ok())return loc;
  let out=[],tok;
  for(let i=0;i<4;i++){const p={part:'snippet',mine:'true',maxResults:'50',order:'relevance'};if(tok)p.pageToken=tok;const j=await yapi('subscriptions',p);out=out.concat((j.items||[]).map(x=>({id:x.snippet.resourceId.channelId,title:x.snippet.title,thumb:x.snippet.thumbnails?.default?.url})));tok=j.nextPageToken;if(!tok)break}
  const ids=new Set(out.map(x=>x.id));return out.concat(loc.filter(x=>!ids.has(x.id)));
 },
 isSub(id){return this.subs().some(s=>s.id===id)},
 toggleSub(c){let s=this.subs();s=this.isSub(c.id)?s.filter(x=>x.id!==c.id):[{id:c.id,title:c.title,thumb:c.thumb},...s];jset('sp-yt-subs',s.slice(0,50))},
 api(){
  if(this.apiReady)return this.apiReady;
  this.apiReady=new Promise((res,rej)=>{
   if(window.YT&&YT.Player)return res();
   window.onYouTubeIframeAPIReady=()=>res();
   const s=document.createElement('script');s.src='https://www.youtube.com/iframe_api';s.onerror=()=>{this.apiReady=null;rej()};document.head.appendChild(s);
  });
  return this.apiReady;
 },
 async open(v){
  tv.stop();
  const old=this.hist().find(h=>h.id===v.id);
  const start=old&&old.dur&&old.t<old.dur-15?Math.floor(old.t):0;
  this.cur={id:v.id,title:v.title||old?.title||'YouTube-Video',ch:v.ch||old?.ch||'',chId:v.chId||old?.chId||'',t:start,dur:v.dur||old?.dur||0};
  this.remember();
  $('#ytPlayer').classList.add('show');kino.kx($('#ytStage'));$('#ytNote').classList.remove('show');
  this.head();
  go('yt');scrollTo({top:0,behavior:'smooth'});
  this.related();
  try{await this.api()}catch(e){$('#ytStage').innerHTML='<div class="empty">YouTube konnte nicht geladen werden. Bitte Internetverbindung prüfen.</div>';return}
  if(this.player&&this.player.loadVideoById){this.player.loadVideoById({videoId:v.id,startSeconds:start});return}
  $('#ytStage').innerHTML='<div id="ytFrame"></div>';kino.kx($('#ytStage'));
  this.player=new YT.Player('ytFrame',{videoId:v.id,host:auth.ok()?'https://www.youtube.com':'https://www.youtube-nocookie.com',
   playerVars:{autoplay:1,playsinline:1,rel:0,modestbranding:1,start,hl:'de'},
   events:{onReady:e=>e.target.playVideo(),onStateChange:e=>this.state(e.data)}});
 },
 head(){const c=this.cur;$('#ytTitle').textContent=c.title;$('#ytSub').innerHTML=c.chId?`<a href="#" data-chn="${esc(c.chId)}">${esc(c.ch)}</a>${c.t>5?' · weiter ab '+fmt(c.t):''}`:esc(c.ch)},
 async related(){
  const box=$('#ytMore');box.innerHTML='';
  if(!this.key())return;
  try{
   if(!this.cur.chId){const d=(await details([this.cur.id]))[0];if(d){Object.assign(this.cur,{title:d.title,ch:d.ch,chId:d.chId,dur:d.dur||this.cur.dur});this.head();this.remember()}}
   if(!this.cur.chId)return;
   const j=await yapi('playlistItems',{part:'contentDetails',playlistId:'UU'+this.cur.chId.slice(2),maxResults:'13'});
   const v=(await details((j.items||[]).map(i=>i.contentDetails.videoId))).filter(x=>x.id!==this.cur.id).slice(0,12);
   if(v.length)box.innerHTML=`<h3 class="sec">Mehr von ${esc(this.cur.ch)}</h3><div class="vids">${v.map(card).join('')}</div>`;
  }catch(e){}
 },
 state(s){
  if(!this.player||!this.cur)return;
  if(s===1){$('#ytNote').classList.remove('show');clearInterval(this.timer);this.timer=setInterval(()=>this.tick(),4000);
   const d=this.player.getVideoData?.();if(d&&d.title&&this.cur.title==='YouTube-Video'){this.cur.title=d.title;this.cur.ch=d.author||'';this.head()}}
  if(s===2){this.tick();clearInterval(this.timer);$('#ytNote').classList.add('show')}
  if(s===0){this.tick();clearInterval(this.timer)}
 },
 tick(){if(!this.player?.getCurrentTime||!this.cur)return;this.cur.t=this.player.getCurrentTime()||0;this.cur.dur=this.player.getDuration()||this.cur.dur;this.remember()},
 remember(){const h=this.hist().filter(x=>x.id!==this.cur.id);h.unshift({...this.cur,at:Date.now()});this.saveHist(h);if(this.view==='hist')this.show('hist');home()},
 close(){
  if(!this.cur&&!this.player)return;
  this.tick();clearInterval(this.timer);
  if(this.player){try{this.player.destroy()}catch(e){}this.player=null}
  if(kino.on===$('#ytStage'))kino.exit();
  this.cur=null;$('#ytStage').innerHTML='<div id="ytFrame"></div>';$('#ytPlayer').classList.remove('show');$('#ytMore').innerHTML='';
 },
 chips(){$('#ytChips').innerHTML=CATS.filter(([id,,x])=>(this.key()||id==='hist')&&(!x||auth.ok())).map(([id,n])=>`<button data-cat="${id}" class="${this.view===id?'on':''}">${id==='subs'&&auth.ok()?'Abos':n}</button>`).join('')},
 grid(list,title){return(title?`<h3 class="sec">${title}</h3>`:'')+(list.length?`<div class="vids">${list.map(card).join('')}</div>`:'<p class="muted">Nichts gefunden.</p>')},
 moreBtn(){return this.more?'<div class="morebox"><button class="btn" id="ytMoreBtn">Mehr laden</button></div>':''},
 async show(view,arg){
  this.view=view;this.more=null;this.chips();
  const m=$('#ytMain');
  if(view==='hist'){const h=this.hist();m.innerHTML=h.length?this.grid(h,'Zuletzt gesehen'):'<p class="muted">Noch nichts angesehen.</p>';return}
  if(!this.key()){m.innerHTML='';return}
  m.innerHTML='<p class="muted">Lade …</p>';
  try{
   if(view==='home'){
    let html='';const subs=(await this.allSubs()).slice(0,10);
    if(subs.length){
     const lists=await Promise.all(subs.map(s=>yapi('playlistItems',{part:'contentDetails',playlistId:'UU'+s.id.slice(2),maxResults:'4'}).then(j=>(j.items||[]).map(i=>({id:i.contentDetails.videoId,t:i.contentDetails.videoPublishedAt}))).catch(()=>[])));
     const ids=lists.flat().sort((a,b)=>String(b.t).localeCompare(String(a.t))).slice(0,12).map(x=>x.id);
     html+=this.grid(await details(ids),auth.ok()?'Neu von deinen Abos':'Neu von deinen Kanälen');
    }
    const j=await yapi('videos',{part:'snippet,contentDetails,statistics',chart:'mostPopular',regionCode:'DE',maxResults:'24',hl:'de'});
    html+=this.grid((j.items||[]).map(mapVid),'Trends in Deutschland');
    const h=this.hist().filter(x=>x.dur&&x.t>10&&x.t<x.dur-15).slice(0,6);
    if(h.length)html=this.grid(h,'Weiterschauen')+html;
    m.innerHTML=html;return;
   }
   if(view==='liked'){
    const load=async tok=>{const p={part:'snippet,contentDetails,statistics',myRating:'like',maxResults:'24',hl:'de'};if(tok)p.pageToken=tok;const j=await yapi('videos',p);this.more=j.nextPageToken?()=>load(j.nextPageToken):null;return(j.items||[]).map(mapVid)};
    const v=await load();m.innerHTML=this.grid(v,'Videos, die du magst')+this.moreBtn();return;
   }
   if(view==='lists'){
    const j=await yapi('playlists',{part:'snippet,contentDetails',mine:'true',maxResults:'50',hl:'de'});
    const l=j.items||[];
    m.innerHTML=l.length?`<h3 class="sec">Deine Playlists</h3><div class="vids">${l.map(x=>`<div class="vid" tabindex="0" role="button" data-pl="${esc(x.id)}"><div class="th"><img loading="lazy" alt="" src="${esc(x.snippet.thumbnails?.medium?.url||'')}"><i class="dur">${x.contentDetails.itemCount} Videos</i></div><b>${esc(x.snippet.title)}</b><span>Playlist</span></div>`).join('')}</div>`:'<p class="muted">Du hast noch keine Playlists.</p>';return;
   }
   if(view==='playlist'){
    const pl=(await yapi('playlists',{part:'snippet',id:arg,hl:'de'})).items?.[0];
    const load=async tok=>{const p={part:'contentDetails',playlistId:arg,maxResults:'24'};if(tok)p.pageToken=tok;const j=await yapi('playlistItems',p);this.more=j.nextPageToken?()=>load(j.nextPageToken):null;return(await details((j.items||[]).map(i=>i.contentDetails.videoId))).filter(Boolean)};
    const v=await load();m.innerHTML=this.grid(v,esc(pl?.snippet?.title||'Playlist'))+this.moreBtn();return;
   }
   if(view==='subs'){
    const s=await this.allSubs();
    m.innerHTML=s.length?`<h3 class="sec">Meine Kanäle</h3><div class="chgrid">${s.map(c=>`<button class="chcard neu" data-chn="${esc(c.id)}"><img alt="" src="${esc(c.thumb||'')}"><b>${esc(c.title)}</b></button>`).join('')}</div>`:'<p class="muted">Noch keine Kanäle. Öffne einen Kanal und tippe auf „Folgen“, dann siehst du seine neuen Videos auf der Startseite.</p>';return;
   }
   if(view==='search'){
    const load=async tok=>{const p={part:'snippet',type:'video',maxResults:'24',q:arg,regionCode:'DE',relevanceLanguage:'de',safeSearch:'moderate'};if(tok)p.pageToken=tok;const j=await yapi('search',p);this.more=j.nextPageToken?()=>load(j.nextPageToken):null;return details((j.items||[]).map(i=>i.id.videoId))};
    const v=await load();m.innerHTML=this.grid(v,`Ergebnisse für „${esc(arg)}“`)+this.moreBtn();return;
   }
   if(view==='channel'){
    const c=(await yapi('channels',{part:'snippet,statistics,contentDetails',id:arg,hl:'de'})).items?.[0];
    if(!c){m.innerHTML='<p class="muted">Kanal nicht gefunden.</p>';return}
    const info={id:c.id,title:c.snippet.title,thumb:c.snippet.thumbnails?.default?.url};
    const up=c.contentDetails.relatedPlaylists.uploads;
    const load=async tok=>{const p={part:'contentDetails',playlistId:up,maxResults:'24'};if(tok)p.pageToken=tok;const j=await yapi('playlistItems',p);this.more=j.nextPageToken?()=>load(j.nextPageToken):null;return details((j.items||[]).map(i=>i.contentDetails.videoId))};
    const v=await load();
    const subs=+c.statistics.subscriberCount||0;
    m.innerHTML=`<div class="chhero neu"><img alt="" src="${esc(c.snippet.thumbnails?.medium?.url||'')}"><div><h3>${esc(info.title)}</h3><span class="muted">${subs?nViews(subs).replace('Aufrufe','Abonnenten'):''}</span></div><button class="btn ${this.isSub(info.id)?'on':''}" id="ytSubBtn">${this.isSub(info.id)?'Gefolgt':'Folgen'}</button></div>`+this.grid(v,'Neueste Videos')+this.moreBtn();
    $('#ytSubBtn').onclick=()=>{this.toggleSub(info);const on=this.isSub(info.id);$('#ytSubBtn').textContent=on?'Gefolgt':'Folgen';$('#ytSubBtn').classList.toggle('on',on)};
    return;
   }
   // Kategorie
   let list;
   try{const j=await yapi('videos',{part:'snippet,contentDetails,statistics',chart:'mostPopular',regionCode:'DE',videoCategoryId:view,maxResults:'24',hl:'de'});list=(j.items||[]).map(mapVid)}catch(e){list=[]}
   if(!list.length){const j=await yapi('search',{part:'snippet',type:'video',maxResults:'24',q:CATQ[view]||'',regionCode:'DE',relevanceLanguage:'de',order:'viewCount',publishedAfter:new Date(Date.now()-7*864e5).toISOString()});list=await details((j.items||[]).map(i=>i.id.videoId))}
   m.innerHTML=this.grid(list,(CATS.find(c=>c[0]===view)||[])[1]);
  }catch(e){m.innerHTML=`<p class="muted">YouTube konnte nicht geladen werden: ${esc(e.message)}</p>`}
 },
 async loadMore(){if(!this.more)return;const b=$('#ytMoreBtn');b.textContent='Lade …';const fn=this.more;const v=await fn().catch(()=>[]);const gs=document.querySelectorAll('#ytMain .vids'),g=gs[gs.length-1];if(g)g.insertAdjacentHTML('beforeend',v.map(card).join(''));b.parentElement.outerHTML=this.moreBtn()}
};
function decode(s){const t=document.createElement('textarea');t.innerHTML=s||'';return t.value}
function fmt(t){t=Math.floor(t);const h=Math.floor(t/3600),m=Math.floor(t%3600/60),s=t%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0')}
function thumb(id){return`https://i.ytimg.com/vi/${encodeURIComponent(id)}/mqdefault.jpg`}
function card(v){
 const pr=v.dur&&v.t?Math.min(100,v.t/v.dur*100):0;
 const meta=[v.views?nViews(v.views):'',v.pub?ago(v.pub):''].filter(Boolean).join(' · ');
 return`<div class="vid" tabindex="0" role="button" data-v="${esc(v.id)}" data-t="${esc(v.title)}" data-c="${esc(v.ch)}" data-ci="${esc(v.chId||'')}" data-d="${esc(v.dur||0)}"><div class="th"><img loading="lazy" alt="" src="${thumb(v.id)}">${v.live?'<i class="dur live">LIVE</i>':v.dur?`<i class="dur">${fmt(v.dur)}</i>`:''}${pr>1?`<i class="prog" style="width:${pr.toFixed(1)}%"></i>`:''}</div><b>${esc(v.title)}</b><span>${v.chId?`<a href="#" data-chn="${esc(v.chId)}">${esc(v.ch)}</a>`:esc(v.ch)}</span>${meta?`<span>${meta}</span>`:''}</div>`;
}
function parseYt(s){s=s.trim();const m=s.match(/(?:youtu\.be\/|v=|\/shorts\/|\/live\/|\/embed\/)([\w-]{11})/);return m?m[1]:null}
function renderSetup(){
 $('#ytSetup').innerHTML=yt.key()?'':`<div class="setup neu"><h3>YouTube noch nicht eingerichtet</h3><p>Für Startseite, Suche und Kanäle braucht die Seite einen kostenlosen Schlüssel von Google. Bis dahin funktionieren Verlauf und eingefügte YouTube-Links.</p><div class="row2"><input id="keyIn" placeholder="Schlüssel einfügen" autocomplete="off"><button class="btn" id="keySave">Speichern</button></div></div>`;
 const ks=$('#keySave');if(ks)ks.onclick=()=>{const v=$('#keyIn').value.trim();if(v){lstore.set('sp-yt-key',v);renderSetup();yt.show('home')}};
}
$('#ytForm').onsubmit=e=>{e.preventDefault();const q=$('#ytQ').value.trim();if(!q)return;
 const id=parseYt(q);if(id){yt.open({id});$('#ytQ').value='';return}
 if(!yt.key()){$('#ytMain').innerHTML='<p class="muted">Die Suche geht erst mit Schlüssel. Ein YouTube-Link funktioniert schon.</p>';return}
 $('#ytQ').blur();yt.show('search',q)};
$('#ytChips').onclick=e=>{const b=e.target.closest('[data-cat]');if(b)yt.show(b.dataset.cat)};
document.addEventListener('click',e=>{
 const c=e.target.closest('[data-chn]');if(c){e.preventDefault();go('yt');yt.show('channel',c.dataset.chn);document.querySelector('#ytChips').scrollIntoView({behavior:'smooth'});return}
 if(e.target.closest('#ytMoreBtn')){yt.loadMore();return}
 const pl=e.target.closest('[data-pl]');if(pl){yt.show('playlist',pl.dataset.pl);return}
 const b=e.target.closest('.vid');if(b)yt.open({id:b.dataset.v,title:b.dataset.t,ch:b.dataset.c,chId:b.dataset.ci,dur:+b.dataset.d||0});
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.classList?.contains('vid'))e.target.click()});
$('#ytClose').onclick=()=>yt.close();
$('#ytFull').onclick=()=>kino.toggle($('#ytStage'));
async function renderAcc(){
 const b=$('#ytAcc');if(!b)return;
 if(!CFG.googleClientId||!yt.key()){b.hidden=true;return}
 b.hidden=false;
 if(!auth.ok()){b.innerHTML=`${ic('user')}Anmelden`;b.title='Mit deinem Google-Konto anmelden';b.onclick=()=>auth.login();yt.chips();return}
 let me=auth.me();
 if(!me){try{const c=(await yapi('channels',{part:'snippet',mine:'true'})).items?.[0];me={title:c?.snippet?.title||'',thumb:c?.snippet?.thumbnails?.default?.url||''};jset('sp-yt-me',me)}catch(e){me={}}}
 b.innerHTML=`${me.thumb?`<img alt="" src="${esc(me.thumb)}">`:ic('user')}Abmelden`;b.title='Von Google abmelden';
 b.onclick=()=>{auth.logout();renderAcc();yt.show('home')};yt.chips();
}
renderSetup();renderAcc();yt.show(yt.key()?'home':'hist');

/* ---------- Home "Weiterschauen" ---------- */
function home(){
 const h=yt.hist()[0];const sc=$('#featScreen'),btn=$('#featBtn');
 if(tv.ch){$('#featTxt').textContent=`Live-TV läuft: ${tv.ch.n}${tv.mode==='audio'?' (nur Ton)':''}`;sc.innerHTML=`<span class="logo" style="background:${tv.ch.c};width:72px;height:72px;font-size:18px">${esc(tv.ch.s)}</span>`;btn.dataset.go='tv';btn.lastChild.textContent='Zu Live-TV';btn.dataset.v='';return}
 if(h){$('#featTxt').textContent=h.title+(h.t>5?` · bei ${fmt(h.t)}`:'');sc.innerHTML=`<img alt="" src="${thumb(h.id)}" style="width:100%;height:100%;object-fit:cover;border-radius:24px">`;sc.style.padding='0';sc.style.overflow='hidden';btn.dataset.go='yt';btn.dataset.v=h.id;btn.lastChild.textContent='Weiterschauen';return}
 const last=CH.find(c=>c.id===lstore.get('sp-tv-last'));
 if(last){$('#featTxt').textContent=`Zuletzt: ${last.n}`;sc.innerHTML=`<span class="logo" style="background:${last.c};width:72px;height:72px;font-size:18px">${esc(last.s)}</span>`;btn.dataset.go='tv';btn.dataset.v='';btn.lastChild.textContent='Zu Live-TV'}
}
$('#featBtn').addEventListener('click',()=>{const b=$('#featBtn');if(b.dataset.v){const h=yt.hist().find(x=>x.id===b.dataset.v);if(h)yt.open(h)}else if(b.dataset.go==='tv'&&!tv.ch){const c=CH.find(c=>c.id===lstore.get('sp-tv-last'));if(c)tv.start(c)}});

/* ---------- Navigation ---------- */
const tabs=[{id:'home',tab:'Übersicht'},...S];
$('#nav').innerHTML=tabs.map(t=>`<button data-go="${t.id}">${ic(t.id)}${t.tab}</button>`).join('');
function go(id){
 if(document.querySelector('#v-'+id)?.classList.contains('act')&&id!=='home')return;
 if(!tabs.some(t=>t.id===id))id='home';
 document.querySelectorAll('.view').forEach(v=>v.classList.toggle('act',v.id==='v-'+id));
 document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('act',b.dataset.go===id));
 scrollTo({top:0});
 if(location.hash.slice(1)!==(id==='home'?'':id))history.replaceState(null,'',id==='home'?location.pathname+location.search:'#'+id);
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b)go(b.dataset.go)});
addEventListener('hashchange',()=>go(location.hash.slice(1)));
go(location.hash.slice(1));
tv.stop();

if(sstore.get('sp-ok')==='1')unlock();

/* ---------- Uhr ---------- */
function tick(){
 const d=new Date();
 $('#clock').textContent=d.toLocaleTimeString('de-DE',{hour:'2-digit',minute:'2-digit'});
 $('#date').textContent=d.toLocaleDateString('de-DE',{weekday:'long',day:'numeric',month:'long'});
 const h=d.getHours();
 $('#greet').textContent=(h<11?'Guten Morgen':h<18?'Hallo':'Guten Abend')
}
tick();setInterval(tick,10000);
}

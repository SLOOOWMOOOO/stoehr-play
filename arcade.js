(() => {
  const el = id => document.getElementById(id);
  const arena = el('arena'), canvas = el('action'), ctx = canvas.getContext('2d');
  const games = {mahjong:window.JadeMahjong,memory:window.PicturePairs,golf:window.LagoonGolf};
  const sheet = el('game-sheet'), picker = el('stage-picker');
  let prize=null;
  let kind, game, run, index, mode='closed', width, height, last, frame, pointer;
  let audio, sound=false, trigger, opener, covers=false;
  let duel=false, firstResult=null, accumulator=0, motor;
  let vehicle=0, saves = {};
  try { saves = JSON.parse(localStorage.getItem('sp-campaigns-1')) || {} } catch {}
  vehicle = Number.isInteger(saves.vehicle) && games.drive?.cars[saves.vehicle] ? saves.vehicle : 0;
  function persist() {
    try { localStorage.setItem('sp-campaigns-1',JSON.stringify(saves)) } catch {}
  }
  const record = i => saves[kind+i];
  const stars = n => '★'.repeat(n)+'☆'.repeat(3-n);
  const THEMES = {mahjong:['jade','gold','ice','bamboo','moon'],golf:['lagoon','desert','winter','jungle','space'],memory:['reef','dune','frost','canopy','orbit']};
  function theme(){
    const w=run?.chapter;if(!w||!THEMES[kind])return null;
    const i=game.chapters.indexOf(w);return i<0?null:kind+'-'+THEMES[kind][i];
  }

  /* ---------- Hauptmenü, Einstellungen, Erfolge & Shop ---------- */
  const LEVEL_DE={Easy:'Leicht','Medium-Easy':'Normal',Medium:'Mittel','Medium-Hard':'Schwer',Hard:'Experte'};
  const level=w=>LEVEL_DE[w.difficulty]||w.difficulty;
  const DESIGNS=[
    {id:'welt',name:'Weltfarben',price:0},
    {id:'koralle',name:'Koralle',price:150,color:'#f2857d'},
    {id:'gold',name:'Sonnengold',price:250,color:'#ffd36b'},
    {id:'neon',name:'Neon',price:350,color:'#69f5ff'},
    {id:'lavendel',name:'Lavendel',price:450,color:'#c9a7ff'},
    {id:'mint',name:'Mint',price:550,color:'#8ff0c4'}
  ];
  const MEDALS=[
    {id:'bronze',icon:'🥉',name:'Bronze',price:200},
    {id:'silber',icon:'🥈',name:'Silber',price:500},
    {id:'goldm',icon:'🥇',name:'Gold',price:1000},
    {id:'pokal',icon:'🏆',name:'Pokal',price:2000}
  ];
  const COLLECT={
    mahjong:[['🐉','Jadedrache',400],['🏮','Laterne',80],['🪭','Fächer',120],['🎋','Bambus',160],['🐢','Glücksschildkröte',240],['🌕','Mondscheibe',600]],
    memory:[['🐚','Muschel',80],['🦀','Krabbe',120],['🌵','Kaktus',160],['❄️','Eiskristall',240],['🦜','Papagei',400],['🪐','Planet',600]],
    golf:[['⛳','Goldene Fahne',600],['🦩','Flamingo',80],['🐫','Kamel',120],['⛄','Schneemann',160],['🐒','Äffchen',240],['🚀','Rakete',400]]
  };
  const BOOSTS={
    mahjong:{name:'Tipp-Paket',text:'3 Tipps ohne Zeitstrafe im nächsten Level',price:60},
    memory:{name:'Gedächtnis-Boost',text:'Längere Vorschau, +3 Züge oder +10 s',price:60},
    golf:{name:'Extra-Schlag',text:'Par +1 auf der nächsten Bahn',price:60}
  };
  saves.opts ||= {music:true,sfx:true,vol:.32};
  saves.shop ||= {};
  function opts(){return saves.opts}
  function shop(){return saves.shop[kind] ||= {spent:0,own:[],design:'welt',boost:0}}
  let boostArmed=false;
  const done=i=>!!record(i);
  function achievements(){
    const n=game.levels.length,cleared=game.levels.filter((_,i)=>done(i)).length;
    const starsTotal=game.levels.reduce((sum,_,i)=>sum+(record(i)?.stars||0),0);
    const list=[
      ['Erster Sieg','1 Level geschafft',cleared>=1,20],
      ['Warmgespielt','10 Level geschafft',cleared>=10,50],
      ['Halbzeit','Die Hälfte aller Level',cleared>=Math.ceil(n/2),150],
      ['Meister','Alle '+n+' Level geschafft',cleared>=n,400],
      ['Sternensammler','50 Sterne',starsTotal>=50,80],
      ['Sternenhimmel','150 Sterne',starsTotal>=150,200]
    ];
    for(const w of game.chapters||[]){
      let c=0,st=0;for(let j=w.start;j<w.start+w.count;j++){if(done(j)){c++;st+=record(j).stars}}
      list.push([w.name+' geschafft','Alle Level von '+w.name,c===w.count,100]);
      list.push(['Perfekt in '+w.name,'Alle Sterne in '+w.name,st===w.count*3,150]);
    }
    return list.map(([name,text,ok,reward])=>({name,text,ok,reward}));
  }
  function coins(){
    const starsTotal=game.levels.reduce((sum,_,i)=>sum+(record(i)?.stars||0),0);
    const bonus=achievements().reduce((sum,a)=>sum+(a.ok?a.reward:0),0);
    return starsTotal*10+bonus-shop().spent;
  }
  function buy(id,price){
    if(coins()<price)return false;
    const sh=shop();sh.spent+=price;
    if(id==='boost')sh.boost++;else sh.own.push(id);
    persist();tone(880,.2);return true;
  }
  function applyDesign(){
    const d=DESIGNS.find(d=>d.id===shop().design);
    if(d?.color)arena.style.setProperty('--accent',d.color);
  }
  function applyAudio(){
    if(!audio)return;
    window.gameMusic?.volume(opts().vol??.32);
    window.gameMusic?.enable(sound&&opts().music!==false,audio);
    if(sound&&opts().music!==false)window.gameMusic?.play(currentSong());
  }
  function ensureAudio(){
    const Audio=window.AudioContext||window.webkitAudioContext;
    if(!Audio)return;
    audio ||= new Audio();
    audio.resume();
    if(!sound){sound=true;el('sound-game').textContent='Ton an'}
  }
  function renderBoost(){
    const b=el('use-boost'),stock=shop().boost;
    b.hidden=!stock||duel;
    if(!stock)boostArmed=false;
    b.setAttribute('aria-pressed',boostArmed);
    b.textContent='⚡ '+BOOSTS[kind].name+' · '+stock+(boostArmed?' · aktiv':'');
  }
  el('use-boost').onclick=()=>{boostArmed=!boostArmed;renderBoost()};
  function applyBoost(){
    if(!boostArmed||duel||!shop().boost)return;
    shop().boost--;persist();boostArmed=false;
    if(kind==='mahjong')run.freeHints=3;
    if(kind==='memory'){run.wait+=3;if(run.limit)run.limit+=3;if(run.seconds)run.seconds+=10}
    if(kind==='golf')run.par+=1;
    renderBoost();
  }
  const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
  const ICON={
    play:'<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
    map:'<path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5zM9 4v13.5M15 6.5V20"/>',
    gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
    trophy:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
    exit:'<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l-5-5 5-5M5 12h12"/>',
    close:'<path d="M18 6 6 18M6 6l12 12"/>',
    lock:'<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    star:'<path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z" fill="currentColor" stroke="none"/>',
    bolt:'<path d="M13 2 4 14h8l-1 8 9-12h-8z" fill="currentColor" stroke="none"/>',
    sound:'<path d="M11 5 6 9H2v6h4l5 4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/>',
    mute:'<path d="M11 5 6 9H2v6h4l5 4z" fill="currentColor"/><path d="m22 9-6 6M16 9l6 6"/>',
    check:'<path d="M20 6 9 17l-5-5"/>',
    grid:'<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'
  };
  const icon=(name,cls='gm-ico')=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('class',cls);s.setAttribute('aria-hidden','true');s.innerHTML=ICON[name];return s};
  const coin=()=>make('i','coin');
  const TAGLINE={mahjong:'Jade-Solitaire in fünf Welten',memory:'Bilderpaare aus fünf Welten',golf:'Minigolf-Abenteuer in fünf Kapiteln'};
  const TITLE={mahjong:'Mahjong',memory:'Memory',golf:'Lagoon Golf'};
  let menuSong=null,artUrl='';
  function songName(name){
    const k=name&&name.split('-')[1],i=THEMES[kind]?.indexOf(k);
    return i>=0&&game.chapters[i]?game.chapters[i].name+'-Thema':'Menümusik';
  }
  function currentSong(){return mode==='menu'?menuSong:theme()}
  function setArt(world){
    const url='art/'+(world.art||world.name.toLowerCase())+'.jpg';
    if(url===artUrl)return;
    artUrl=url;
    const [a,b]=document.querySelectorAll('#game-menu .gm-art');
    b.style.backgroundImage='url("'+url+'")';
    b.classList.add('show');
    setTimeout(()=>{if(artUrl!==url)return;a.style.backgroundImage=b.style.backgroundImage;b.classList.remove('show')},700);
  }
  function renderNow(){
    const b=el('gm-now'),on=sound&&opts().music!==false;
    b.replaceChildren(make('span','eq'+(on?' on':'')),make('span','gm-now-text'));
    b.firstChild.append(make('i'),make('i'),make('i'),make('i'));
    const t=b.lastChild;
    t.append(make('small',null,on?'Jetzt läuft':'Musik aus'),make('b',null,on?songName(menuSong):'Zum Einschalten tippen'));
    b.append(icon(on?'sound':'mute'));
    b.onclick=()=>{
      if(on){sound=false;el('sound-game').textContent='Ton aus';try{localStorage.setItem('sp-game-sound','0')}catch{};window.gameMusic?.enable(false,audio)}
      else{opts().music=true;persist();ensureAudio();try{localStorage.setItem('sp-game-sound','1')}catch{}}
      applyAudio();renderNow();
    };
  }
  function medal(id,small){const m=make('span','medal '+id+(small?' sm':''));return m}
  function progressInfo(){
    const n=game.levels.length,cleared=game.levels.filter((_,i)=>done(i)).length;
    const st=game.levels.reduce((s,_,i)=>s+(record(i)?.stars||0),0);
    return {n,cleared,st};
  }
  function chapterRows(){
    const box=make('div','gm-chapters');
    game.chapters.forEach((world,wi)=>{
      const b=make('button','gm-chapter');
      let completed=0,st=0;
      for(let j=world.start;j<world.start+world.count;j++)if(record(j)){completed++;st+=record(j).stars}
      const locked=world.start>0&&!record(world.start-1);
      b.classList.toggle('locked',locked);
      b.setAttribute('aria-current',run.chapter===world);
      b.style.setProperty('--image','url("art/'+(world.art||world.name.toLowerCase())+'.jpg")');
      b.style.setProperty('--color',world.accent);
      const head=make('div','gm-chapter-copy');
      head.append(make('small',null,'Kapitel '+(wi+1)+' · '+level(world)),make('b',null,world.name));
      const bar=make('div','gm-bar');const fill=make('i');fill.style.width=(completed/world.count*100)+'%';bar.append(fill);
      const meta=make('div','gm-chapter-meta');
      if(locked){meta.append(icon('lock'),make('span',null,'Gesperrt · ansehen & Musik hören'))}
      else{meta.append(icon('star'),make('span',null,st+' / '+world.count*3),make('span',null,completed+' / '+world.count+' Level'))}
      head.append(bar,meta);
      b.append(head);
      b.onpointerenter=b.onfocus=()=>setArt(world);
      b.onclick=()=>choose(locked?world.start:world.start+Math.min(completed,world.count-1));
      box.append(b);
    });
    return box;
  }
  function shopTile(visual,name,sub,price,owned,onBuy){
    const b=make('button','gm-tile'+(owned?' owned':''));
    const v=make('div','gm-tile-visual');v.append(visual);
    const tag=make('em');
    if(owned){tag.append(icon('check'),make('span',null,'Gekauft'))}
    else if(price!=null){tag.append(coin(),make('span',null,price));if(coins()<price)b.classList.add('pricey')}
    b.append(v,make('b',null,name),make('span',null,sub));
    if(price!=null||owned)b.append(tag);
    b.onclick=onBuy;
    return b;
  }
  let shopTab='erfolge',resetArmed=false;
  function tabs(page){
    const nav=el('gm-tabs');nav.replaceChildren();
    for(const [p,ic,label] of [['chapters','map','Kapitel'],['settings','gear','Einstellungen'],['shop','trophy','Erfolge & Shop']]){
      const b=make('button','gm-tab');b.append(icon(ic),make('span',null,label));
      b.setAttribute('aria-current',page===p);
      b.onclick=()=>showMenu(page===p?'home':p);
      nav.append(b);
    }
  }
  function showMenu(page='home'){
    if(mode==='closed')return;
    cancelAnimationFrame(frame);cancelInput();
    mode='menu';
    sheet.hidden=true;
    el('game-stats').hidden=true;el('pause-game').hidden=true;el('mahjong-tools').hidden=true;el('memory-field').hidden=true;
    document.querySelector('#arena .game-bar').hidden=true;
    applyDesign();
    const menu=el('game-menu'),body=el('menu-body'),hero=el('gm-hero'),panel=el('gm-panel');
    const firstOpen=menu.hidden;
    menu.hidden=false;menu.dataset.page=page;menu.dataset.game=kind;
    if(firstOpen){menu.classList.remove('intro');void menu.offsetWidth;menu.classList.add('intro')}
    if(run.chapter)setArt(run.chapter);
    if(sound&&opts().music!==false&&menuSong)window.gameMusic?.play(menuSong);
    const wallet=coins();
    const cc=el('menu-coins');cc.replaceChildren(coin(),make('b',null,wallet));
    tabs(page);
    renderNow();
    const leave=el('menu-leave');leave.replaceChildren(icon('exit'),make('span',null,'Spiel verlassen'));leave.onclick=close;
    const dots=el('gm-dots');dots.replaceChildren();
    game.chapters.forEach(w=>{const d=make('i');if(w===run.chapter)d.className='on';else if(w.start===0||record(w.start-1))d.className='open';dots.append(d)});
    // Hero
    const {n,cleared,st}=progressInfo(),w=run.chapter;
    hero.replaceChildren();
    const kick=make('div','gm-kicker');
    const medals=MEDALS.filter(m=>shop().own.includes(m.id));
    if(medals.length){const row=make('span','gm-medals');medals.forEach(m=>row.append(medal(m.id,true)));kick.append(row)}
    kick.append(make('span',null,w?'Kapitel '+(game.chapters.indexOf(w)+1)+' · '+w.name:'Bereit'));
    const title=make('h1','gm-title',TITLE[kind]||game.name);
    const tag=make('p','gm-tagline',TAGLINE[kind]||'');
    const cta=make('div','gm-cta');
    const play=make('button','gm-primary');
    play.append(icon('play'),make('span',null,'Weiterspielen'));
    play.onclick=()=>choose(index);
    const pick=make('button','gm-secondary');
    pick.append(icon('grid'),make('span',null,'Level '+(run.number||index+1)+' · '+game.levels[index]));
    pick.onclick=()=>choose(index);
    cta.append(play,pick);
    const prog=make('div','gm-progress');
    const bar=make('div','gm-bar');const fill=make('i');fill.style.width=(cleared/n*100)+'%';bar.append(fill);
    const stats=make('div','gm-stats');
    stats.append(make('span',null,cleared+' / '+n+' Level'),make('span','gm-dot'));
    const sp=make('span');sp.append(icon('star'),document.createTextNode(' '+st+' / '+n*3));stats.append(sp);
    prog.append(bar,stats);
    hero.append(kick,title,tag,cta,prog);
    // Panel
    panel.hidden=page==='home';
    menu.classList.toggle('gm-dim',page!=='home');
    el('menu-kicker').textContent=TITLE[kind]||game.name;
    el('menu-title').textContent={home:'',chapters:'Kapitel',settings:'Einstellungen',shop:'Erfolge & Shop'}[page];
    el('menu-back').replaceChildren(icon('close'));
    el('menu-back').onclick=()=>showMenu('home');
    body.replaceChildren();
    if(page==='chapters')body.append(chapterRows());
    if(page==='settings'){
      const o=opts(),list=make('div','gm-list');
      const row=(label,sub)=>{const r=make('div','gm-row');const t=make('div','gm-row-text');t.append(make('b',null,label));if(sub)t.append(make('span',null,sub));r.append(t);return r};
      const toggle=(label,sub,key)=>{
        const r=row(label,sub),sw=make('button','gm-switch');
        sw.setAttribute('role','switch');sw.setAttribute('aria-checked',o[key]!==false);sw.setAttribute('aria-label',label);
        sw.append(make('i'));
        sw.onclick=()=>{o[key]=o[key]===false;persist();if(o[key]){ensureAudio();try{localStorage.setItem('sp-game-sound','1')}catch{}}applyAudio();showMenu('settings')};
        r.append(sw);return r;
      };
      list.append(toggle('Musik','Hintergrundmusik im Menü und in jeder Welt','music'),toggle('Soundeffekte','Klicks, Treffer und Jubel','sfx'));
      const vol=row('Musik-Lautstärke');const seg=make('div','gm-seg');
      for(const [v,l] of [[.16,'Leise'],[.32,'Mittel'],[.55,'Laut']]){
        const b=make('button',null,l);b.setAttribute('aria-pressed',Math.abs((o.vol??.32)-v)<.01);
        b.onclick=()=>{o.vol=v;persist();ensureAudio();applyAudio();showMenu('settings')};seg.append(b);
      }
      vol.append(seg);vol.classList.add('stack');list.append(vol);
      const des=row('Design','Akzentfarbe für dieses Spiel');des.classList.add('stack');
      const sw=make('div','gm-swatches');
      for(const d of DESIGNS.filter(d=>!d.price||shop().own.includes(d.id))){
        const b=make('button','gm-swatch');b.setAttribute('aria-pressed',shop().design===d.id);
        const dot=make('i');dot.style.background=d.color||'conic-gradient(#94ffd5,#ffda86,#9eeaff,#c2f68b,#dbb5ff,#94ffd5)';
        b.append(dot,make('span',null,d.name));
        b.onclick=()=>{shop().design=d.id;persist();if(d.id==='welt'&&run.chapter)arena.style.setProperty('--accent',run.chapter.accent);showMenu('settings')};
        sw.append(b);
      }
      const more=DESIGNS.filter(d=>d.price&&!shop().own.includes(d.id)).length;
      if(more){const b=make('button','gm-swatch more');b.append(make('i',null,'+'),make('span',null,more+' im Shop'));b.onclick=()=>{shopTab='shop';showMenu('shop')};sw.append(b)}
      des.append(sw);list.append(des);
      const reset=row(resetArmed?'Wirklich alles löschen?':'Fortschritt zurücksetzen','Level, Sterne, Münzen und Käufe dieses Spiels');
      reset.classList.add('danger');
      const rb=make('button','gm-danger',resetArmed?'Ja, löschen':'Zurücksetzen');
      rb.onclick=()=>{
        if(!resetArmed){resetArmed=true;showMenu('settings');resetArmed=false;return}
        for(const k of Object.keys(saves))if(k.startsWith(kind)&&/\d$/.test(k))delete saves[k];
        delete saves.shop[kind];persist();index=0;newRun();
        arena.style.setProperty('--accent',game.chapters[0].accent);
        showMenu('home');
      };
      reset.append(rb);list.append(reset);
      body.append(list);
    }
    if(page==='shop'){
      const seg=make('div','gm-seg big');
      for(const [t,l] of [['erfolge','Erfolge'],['shop','Shop'],['vitrine','Vitrine']]){
        const b=make('button',null,l);b.setAttribute('aria-pressed',shopTab===t);
        b.onclick=()=>{shopTab=t;showMenu('shop')};seg.append(b);
      }
      body.append(seg);
      if(shopTab==='erfolge'){
        const list=make('div','gm-list'),ach=achievements(),got=ach.filter(a=>a.ok).length;
        const sum=make('div','gm-summary');
        const sb=make('div','gm-bar');const sf=make('i');sf.style.width=(got/ach.length*100)+'%';sb.append(sf);
        sum.append(make('b',null,got+' von '+ach.length+' Erfolgen'),sb,make('span',null,'Jeder Stern bringt 10 Münzen, jeder Erfolg einen Bonus.'));
        body.append(sum);
        for(const a of ach){
          const r=make('div','gm-row gm-ach'+(a.ok?' got':''));
          const badge=make('span','gm-badge');badge.append(icon(a.ok?'trophy':'lock'));
          const t=make('div','gm-row-text');t.append(make('b',null,a.name),make('span',null,a.text));
          const rew=make('em');rew.append(coin(),make('span',null,'+'+a.reward));
          r.append(badge,t,rew);list.append(r);
        }
        body.append(list);
      }
      if(shopTab==='shop'){
        const sh=shop();
        const tryBuy=(id,price,owned)=>()=>{
          if(owned)return;
          if(!buy(id,price)){tone(140,.2);const c=el('menu-coins');c.classList.remove('nope');void c.offsetWidth;c.classList.add('nope');return}
          showMenu('shop');
        };
        const section=(title,sub)=>{const h=make('div','gm-section');h.append(make('h3',null,title),make('span',null,sub));body.append(h);const g=make('div','gm-grid');body.append(g);return g};
        const bo=BOOSTS[kind];
        section('Booster','Vor dem Level über ⚡ aktivieren').append(shopTile(icon('bolt','gm-big-ico'),bo.name,bo.text+' · Vorrat '+sh.boost,bo.price,false,tryBuy('boost',bo.price,false)));
        const dg=section('Designs','Neue Akzentfarbe fürs Spiel');
        for(const d of DESIGNS.filter(d=>d.price)){const owned=sh.own.includes(d.id),o=make('span','gm-orb');o.style.setProperty('--c',d.color);dg.append(shopTile(o,d.name,'Design',d.price,owned,tryBuy(d.id,d.price,owned)))}
        const mg=section('Medaillen','Glänzen im Hauptmenü');
        for(const m of MEDALS){const owned=sh.own.includes(m.id);mg.append(shopTile(medal(m.id),m.name,'Medaille',m.price,owned,tryBuy(m.id,m.price,owned)))}
        const cg=section('Sammelobjekte','Für deine Vitrine');
        for(const [ic,name,price] of COLLECT[kind]){const id='c-'+name,owned=sh.own.includes(id);cg.append(shopTile(make('span','gm-emoji',ic),name,'Sammelobjekt',price,owned,tryBuy(id,price,owned)))}
      }
      if(shopTab==='vitrine'){
        const own=shop().own,g=make('div','gm-grid vitrine');
        const items=[...MEDALS.map(m=>[medal(m.id),m.name,own.includes(m.id)]),...COLLECT[kind].map(([ic,name])=>[make('span','gm-emoji',ic),name,own.includes('c-'+name)])];
        body.append(make('p','gm-note',items.filter(x=>x[2]).length+' von '+items.length+' gesammelt'));
        for(const [v,name,has] of items){const t=shopTile(v,has?name:'???',has?'In deiner Sammlung':'Noch nicht gekauft',null,false,()=>{if(!has){shopTab='shop';showMenu('shop')}});t.classList.toggle('missing',!has);g.append(t)}
        body.append(g);
      }
    }
    panel.scrollTop=0;
  }

  function tone(hz, seconds=.12) {
    if (!sound || !audio || opts().sfx===false) return;
    const oscillator = audio.createOscillator(), gain = audio.createGain();
    oscillator.frequency.value = hz;
    gain.gain.value = .085;
    gain.gain.exponentialRampToValueAtTime(.0001,audio.currentTime+seconds);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start();
    oscillator.stop(audio.currentTime+seconds);
  }
  el('sound-game').onclick = () => {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    audio ||= new Audio();
    audio.resume();
    sound = !sound;
    try{localStorage.setItem('sp-game-sound',sound?'1':'0')}catch{}
    applyAudio();
    el('sound-game').textContent = sound?'Ton an':'Ton aus';
    tone(620);
  };

  function paint() {
    game.draw(ctx,run,width,height);
    if(motor && sound && mode==='active' && kind==='drive'){
      motor.osc.frequency.setTargetAtTime(38+run.speed*1.35,audio.currentTime,.045);
      motor.gain.gain.setTargetAtTime(.019+run.speed*.00014,audio.currentTime,.05);
    }
    const stats = game.stats(run);
    if (el('game-stats').textContent!==stats) el('game-stats').textContent=stats;
  }
  function resize() {
    if (mode==='closed') return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(2,window.devicePixelRatio || 1,1800/Math.max(width,height));
    if(canvas.width!==Math.round(width*scale))canvas.width=Math.round(width*scale);
    if(canvas.height!==Math.round(height*scale))canvas.height=Math.round(height*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    cancelInput();
    paint();
  }
  function cancelInput() {
    pointer = null;
    if (run) game.input(run,'cancel',0,0,width,height);
  }
  function panel(state,caption,title,text,button,action) {
    mode = state;
    if(motor)motor.gain.gain.setTargetAtTime(0,audio.currentTime,.025);
    el('game-menu').hidden=true;
    document.querySelector('#arena .game-bar').hidden=false;
    el('leave-game').textContent='☰ Menü';
    el('leave-game').hidden=false;
    el('game-menu-btn').hidden=['pick','map','album'].includes(state);
    el('versus').hidden=state!=='pick';
    el('memory-field').hidden=true;
    el('mahjong-tools').hidden=true;
    el('memory-prize').hidden=true;
    el('memory-album').hidden=state!=='album';
    el('open-album').hidden=kind!=='memory'||state!=='pick';
    el('world-map').hidden=!game.chapters||state!=='pick';
    el('world-list').hidden=state!=='map';
    el('game-info').hidden=state==='map'||state==='album';
    el('game-stats').hidden=true;
    sheet.dataset.state=state;
    el('pause-game').hidden=true;
    cancelAnimationFrame(frame);
    cancelInput();
    sheet.hidden = false;
    el('pause-game').disabled = true;
    el('game-kicker').textContent = caption;
    el('game-title').textContent = title;
    el('game-info').textContent = text;
    el('game-go').textContent = button;
    el('game-go').disabled = false;
    trigger = action;
    el('game-again').hidden = state==='pick' || state==='lost' || state==='swap' || (duel&&state==='paused');
    el('garage').hidden = state!=='pick'||kind!=='drive';
    picker.hidden = state!=='pick';
    el('game-levels').hidden = state==='pick' || button==='Level wählen';
    el('game-again').textContent=state==='duel'?'Revanche':'Neu starten';
    sheet.scrollTop = 0;
  }
  const completedIn=world=>{
    let n=0;
    while(n<world.count&&record(world.start+n))n++;
    return n;
  };
  function album(world=run.chapter){
    const count=game.unlocked(completedIn(world));
    const total=game.chapters.reduce((sum,w)=>sum+(w.start===0||record(w.start-1)?game.unlocked(completedIn(w)):0),0);
    loadArt(world.atlas);
    panel('album','Sammelalbum · '+total+' / 80',world.name,'','Zurück zur Auswahl',()=>choose(index));
    el('game-again').hidden=el('game-levels').hidden=true;
    const shelf=el('memory-album'),grid=document.createElement('div'),detail=document.createElement('div');
    const nav=document.createElement('div');
    nav.className='album-nav';
    const progress=document.createElement('b');
    progress.textContent=count+' von 16 Bildern';
    for(const dir of [-1,1]){
      const other=game.chapters[world.index+dir],b=document.createElement('button');
      b.textContent=dir<0?'‹':'›';
      b.setAttribute('aria-label',dir<0?'Vorige Welt':'Nächste Welt');
      b.disabled=!other||(other.start>0&&!record(other.start-1));
      b.onclick=()=>album(other);
      nav.append(b);
      if(dir<0)nav.append(progress);
    }
    grid.className='album-grid';
    detail.className='album-detail';
    const show=id=>{
      detail.replaceChildren(game.picture(world,id),game.motifs(world,id));
      [...grid.children].forEach((b,n)=>b.setAttribute('aria-pressed',n===id));
    };
    for(let id=0;id<16;id++){
      const b=document.createElement('button');
      if(id<count){
        b.append(game.picture(world,id));
        b.onclick=()=>show(id);
      }else{
        b.disabled=true;
        b.textContent='Level '+game.rewards[id-8];
      }
      grid.append(b);
    }
    shelf.replaceChildren(nav,detail,grid);
    show(count-1);
  }
  el('open-album').onclick=()=>album();
  function showPrize(){
    if(kind!=='memory'||!prize)return;
    const box=el('memory-prize'),label=document.createElement('strong');
    label.textContent='Neu im Album · '+game.motifs(run.chapter,prize);
    box.replaceChildren(game.picture(run.chapter,prize),label);
    box.hidden=false;
  }
  function chapterMap(){
    const current=index;
    panel('map',kind!=='golf'?game.name+' · '+game.levels.length+' Level':'Lagoon Golf · 112 Bahnen',kind!=='golf'?'Welten':'Kapitel','', 'Zurück zu '+run.chapter.name,()=>choose(current));
    el('game-levels').hidden=el('game-again').hidden=true;
    const list=el('world-list');
    list.replaceChildren();
    for(const world of game.chapters){
      const b=document.createElement('button'), title=document.createElement('b');
      const detail=document.createElement('span'), status=document.createElement('strong');
      let completed=0,stars=0;
      for(let j=world.start;j<world.start+world.count;j++){
        if(record(j)){completed++;stars+=record(j).stars}
      }
      const locked=world.start>0&&!record(world.start-1);
      b.classList.toggle('locked',locked);
      title.textContent=world.name;
      detail.textContent=world.difficulty+' · '+completed+'/'+world.count+(kind!=='golf'?' Level':' Bahnen');
      status.textContent=locked?'🔒 Ansehen':'★ '+stars+'/'+world.count*3;
      b.setAttribute('aria-current',run.chapter===world);
      b.style.setProperty('--image','url("art/'+(world.art||world.name.toLowerCase())+'.jpg")');
      b.style.setProperty('--color',world.accent);
      b.append(title,detail,status);
      b.onclick=()=>choose(locked?world.start:world.start+Math.min(completed,world.count-1));
      list.append(b);
    }
  }
  el('world-map').onclick=()=>showMenu('chapters');
  function choose(i) {
    index = i;
    firstResult=null;
    prize=null;
    newRun();
    el('versus').querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',j===Number(duel)));
    const best = record(i);
    const name = game.levels[i];

    const world=run.chapter;
    if(sound&&opts().music!==false)window.gameMusic?.play(theme());
    const caption=world?world.name+' · '+level(world)+' · '+run.number+' / '+world.count:
      game.name+' · '+(i+1)+' / '+game.levels.length;
    for(const property of ['--surface','--tint'])arena.style.removeProperty(property);
    if(world){
      if(kind==='memory'){
        arena.style.setProperty('--surface',world.base);
        arena.style.setProperty('--tint',world.tint);
        loadArt(world.atlas);
        el('open-album').textContent='Album · '+game.unlocked(completedIn(world))+'/16';
      }
      arena.dataset.world=world.name;
      arena.style.setProperty('--accent',world.accent);
      applyDesign();
      loadArt(world.art||world.name.toLowerCase());
    }else{
      delete arena.dataset.world;
      arena.style.removeProperty('--accent');
    }
    panel('pick',caption,name,
      game.guide(run)+(best?' Bestwert: '+game.format(best.score)+'.':''),
      duel?'Spieler 1 starten':kind==='drive'?'Rennen starten':kind==='memory'?'Aufdecken':kind==='mahjong'?'Spielen':'Abschlag',()=>{applyBoost();start()});
    renderBoost();
    const garage = el('garage');
    garage.replaceChildren();
    if (game.cars) {
      const earned = game.levels.reduce((sum,_,n)=>sum+(record(n)?.stars||0),0);
      game.cars.forEach((car,n)=>{
        const b = document.createElement('button'), label = document.createElement('span');
        b.disabled = earned<car.unlock;
        b.style.setProperty('--paint',car.paint);
        b.textContent = car.name;
        b.setAttribute('aria-pressed',vehicle===n);
        label.textContent = b.disabled ? earned+' / '+car.unlock+' ★' : car.style;
        b.append(label);
        b.onclick = ()=>{
          vehicle = saves.vehicle = n;
          persist();
          choose(index);
        };
        garage.append(b);
      });
    }
    if(i>0&&!record(i-1)){
      const go=el('game-go');
      go.disabled=true;
      go.textContent='🔒 Gesperrt';
      el('game-info').textContent=world&&world.start===i&&i>0
        ?'Diese Welt ist noch gesperrt. Schließe zuerst '+game.chapterOf(i-1).name+' ab. Bei „Ton an“ kannst du die Musik schon anhören.'
        :'Dieses Level ist noch gesperrt. Schaffe zuerst das Level davor.';
    }
    picker.replaceChildren();
    game.levels.forEach((name,n)=>{
      if(world && game.chapterOf(n)!==world)return;
      const b = document.createElement('button'), rating = document.createElement('span');
      b.disabled = n>0 && !record(n-1);
      b.title = name;
      b.setAttribute('aria-label',(n+1-(world?.start||0))+' · '+name+(b.disabled?' · Gesperrt':''));
      b.textContent = String(n+1-(world?.start||0)).padStart(2,'0');
      b.setAttribute('aria-pressed',n===i);
      rating.textContent = b.disabled?(world?'–':'Gesperrt'):stars(record(n)?.stars||0);
      b.append(rating);
      b.onclick = ()=>choose(n);
      picker.append(b);
    });
    resize();
  }
  function newRun() {
    const sameSet=firstResult&&kind==='memory'?run.ids:null;
    run=game.create(index,tone,vehicle,sameSet);
    run.ghost=duel?null:record(index)?.trace;
    el('stage-title').textContent=(duel?'P'+(firstResult?2:1)+' · ':'')+(run.chapter?run.chapter.name+' '+run.number:index+1)+' · '+game.levels[index];
  }
  function finish(result) {
    const best=record(index);
    const success=result.stars>0;
    if(kind==='memory'&&success&&!best&&game.rewards.includes(run.number))prize=game.unlocked(run.number)-1;
    if(success && (!best || result.score<best.score || (result.score===best.score&&!best.trace&&result.trace))){
      saves[kind+index]=result;
      persist();
    }
    const label=result=>result.stars?game.format(result.score):'Nicht geschafft';
    tone(success?880:115,.4);
    if(duel && !firstResult){
      firstResult=result;
      panel('swap','Spieler 1 · '+label(result),'Spieler 2 ist dran',
        kind==='memory'?'Gebt das Gerät weiter. Gleiche Motive, neu gemischt. Weniger Züge gewinnen.':'Gebt das Gerät weiter. Ihr spielt denselben Abschnitt unter gleichen Bedingungen.',
        'Spieler 2 starten',restart);
      return;
    }
    const end=index===game.levels.length-1;
    const cleared=run.chapter && run.number===run.chapter.count;
    const nextWorld=cleared&&!end&&record(index)?game.chapterOf(index+1):null;
    const advance=end||!record(index)?'Level wählen':nextWorld?'Weiter zu '+nextWorld.name:'Weiter zu '+game.levels[index+1];
    const next=()=>choose(end||!record(index)?index:index+1);
    if(duel){
      const a=firstResult.score??Infinity, b=result.score??Infinity;
      const title=a===b?'Unentschieden':a<b?'Spieler 1 gewinnt':'Spieler 2 gewinnt';
      panel('duel',nextWorld?nextWorld.name+' freigeschaltet':'Duell · '+game.levels[index],title,
        'Spieler 1 · '+label(firstResult)+'  /  Spieler 2 · '+label(result),advance,next);
    }else if(success) {
      const title=end?'Serie geschafft!':cleared?run.chapter.name+' geschafft!':kind==='golf'&&result.score===1?'Hole-in-one!':best&&result.score<best.score?'Neuer Rekord!':'Ziel erreicht';
      panel('won',stars(result.stars),title,game.format(result.score)+' · Bestwert '+game.format(record(index).score)+(nextWorld?' · '+nextWorld.name+' freigeschaltet':''),advance,next);
    }else panel('lost',game.name,kind==='memory'&&run.limit?'Keine Züge mehr':'Zeit abgelaufen',result.message,'Erneut versuchen',restart);
    if(success||duel)showPrize();
  }
  function tick(now) {
    if(mode!=='active')return;
    if(kind==='memory'&&!art[run.chapter.atlas]?.complete){
      last=now;frame=requestAnimationFrame(tick);return;
    }
    accumulator+=Math.max(0,Math.min(.12,(now-last)/1000));
    last=now;
    while(accumulator>=1/120){
      const result=game.step(run,1/120);
      accumulator-=1/120;
      if(result){paint();finish(result);return}
    }
    paint();
    frame=requestAnimationFrame(tick);
  }
  const zoomButton=el('mahjong-tools').querySelector('[data-tool=zoom]');
  for(const button of el('mahjong-tools').children)button.onclick=()=>{
    if(mode!=='active'||kind!=='mahjong')return;
    const free=button.dataset.tool==='hint'&&run.freeHints>0&&run.pairs?.length;
    game.action(run,button.dataset.tool);
    if(free){run.cost-=5;run.freeHints--;run.message='Gratis-Tipp · noch '+run.freeHints;run.until=run.elapsed+1.6}
    zoomButton.setAttribute('aria-pressed',run.zoom>1);
    paint();
  };
  function start() {
    el('mahjong-tools').hidden=kind!=='mahjong';
    zoomButton.setAttribute('aria-pressed',run.zoom>1);
    mode = 'active';
    accumulator=0;
    el('memory-field').hidden=kind!=='memory';
    el('game-stats').hidden=false;
    el('pause-game').hidden=false;
    sheet.hidden = true;
    el('pause-game').disabled = false;
    canvas.tabIndex = -1;
    canvas.focus({preventScroll:true});
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function restart() {
    if(mode==='duel'){firstResult=null;prize=null}
    newRun();applyBoost();start();
  }
  function pause() {
    if (mode==='active') panel('paused',game.name,'Pause',game.guide(run),'Weiterspielen',start);
  }
  function close() {
    if (mode==='closed') return;
    cancelAnimationFrame(frame);
    cancelInput();
    if(motor)motor.gain.gain.setTargetAtTime(0,audio.currentTime,.025);
    mode='closed';
    window.gameMusic?.stop();
    arena.hidden = true;
    renderCovers();
    document.body.classList.remove('playing');
    for (const node of document.querySelectorAll('header,nav,#v-games>:not(#arena)')) if(!arena.contains(node)) node.inert=false;
    opener.focus({preventScroll:true});
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.pauseGames = () => {
    if (document.hidden) pause();
    else close();
  };
  const art=window.arcadeArt={};
  function renderCovers() {
    for(const button of document.querySelectorAll('[data-open]')){
      const id=button.dataset.open,g=games[id];
      if(!g){
        button.querySelector('em').textContent='Erneut laden';
        continue;
      }
      g.cover(button.querySelector('canvas').getContext('2d'));
      const score=g.levels.reduce((sum,_,i)=>sum+(saves[id+i]?.stars||0),0);
      button.querySelector('em').textContent='★ '+score+' / '+g.levels.length*3;
    }
  }
  function loadArt(name) {
    if(art[name])return;
    const img=art[name]=new Image();
    img.onload=()=>{
      if(['lagoon','reef'].includes(name))renderCovers();
      if(mode!=='closed'&&mode!=='active')paint();
    };
    img.src='art/'+name+'.jpg';
  }
  function recover(button,openOnSuccess) {
    const id=button.dataset.open;
    if(games[id]||button.disabled)return;
    const script=document.createElement('script');
    button.disabled=true;
    button.querySelector('em').textContent='Lädt …';
    script.src=document.querySelector('script[src^="'+id+'.js"]').src;
    script.onload=script.onerror=()=>{
      button.disabled=false;
      games[id]={mahjong:window.JadeMahjong,memory:window.PicturePairs,golf:window.LagoonGolf}[id];
      renderCovers();
      if(openOnSuccess&&games[id]&&mode==='closed'&&button.offsetWidth)button.click();
    };
    document.head.append(script);
  }
  window.drawGameCovers=()=>{
    if(covers)return;
    covers=true;
    renderCovers();
    loadArt('lagoon');loadArt('reef');
    document.querySelectorAll('[data-open]').forEach(button=>recover(button,false));
  };
  document.querySelectorAll('[data-open]').forEach(button=>{
    button.onclick = () => {
      if(!games[button.dataset.open])return recover(button,true);
      opener = button;
      kind = button.dataset.open;
      arena.dataset.game=kind;
      duel=false;
      game = games[kind];
      arena.hidden = false;
      document.body.classList.add('playing');
      for (const node of document.querySelectorAll('header,nav,#v-games>:not(#arena)')) if(!arena.contains(node)) node.inert=true;
      const next = game.levels.findIndex((_,i)=>!record(i));
      let saved=null;try{saved=localStorage.getItem('sp-game-sound')}catch{}
      if(saved!=='0'&&opts().music!==false)ensureAudio();
      const pool=THEMES[kind]||[];menuSong=pool.length?kind+'-'+pool[Math.floor(Math.random()*pool.length)]:null;
      el('game-menu').hidden=true;
      choose(next<0?game.levels.length-1:next);
      showMenu('home');
    };
  });
  el('versus').querySelectorAll('button').forEach((button,j)=>{
    button.onclick=()=>{duel=!!j;choose(index)};
  });
  el('game-go').onclick = ()=>trigger();
  el('game-again').onclick = restart;
  el('game-levels').onclick = ()=>choose(index);
  el('leave-game').onclick = ()=>mode==='menu'?close():showMenu('home');
  el('game-menu-btn').onclick = ()=>showMenu('home');
  el('pause-game').onclick = pause;
  window.addEventListener('blur',pause);
  window.addEventListener('resize',resize);
  document.addEventListener('keydown',e=>{
    if (mode==='closed') return;
    if (e.key==='Escape') { if (mode==='active') pause(); else if (mode==='menu') close(); else showMenu('home'); return }
    if (mode==='active' && game.key && e.key.startsWith('Arrow')) {
      e.preventDefault();
      game.key(run,e.key,true);
    }
  });
  document.addEventListener('keyup',e=>{if(mode==='active') game.key?.(run,e.key,false)});
  // A held steering finger can be released over a result button after the race ends.
  // Only accept a touch click on a sheet if that gesture also began on the sheet.
  let startedOnTrack=false;
  arena.addEventListener('pointerdown',e=>{startedOnTrack=e.target===canvas},true);
  sheet.addEventListener('click',e=>{
    if(startedOnTrack && e.detail>0){
      e.preventDefault();
      e.stopPropagation();
    }
  },true);
  canvas.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
  for (const event of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture']) {
    canvas.addEventListener(event,e=>{
      if (mode!=='active') return;
      if (event==='pointerdown' && pointer===null) {
        pointer=e.pointerId;
        canvas.setPointerCapture(pointer);
      }
      if (pointer!==e.pointerId) return;
      const rect=canvas.getBoundingClientRect();
      if (event==='pointercancel'||event==='lostpointercapture') return cancelInput();
      game.input(run,event.slice(7),e.clientX-rect.left,e.clientY-rect.top,width,height);
      if (event==='pointerup') pointer=null;
    });
  }
})();

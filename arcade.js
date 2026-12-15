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

  function tone(hz, seconds=.12) {
    if (!sound || !audio) return;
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
    window.gameMusic?.enable(sound,audio);
    if(sound)window.gameMusic?.play(theme());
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
    el('versus').hidden=state!=='pick';
    el('memory-field').hidden=true;
    el('mahjong-tools').hidden=true;
    el('memory-prize').hidden=true;
    el('memory-album').hidden=state!=='album';
    el('open-album').hidden=kind!=='memory'||state!=='pick';
    el('world-map').hidden=!game.chapters||state!=='pick';
    el('world-map').textContent=kind!=='golf'?'Welten':'Alle Kapitel';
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
  el('world-map').onclick=chapterMap;
  function choose(i) {
    index = i;
    firstResult=null;
    prize=null;
    newRun();
    el('versus').querySelectorAll('button').forEach((b,j)=>b.setAttribute('aria-pressed',j===Number(duel)));
    const best = record(i);
    const name = game.levels[i];

    const world=run.chapter;
    if(sound)window.gameMusic?.play(theme());
    const caption=world?world.name+' · '+world.difficulty+' · '+run.number+' / '+world.count:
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
      loadArt(world.art||world.name.toLowerCase());
    }else{
      delete arena.dataset.world;
      arena.style.removeProperty('--accent');
    }
    panel('pick',caption,name,
      game.guide(run)+(best?' Bestwert: '+game.format(best.score)+'.':''),
      duel?'Spieler 1 starten':kind==='drive'?'Rennen starten':kind==='memory'?'Aufdecken':kind==='mahjong'?'Spielen':'Abschlag',start);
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
    game.action(run,button.dataset.tool);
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
    newRun();start();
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
    for (const node of document.querySelectorAll('header,nav,#v-games>:not(#arena)')) node.inert=false;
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
      for (const node of document.querySelectorAll('header,nav,#v-games>:not(#arena)')) node.inert=true;
      const next = game.levels.findIndex((_,i)=>!record(i));
      choose(next<0?game.levels.length-1:next);
      el('game-go').focus({preventScroll:true});
    };
  });
  el('versus').querySelectorAll('button').forEach((button,j)=>{
    button.onclick=()=>{duel=!!j;choose(index)};
  });
  el('game-go').onclick = ()=>trigger();
  el('game-again').onclick = restart;
  el('game-levels').onclick = ()=>choose(index);
  el('leave-game').onclick = close;
  el('pause-game').onclick = pause;
  window.addEventListener('blur',pause);
  window.addEventListener('resize',resize);
  document.addEventListener('keydown',e=>{
    if (mode==='closed') return;
    if (e.key==='Escape') { if (mode==='active') pause(); else close(); return }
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

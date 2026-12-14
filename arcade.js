(() => {
  const el = id => document.getElementById(id);
  const arena = el('arena'), canvas = el('action'), ctx = canvas.getContext('2d');
  const games = {drive:window.SunsetSprint,golf:window.LagoonGolf};
  const sheet = el('game-sheet'), picker = el('stage-picker');
  let kind, game, run, index, mode='closed', width, height, last, frame, pointer;
  let audio, sound=false, trigger, opener, covers=false;
  let vehicle=0, saves = {};
  try { saves = JSON.parse(localStorage.getItem('sp-campaigns-1')) || {} } catch {}
  vehicle = Number.isInteger(saves.vehicle) && games.drive.cars[saves.vehicle] ? saves.vehicle : 0;
  function persist() {
    try { localStorage.setItem('sp-campaigns-1',JSON.stringify(saves)) } catch {}
  }
  const record = i => saves[kind+i];
  const stars = n => '★'.repeat(n)+'☆'.repeat(3-n);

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
    el('sound-game').textContent = sound?'Ton an':'Ton aus';
    tone(620);
  };

  function paint() {
    game.draw(ctx,run,width,height);
    const stats = game.stats(run);
    if (el('game-stats').textContent!==stats) el('game-stats').textContent=stats;
  }
  function resize() {
    if (mode==='closed') return;
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    const scale = Math.min(2,window.devicePixelRatio || 1,1800/Math.max(width,height));
    canvas.width = Math.round(width*scale);
    canvas.height = Math.round(height*scale);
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
    cancelAnimationFrame(frame);
    cancelInput();
    sheet.hidden = false;
    el('pause-game').disabled = true;
    el('game-kicker').textContent = caption;
    el('game-title').textContent = title;
    el('game-info').textContent = text;
    el('game-go').textContent = button;
    trigger = action;
    el('game-again').hidden = state==='pick' || state==='lost';
    el('garage').hidden = state!=='pick'||kind!=='drive';
    picker.hidden = state!=='pick';
    el('game-levels').hidden = state==='pick' || button==='Level wählen';
    sheet.scrollTop = 0;
  }
  function choose(i) {
    index = i;
    run = game.create(i,tone,vehicle);
    const best = record(i);
    const name = game.levels[i];
    el('stage-title').textContent = (i+1)+' · '+name;
    panel('pick',game.name+' · '+(i+1)+' / '+game.levels.length,name,
      game.guide(run)+(best?' Bestwert: '+game.format(best.score)+'.':''),
      kind==='drive'?'Rennen starten':'Abschlag',start);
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
    picker.replaceChildren();
    game.levels.forEach((name,n)=>{
      const b = document.createElement('button'), rating = document.createElement('span');
      b.disabled = n>0 && !record(n-1);
      b.title = name;
      b.textContent = String(n+1).padStart(2,'0');
      b.setAttribute('aria-pressed',n===i);
      rating.textContent = b.disabled?'Gesperrt':stars(record(n)?.stars||0);
      b.append(rating);
      b.onclick = ()=>choose(n);
      picker.append(b);
    });
    resize();
  }
  function finish(result) {
    if (result.stars) {
      const best = record(index);
      if (!best || result.score<best.score) {
        saves[kind+index] = result;
        persist();
      }
      tone(880,.45);
      const end = index===game.levels.length-1;
      panel('won',stars(result.stars),end?'Serie geschafft!':'Ziel erreicht',
        game.format(result.score)+' · Bestwert '+game.format(record(index).score),
        end?'Level wählen':'Weiter zu '+game.levels[index+1],()=>choose(end?index:index+1));
    } else {
      tone(115,.4);
      panel('lost',game.name,'Zeit abgelaufen',result.message,'Erneut versuchen',restart);
    }
  }
  function tick(now) {
    if (mode!=='active') return;
    let elapsed = Math.min(.09,(now-last)/1000);
    last = now;
    while (elapsed>0) {
      const dt = Math.min(1/120,elapsed);
      const result = game.step(run,dt);
      if (result) { paint(); finish(result); return }
      elapsed -= dt;
    }
    paint();
    frame = requestAnimationFrame(tick);
  }
  function start() {
    mode = 'active';
    sheet.hidden = true;
    el('pause-game').disabled = false;
    canvas.tabIndex = -1;
    canvas.focus({preventScroll:true});
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function restart() { run = game.create(index,tone,vehicle); start() }
  function pause() {
    if (mode==='active') panel('paused',game.name,'Pause',game.guide(run),'Weiterspielen',start);
  }
  function close() {
    if (mode==='closed') return;
    cancelAnimationFrame(frame);
    cancelInput();
    mode='closed';
    arena.hidden = true;
    document.body.classList.remove('playing');
    for (const node of document.querySelectorAll('header,nav,#v-games>:not(#arena)')) node.inert=false;
    opener.focus({preventScroll:true});
  }
  const shortPause = window.pauseGames;
  window.pauseGames = () => {
    shortPause();
    if (document.hidden) pause();
    else close();
  };
  window.drawGameCovers = () => {
    if (covers) return;
    covers = true;
    document.querySelectorAll('[data-open]').forEach(button=>{
      const g = games[button.dataset.open];
      g.cover(button.querySelector('canvas').getContext('2d'));
    });
  };
  document.querySelectorAll('[data-open]').forEach(button=>{
    button.onclick = () => {
      shortPause();
      opener = button;
      kind = button.dataset.open;
      game = games[kind];
      arena.hidden = false;
      document.body.classList.add('playing');
      for (const node of document.querySelectorAll('header,nav,#v-games>:not(#arena)')) node.inert=true;
      const next = game.levels.findIndex((_,i)=>!record(i));
      choose(next<0?game.levels.length-1:next);
      el('game-go').focus({preventScroll:true});
    };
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

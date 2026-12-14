(() => {
  const board = document.querySelector('#board'), score = document.querySelector('#score');
  const restart = document.querySelector('#restart');
  const symbols = ['☀','◆','★','♥','☂','♫','✿','☾'];
  let game, state, timer;
  const tiles = () => [...board.children];

  function record(value) {
    const key = 'sp-best-'+game, pairs = game==='pairs';
    let best = 0;
    try {
      best = Number(localStorage.getItem(key));
      if (value && (!best || (pairs ? value < best : value > best))) {
        best = value;
        localStorage.setItem(key,best);
      }
    } catch {}
    document.querySelector('#record').textContent = 'Rekord · '+(best ? best+(pairs?' Züge':' Punkte') : '–');
  }

  function flip(i) {
    if (state.busy || state.first===i || state.found.has(i)) return;
    const card = tiles()[i];
    card.textContent = state.deck[i];
    card.className = 'revealed';
    card.removeAttribute('aria-label');
    if (state.first===null) {state.first=i; return}
    const other = tiles()[state.first];
    state.moves++;
    if (state.deck[i]===state.deck[state.first]) {
      state.found.add(i).add(state.first);
      other.className = card.className = 'matched';
      state.first = null;
    } else {
      state.busy = true;
      timer = setTimeout(hidePair,850);
    }
    const won = state.found.size===16;
    score.textContent = (won?'Geschafft!':state.found.size/2+' von 8 Paaren')+' · '+state.moves+' Züge';
    if (won) record(state.moves);
  }

  function hidePair() {
    tiles().forEach((tile,i)=>{
      if (!state.found.has(i)) {
        tile.textContent = '?';
        tile.className = '';
        tile.setAttribute('aria-label','Karte '+(i+1));
      }
    });
    state.first = null;
    state.busy = false;
  }

  function showSequence(index=0) {
    state.busy = true;
    score.textContent = 'Merken · Runde '+state.sequence.length;
    const tile = tiles()[state.sequence[index]];
    tile.classList.add('flash');
    timer = setTimeout(()=>{
      tile.classList.remove('flash');
      if (index+1 < state.sequence.length) timer = setTimeout(()=>showSequence(index+1),230);
      else {
        score.textContent = 'Nachspielen · 0 / '+state.sequence.length;
        state.busy = false;
      }
    },550);
  }

  function echo(i) {
    if (state.busy) return;
    if (state.sequence[state.index]!==i) {
      state.busy = true;
      score.textContent = 'Runde vorbei · '+(state.sequence.length-1)+' Punkte';
      tiles()[i].classList.add('miss');
      return;
    }
    state.index++;
    score.textContent = 'Nachspielen · '+state.index+' / '+state.sequence.length;
    if (state.index===state.sequence.length) {
      record(state.index);
      state.busy = true;
      score.textContent = 'Richtig! · '+state.index+' Punkte';
      state.sequence.push(Math.floor(Math.random()*4));
      state.index = 0;
      timer = setTimeout(()=>showSequence(),850);
    }
  }

  function start(mode) {
    clearTimeout(timer);
    game = mode;
    const pairs = mode==='pairs';
    document.querySelectorAll('[data-game]').forEach(b=>b.setAttribute('aria-pressed', b.dataset.game===mode));
    board.className = game;
    board.replaceChildren();
    record();
    const deck = [...symbols,...symbols];
    for (let i=deck.length-1;i>0;i--) {
      const j = Math.floor(Math.random()*(i+1));
      [deck[i],deck[j]] = [deck[j],deck[i]];
    }
    state = {deck, first:null, found:new Set(), moves:0, busy:!pairs, sequence:[Math.floor(Math.random()*4)], index:0};
    for (let i=0;i<(pairs?16:4);i++) {
      const tile = document.createElement('button');
      tile.textContent = pairs ? '?' : i+1;
      if (pairs) tile.setAttribute('aria-label','Karte '+(i+1));
      tile.onclick = () => pairs ? flip(i) : echo(i);
      board.append(tile);
    }
    score.textContent = pairs ? 'Finde die acht Paare' : 'Merke dir die Reihenfolge';
    restart.textContent = 'Neu starten';
    if (!pairs) timer = setTimeout(()=>showSequence(),1100);
  }

  window.pauseGames = () => {
    clearTimeout(timer);
    if (game==='pairs') hidePair();
    else {
      state.busy = true;
      tiles().forEach(tile=>tile.classList.remove('flash'));
      score.textContent = 'Lichtfolge · Bereit?';
      restart.textContent = 'Starten';
    }
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden) window.pauseGames()});
  restart.onclick = () => start(game);
  document.querySelectorAll('[data-game]').forEach(b=>b.onclick=()=>{
    if (game!==b.dataset.game) start(b.dataset.game);
    document.querySelector('.arcade').scrollIntoView({block:'center'});
  });
  start('pairs');
})();

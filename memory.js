window.PicturePairs = (() => {
  const chapters = [
    ['Korallenriff','Easy','reef','lagoon','#88f7ec','#0d3d53','#0f8192','✦'],
    ['Dünenreich','Medium-Easy','dune','desert','#ffdc91','#552138','#ab4938','☀'],
    ['Frostwald','Medium','snow','winter','#c8f5ff','#213667','#367db5','❄'],
    ['Blätterdach','Medium-Hard','canopy','jungle','#c6ff8c','#0a3835','#268362','❧'],
    ['Sternenmeer','Hard','orbit','space','#ecc3ff','#291759','#7544b2','✧']
  ].map(([name,difficulty,atlas,art,accent,base,tint,sign],i)=>({
    name,difficulty,atlas,art,accent,base,tint,sign,index:i,start:i*20,count:20
  }));
  const chapterOf=i=>chapters[Math.floor(i/20)];
  const names=[
    'Clownfisch|Oktopus|Schildkröte|Seepferdchen|Seestern|Krabbe|Perle|Delfin|Kugelfisch|Qualle|Wal|Möwe|U-Boot|Schatztruhe|Rochen|Leuchtturm',
    'Kamel|Fennek|Kaktus|Skorpion|Pyramide|Skarabäus|Wunderlampe|Palme|Felsbogen|Vase|Kobra|Sonne|Teppich|Falke|Krone|Amethyst',
    'Pinguin|Eisbär|Schneemann|Schneeflocke|Rentier|Iglu|Schneeeule|Mütze|Schlitten|Handschuhe|Polarfuchs|Tanne|Eiskristall|Kakao|Gipfel|Schlittschuh',
    'Frosch|Tukan|Tiger|Schmetterling|Affe|Orchidee|Papagei|Jaguar|Ananas|Bananen|Chamäleon|Elefant|Hibiskus|Marienkäfer|Faultier|Krokodil',
    'Rakete|Helm|Ringplanet|Alien|Sternschnuppe|Erde|Satellit|UFO|Mars|Roboter|Komet|Mond|Galaxie|Rover|Meteor|Teleskop'
  ].map(row=>row.split('|'));
  const motifs=(world,id)=>names[world.index][id];
  const rewards=[1,3,5,7,9,12,15,18];
  const unlocked=count=>8+rewards.filter(n=>n<=count).length;
  const challenges=[
    ['Erste Spur','classic',4],['Doppelblick','classic',5],['Punktlandung','limit',5],
    ['Blitzrunde','clock',5],['Drei auf einen Streich','trio',4],
    ['Platzwechsel','swap',5],['Auf Spurensuche','target',6],
    ['Schnelle Hände','clock',6],['Auf den Punkt','limit',6],['Dreiklang','trio',5],
    ['Wanderkarten','swap',6],['Suchauftrag','target',7],['Im Takt','clock',7],
    ['Dreifachtreffer','trio',6],['Wenig Spielraum','limit',7],['Kreuz und quer','swap',7],
    ['Endspurt','clock',8],['Dreierfinale','trio',6],['Meisterzug','limit',8],['Finale','final',8]
  ];
  const levels=Array.from({length:100},(_,i)=>challenges[i%20][0]);
  function shuffled(items){
    for(let i=items.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [items[i],items[j]]=[items[j],items[i]];
    }
    return items;
  }
  function create(i,tone,vehicle,duelIds){
    const chapter=chapterOf(i),number=i%20+1,rank=chapter.index;
    const [,mode,base]=challenges[number-1];
    const copies=mode==='trio'?3:2;
    const available=unlocked(number-1);
    const groups=Math.min(available,base+rank+(copies===2?Math.floor(rank*(number-1)/18):0),copies===3?10:16);
    const ids=duelIds||shuffled(Array.from({length:available-1},(_,n)=>n)).slice(0,groups-1);
    // Always include the most recent discovery, even in a small round.
    if(!duelIds)ids.push(available-1);
    const deck=shuffled(ids.flatMap(n=>Array(copies).fill(n)));
    const timed=mode==='clock'||mode==='final';
    const seconds=timed?Math.ceil(groups*(8-rank*.72)+(mode==='final'?10:0)):0;
    const limit=mode==='limit'?Math.ceil(groups*(2.5-rank*.13)):0;
    const swap=mode==='swap'||mode==='final';
    const preview=Math.max(1,2.8-rank*.36-(number>10 ? .45 : 0));
    return {i,tone,chapter,number,mode,ids,deck,groups,copies,seconds,limit,swap,
      phase:'preview',wait:preview,elapsed:0,moves:0,misses:0,open:[],found:new Set(),
      streak:0,swaps:[],version:0};
  }
  function select(s,index){
    if(s.phase!=='play'||!Number.isInteger(index)||index<0||index>=s.deck.length||
       s.found.has(index)||s.open.includes(index))return;
    s.open.push(index);
    s.version++;
    const match=s.open.every(n=>s.deck[n]===s.deck[index]) &&
      (s.mode!=='target'||s.open.length===1||s.deck[index]===s.ids[s.found.size/2]);
    if(match&&s.open.length<s.copies){s.tone(345+s.open.length*95,.09);return}
    s.moves++;
    if(match){
      s.open.forEach(n=>s.found.add(n));
      s.open=[];
      s.streak++;
      s.tone(620+Math.min(s.streak,6)*70,.26);
      if(s.found.size===s.deck.length){s.phase='won';s.wait=.68}
      else if(s.limit&&s.moves>=s.limit){s.phase='exhausted';s.wait=.5}
    }else{
      s.misses++;s.streak=0;
      s.phase='miss';s.wait=.83-s.chapter.index*.055;
      s.tone(175,.15);
    }
  }
  function step(s,dt){
    if(s.phase==='play'||s.phase==='miss'){
      s.elapsed+=dt;
      if(s.seconds&&s.elapsed>=s.seconds)return {stars:0,message:'Die Zeit ist um. Präge dir beim Start die Positionen ein.'};
    }
    if(s.phase==='play')return;
    s.wait-=dt;
    if(s.wait>0)return;
    s.version++;
    if(s.phase==='won'){
      const perfect=s.moves<=Math.ceil(s.groups*(s.copies===3?1.8:1.35));
      return {stars:perfect?3:s.moves<=s.groups*(s.copies===3?2.7:1.9)?2:1,score:s.moves};
    }
    if(s.limit&&s.moves>=s.limit)return {stars:0,message:'Alle Züge verbraucht. Merke dir die Karten, die schon offen waren.'};
    if(s.phase==='miss'){
      if(s.swap&&s.misses%2===0){
        s.swaps=[s.open[0],s.open.at(-1)];
        s.phase='swap';s.wait=.65;s.open=[];
        return;
      }
    }
    if(s.phase==='swap'){
      const [a,b]=s.swaps;
      [s.deck[a],s.deck[b]]=[s.deck[b],s.deck[a]];
      s.swaps=[];
    }
    s.open=[];s.phase='play';
  }
  function guide(s){
    const bits=[s.copies===3?'Finde '+s.groups+' Dreiergruppen.':'Finde '+s.groups+' Paare.'];
    if(s.mode==='target')bits.push('Finde jeweils das unten angezeigte Bildpaar.');
    if(s.limit)bits.push('Du hast '+s.limit+' Züge.');
    if(s.seconds)bits.push('Du hast '+s.seconds+' Sekunden.');
    if(s.swap)bits.push('Bei jedem zweiten Fehler tauschen die beiden Karten ihre Plätze.');
    if(s.mode==='classic')bits.push('Merke dir die Bilder, bevor sie sich umdrehen.');
    return bits.join(' ');
  }
  function stats(s){
    if(s.phase==='preview')return 'Einprägen · '+Math.ceil(s.wait);
    const progress=s.found.size/s.copies+' / '+s.groups+(s.copies===3?' Trios':' Paare');
    const moves=s.moves+(s.limit?' / '+s.limit:'')+(s.moves===1&&!s.limit?' Zug':' Züge');
    return progress+'   ·   '+moves+(s.seconds?'   ·   '+Math.ceil(s.seconds-s.elapsed)+' s':'');
  }
  const images=()=>window.arcadeArt;
  function picture(chapter,id){
    const face=document.createElement('span');
    face.className='motif';
    face.style.backgroundImage='url("art/'+chapter.atlas+'.jpg")';
    face.style.backgroundPosition=(id%4*100/3)+'% '+(Math.floor(id/4)*100/3)+'%';
    face.setAttribute('role','img');
    face.setAttribute('aria-label',motifs(chapter,id));
    if(images()[chapter.atlas]?.complete&&!images()[chapter.atlas]?.naturalWidth)face.textContent=id+1;
    return face;
  }
  function background(c,world,w,h){
    const scene=images()[world.art];
    c.fillStyle=world.base;
    c.fillRect(0,0,w,h);
    if(scene?.naturalWidth){
      c.save();
      if(w>h)c.drawImage(scene,0,0,w,h);
      else {c.translate(w,0);c.rotate(Math.PI/2);c.drawImage(scene,0,0,h,w)}
      c.restore();
    }
    const shade=c.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.hypot(w,h)*.54);
    shade.addColorStop(0,world.base+'ec');
    shade.addColorStop(1,world.base+'42');
    c.fillStyle=shade;c.fillRect(0,0,w,h);
  }
  function cover(c){
    const chapter=chapters[0],atlas=images().reef;
    background(c,chapter,840,460);
    for(const [x,y,a,id] of [[200,251,-.28,1],[640,251,.28,2],[420,208,0,0]]){
      c.save();c.translate(x,y);c.rotate(a);
      function plate(size,color){
        c.fillStyle=color;c.beginPath();c.roundRect(-size,-size,size*2,size*2,32);c.fill();
      }
      c.shadowColor='#00253ebf';c.shadowBlur=33;c.shadowOffsetY=18;
      plate(147,'#df9934');c.shadowColor='transparent';
      plate(143,'#ffe7a4');plate(136,'#fff7e7');
      if(atlas?.naturalWidth){
        const d=atlas.naturalWidth/4;
        c.drawImage(atlas,d*id,0,d,d,-119,-119,238,238);
      }else{
        c.fillStyle=chapter.tint;c.textAlign='center';c.font='130px system-ui';c.fillText(chapter.sign,0,45);
      }
      c.restore();
    }
  }

  // Fit the deck to the available space while keeping the cards square.
  function grid(n,w,h){
    const gap=Math.min(w,h)<460?7:11;
    let best={quality:0};
    for(let cols=2;cols<=Math.min(n,10);cols++){
      const rows=Math.ceil(n/cols);
      const size=Math.floor(Math.min((w-18-(cols-1)*gap)/cols,(h-18-(rows-1)*gap)/rows,174));
      const quality=size*(n/(cols*rows))**1.45;
      if(quality>best.quality)best={cols,size,gap,quality};
    }
    return best;
  }
  let drawn=null,version=-1,lastWidth=0,lastHeight=0,lastArt;
  function draw(c,s,w,h){
    const box=document.getElementById('memory-field'),board=document.getElementById('memory-board');
    const scene=images()[s.chapter.art];
    const artKey=scene?.naturalWidth+'-'+images()[s.chapter.atlas]?.complete;
    const change=drawn!==s||w!==lastWidth||h!==lastHeight||lastArt!==artKey;
    if(change){
      background(c,s.chapter,w,h);
      const {cols,gap,size}=grid(s.deck.length,w,h-105);
      board.style.setProperty('--cols',cols);
      board.style.setProperty('--size',size+'px');
      board.style.setProperty('--gap',gap+'px');
      if(drawn!==s||lastArt!==artKey){
        board.replaceChildren();
        s.deck.forEach((id,n)=>{
          const card=document.createElement('button'),back=document.createElement('span'),front=document.createElement('span');
          card.type='button';
          back.className='card-back';
          back.textContent=s.chapter.sign;
          front.className='card-face';
          front.append(picture(s.chapter,id));
          card.dataset.id=id;
          card.append(back,front);
          card.onclick=()=>select(s,n);
          board.append(card);
        });
      }
      const remainder=s.deck.length%cols;
      [...board.children].forEach((card,n)=>{
        card.style.left=n>=s.deck.length-remainder?(cols-remainder)*(size+gap)/2+'px':'0';
      });
      drawn=s;lastWidth=w;lastHeight=h;lastArt=artKey;
    }
    if(!change&&version===s.version)return;
    version=s.version;
    box.dataset.phase=s.phase;
    const buttons=[...board.children];
    buttons.forEach((button,n)=>{
      const found=s.found.has(n),opened=s.open.includes(n);
      const visible=s.phase==='preview'||opened||found;
      const title=visible?motifs(s.chapter,s.deck[n]):'Verdeckt';
      button.setAttribute('aria-label','Karte '+(n+1)+' · '+title+(found?' · Gefunden':''));
      button.setAttribute('aria-disabled',s.phase!=='play'||found||opened);
      button.tabIndex=found?-1:0;
      button.classList.toggle('face-up',visible);
      button.classList.toggle('paired',found);
      button.classList.toggle('wrong',opened&&s.phase==='miss');
      if(s.swaps.includes(n)&&!change){
        const other=buttons[s.swaps.find(id=>id!==n)];
        const dx=other.offsetLeft-button.offsetLeft,dy=other.offsetTop-button.offsetTop;
        if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
          button.animate([{transform:'translate(0,0)'},{transform:'translate('+dx/2+'px,'+(dy/2-12)+'px) scale(1.05)'},{transform:'translate('+dx+'px,'+dy+'px)'}],
            {duration:420,delay:170,easing:'ease-in-out'});
        }
      }
      // The graphics must follow the logical card when a swap is complete.
      if(button.dataset.id!==String(s.deck[n])){
        button.lastChild.replaceChildren(picture(s.chapter,s.deck[n]));
        button.dataset.id=s.deck[n];
      }
    });
    const text=s.phase==='preview'?'Merke dir die Motive':s.phase==='swap'?'Die Karten wechseln die Plätze':
      s.phase==='won'?'Alle gefunden!':s.streak>1?s.streak+' Treffer in Folge':
      s.copies===3?'Finde drei gleiche Bilder':s.swap?'Jeder zweite Fehler tauscht Karten':'Finde zwei gleiche Bilder';
    const footer=document.getElementById('memory-footer');
    if(s.mode==='target'&&s.phase!=='won'){
      const id=s.ids[s.found.size/2];
      footer.replaceChildren(picture(s.chapter,id),'Gesucht · '+motifs(s.chapter,id));
    }else footer.textContent=text;
  }
  return {name:'Memory',levels,chapters,chapterOf,create,step,select,grid,stats,draw,guide,cover,
    input(){},motifs,picture,rewards,unlocked,format:score=>score+(score===1?' Zug':' Züge')};
})();

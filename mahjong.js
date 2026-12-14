// Mahjong Solitaire. Each digit gives the stack height on the left half.
(()=>{
  const patterns=[
    '11 11 11','01 12 12 01','11 02 12 11','011 112 011',
    '101 111 021 111','012 121 121 012','110 022 111 022 110',
    '011 121 012 121 011','102 111 023 111 102',
    '012 120 123 120 012','110 121 032 032 121 110','011 122 223 223 122 011'
  ];
  const names=['Tor','Lotus','Brücke','Fächer','Kranich','Welle','Laternen','Garten','Krone','Pagode','Zwillinge','Palast'];
  const chapters=[
    ['Jadebucht','lagoon','Leicht','#94ffd5','#08564d'],
    ['Goldtal','desert','Normal','#ffda86','#824221'],
    ['Eissee','winter','Mittel','#9eeaff','#195981'],
    ['Bambushain','jungle','Schwer','#c2f68b','#28592d'],
    ['Mondtempel','space','Experte','#dbb5ff','#463571']
  ].map(([name,art,difficulty,accent,felt],i)=>({name,art,difficulty,accent,felt,start:i*12,count:12}));
  const levels=chapters.flatMap(()=>names);
  const chapterOf=i=>chapters[Math.floor(i/12)];
  function layout(i){
    const world=Math.floor(i/12);
    let rows=patterns[i%12].split(' ');
    if(world>=1)rows=rows.map((r,y)=>(y%2?'1':'0')+r);
    if(world>=2)rows=[rows.at(-1),...rows,rows[0]];
    const tiles=[];
    rows.forEach((row,y)=>{
      [...row].forEach((n,x)=>{
        const h=Number(n)+(Number(n)&&world>=3?1:0)+(Number(n)&&world===4&&(x+y)%2?1:0);
        for(let z=0;z<h;z++)for(const col of [x,row.length*2-1-x])tiles.push({x:col,y,z});
      });
    });
    return tiles.sort((a,b)=>a.z-b.z||a.y-b.y||a.x-b.x);
  }
  function free(tiles){
    const key=t=>t.z*100+t.y*10+t.x;
    const occupied=new Set(tiles.map(key));
    return tiles.filter(t=>{
      const k=key(t);
      return !occupied.has(k+100)&&(!occupied.has(k-1)||!occupied.has(k+1));
    });
  }
  function random(s){
    s.seed=(Math.imul(1664525,s.seed)+1013904223)>>>0;
    return s.seed/4294967296;
  }
  function pick(s,a){return a.splice(Math.floor(random(s)*a.length),1)[0]}
  // Peel legal pairs before placing artwork. A late move can leave a
  // single tower, so a reshuffle may need to spread the remaining tiles.
  function plan(s){
    for(let attempt=0;attempt<12;attempt++){
      let left=s.tiles.slice();
      const path=[];
      while(left.length){
        const open=free(left);
        if(open.length<2)break;
        const a=pick(s,open);
        const b=attempt===11?open.find(t=>t.y===a.y&&t.z===a.z&&t.x===s.cols-1-a.x):pick(s,open);
        if(!b)break;
        path.push([a,b]);
        left=left.filter(t=>t!==a&&t!==b);
      }
      if(!left.length)return path;
    }
  }
  function deal(s,faces){
    const path=plan(s);
    if(!path){
      s.tiles.forEach((t,i)=>Object.assign(t,{x:i%s.cols,y:Math.floor(i/s.cols),z:0}));
      s.rows=Math.ceil(s.tiles.length/s.cols);
      s.path=plan(s);
    }else s.path=path;
    s.path.forEach(([a,b])=>{a.face=b.face=pick(s,faces)});
    refresh(s);
  }
  function refresh(s){
    s.selected=null;s.hint=[];s.flash=null;s.dirty=true;
    s.open=free(s.tiles);
    s.pairs=[];
    s.open.forEach((a,i)=>{
      for(const b of s.open.slice(i+1))if(a.face===b.face)s.pairs.push([a,b]);
    });
  }
  function create(i,tone){
    const tiles=layout(i),chapter=chapterOf(i);
    const s={tiles,chapter,number:i%12+1,tone,seed:12345+i*7919,elapsed:0,cost:0,history:[],
      cols:1+Math.max(...tiles.map(t=>t.x)),rows:1+Math.max(...tiles.map(t=>t.y)),
      target:Math.ceil(tiles.length*(1.9+i/75)),zoom:1,dx:0,dy:0};
    const faces=[];
    while(faces.length<tiles.length/2){
      const bag=Array.from({length:30},(_,j)=>j);
      while(bag.length&&faces.length<tiles.length/2)faces.push(pick(s,bag));
    }
    deal(s,faces);
    return s;
  }
  function notice(s,text){s.message=text;s.until=s.elapsed+1.6;s.dirty=true}
  function action(s,id){
    if(!s.tiles.length)return;
    if(id==='zoom'){
      s.zoom=s.zoom===1?1.65:1;s.dx=s.dy=0;
      notice(s,s.zoom===1?'Gesamtansicht':'Zum Verschieben wischen');
      return;
    }
    if(id==='undo'||id==='shuffle')s.animation=0;
    if(id==='undo'){
      if(!s.history.length)return notice(s,'Noch kein Zug');
      Object.assign(s,s.history.pop());
      refresh(s);notice(s,'Zug zurückgenommen');
      return;
    }
    if(id==='hint'){
      if(!s.pairs.length)return notice(s,'Keine Paare · bitte mischen');
      s.zoom=1;s.dx=s.dy=0;
      s.hint=s.path.find(pair=>pair.every(t=>s.open.includes(t)))||s.pairs[0];
      s.selected=null;s.cost+=5;notice(s,'Tipp · +5 s');
      return;
    }
    if(id==='shuffle'){
      const faces=s.tiles.map(t=>t.face).sort((a,b)=>a-b).filter((_,i)=>!(i%2));
      s.history.push({tiles:s.tiles,path:s.path,rows:s.rows});
      s.tiles=s.tiles.map(t=>({...t}));
      deal(s,faces);s.zoom=1;s.dx=s.dy=0;
      s.cost+=15;notice(s,'Neu gemischt · +15 s');
    }
  }
  function select(s,t){
    if(!s.open.includes(t)){
      s.flash=t;notice(s,'Oben und an einer Seite frei?');s.tone(155);return;
    }
    const a=s.selected;
    s.flash=null;s.until=0;s.dirty=true;
    if(a&&a!==t&&a.face===t.face){
      s.history.push({tiles:s.tiles,path:s.path,rows:s.rows});
      s.tiles=s.tiles.filter(b=>b!==a&&b!==t);
      s.pop=[a,t];s.animation=.22;
      refresh(s);s.tone(784,.18);s.tone(988,.13);
    }else{
      s.selected=a===t?null:t;s.tone(520,.07);
    }
  }
  function step(s,dt){
    if(s.tiles.length)s.elapsed+=dt;
    if(s.animation>0){s.animation-=dt;s.dirty=true;return}
    if(!s.tiles.length){
      const score=Math.ceil(s.elapsed+s.cost);
      return {score,stars:score<=s.target?3:score<=s.target*1.6?2:1};
    }
    if(s.flash&&s.elapsed>=s.until){s.flash=null;s.dirty=true}
  }
  function input(s,type,x,y,w,h){
    if(type==='cancel'){s.drag=null;s.dirty=true;return}
    if(type==='down'){s.drag={x,y,dx:s.dx,dy:s.dy};return}
    const d=s.drag;
    if(!d)return;
    if(Math.hypot(x-d.x,y-d.y)>10)d.moved=true;
    if(d.moved&&s.zoom>1){s.dx=d.dx+x-d.x;s.dy=d.dy+y-d.y;s.dirty=true}
    if(type!=='up')return;
    s.drag=null;
    if(d.moved||y<52||y>h-60)return;
    const t=s.tiles.slice().reverse().find(t=>x>=t.left&&x<t.left+s.size&&y>=t.top&&y<t.top+s.size*1.22);
    if(t)select(s,t);
  }
  function format(n){return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')+' min'}
  function stats(s){
    if(s.elapsed<s.until)return s.message;
    if(!s.pairs.length&&s.tiles.length)return 'Keine Paare · Mischen oder zurück';
    return s.tiles.length+' Steine  ·  '+s.pairs.length+(s.pairs.length===1?' Paar':' Paare')+'  ·  '+format(Math.floor(s.elapsed+s.cost));
  }
  const red='#bf2436',jade='#00725c',ink='#153760';
  function rect(c,x,y,w,h,r,color){
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  function dot(c,x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
  }
  function motif(c,id){
    const rank=id%9+1,suit=Math.floor(id/9);
    const color=[ink,jade,red][suit]||[red,jade,ink][id-27];
    c.textAlign='center';c.textBaseline='middle';
    if(suit===2){
      c.fillStyle=ink;c.font='bold 54px serif';c.fillText(rank,49,32);
      c.fillStyle=red;c.font='bold 50px serif';c.fillText('萬',49,85);
    }else if(suit===3){
      c.translate(49,56);
      const n=[6,4,10][id-27];
      for(let j=0;j<n;j++){
        c.rotate(Math.PI*2/n);
        c.fillStyle=color;c.beginPath();c.moveTo(0,-39);c.quadraticCurveTo(23,-17,0,-6);c.quadraticCurveTo(-23,-17,0,-39);c.fill();
      }
      dot(c,0,0,11,'#ffcb63');dot(c,0,0,6,red);
    }else{
      const positions=['4','17','048','0268','02468','023568','1235678','01235678','012345678'][rank-1];
      for(const token of positions){
        const p=+token,x=49+(p%3-1)*25,y=56+(Math.floor(p/3)-1)*30;
        const col=p===4?red:suit?jade:Math.floor(p/3)===0?ink:jade;
        if(suit===0){
          const r=rank===1?32:rank===2?14:11;
          dot(c,x,y,r,col);dot(c,x,y,r*.68,'#ffefcc');dot(c,x,y,r*.47,col);dot(c,x,y,r*.18,'#ffde87');
        }else{
          c.save();c.translate(x,y);if(rank===1)c.scale(2.4,2.4);
          rect(c,-6,-12,12,25,5,col);rect(c,-3,-9,3,18,1,'#ffffff8a');
          for(const j of [-10,0,10])rect(c,-9,j-1.6,18,3.2,1,col);
          c.restore();
        }
      }
    }
  }
  function tile(c,t,size,mode,alpha=1){
    c.save();c.globalAlpha=alpha;c.translate(t.left,t.top);c.scale(size/100,size/100);
    const rim={selected:'#ffbd37',hint:'#52ffe2',blocked:'#ff7474'}[mode];
    c.shadowColor=rim||'#001714a6';c.shadowBlur=size*(rim ? .24 : .08);c.shadowOffsetY=size*.06;
    rect(c,0,5,98,118,11,'#00473f');c.shadowColor='transparent';
    rect(c,0,2,98,117,11,'#28af91');rect(c,0,0,98,115,11,'#c9ac79');
    const g=c.createLinearGradient(0,0,80,113);
    g.addColorStop(0,'#fff');g.addColorStop(1,rim||'#f6e5bb');
    rect(c,0,0,98,110,11,g);
    rect(c,5,5,88,100,8,rim||'#fff9e9');
    c.save();motif(c,t.face);c.restore();
    if(mode==='dim')rect(c,0,0,98,111,10,'#09242e55');
    c.restore();
  }
  function backdrop(c,w,h,world){
    c.fillStyle=world.felt;c.fillRect(0,0,w,h);
    const art=window.arcadeArt[world.art];
    if(art?.naturalWidth){
      const k=Math.max(w/art.width,h/art.height);
      c.globalAlpha=.32;c.drawImage(art,(w-art.width*k)/2,(h-art.height*k)/2,art.width*k,art.height*k);c.globalAlpha=1;
    }
    const shade=c.createRadialGradient(w/2,h/2,1,w/2,h/2,Math.hypot(w,h)/2);
    shade.addColorStop(0,'#001c2422');shade.addColorStop(1,'#000e1adb');
    c.fillStyle=shade;c.fillRect(0,0,w,h);
  }
  function draw(c,s,w,h){
    const key=[w,h,c.canvas.width,window.arcadeArt[s.chapter.art]?.naturalWidth].join('/');
    if(!s.dirty&&s.key===key)return;
    s.key=key;s.dirty=false;
    backdrop(c,w,h,s.chapter);
    const depth=Math.max(0,...s.tiles.map(t=>t.z));
    const stride=depth>1?1.32:1.22;
    const area=Math.max(1,h-118);
    const size=s.size=Math.min(105,(w-18)/(s.cols+.05*depth),area/(stride*s.rows+.09*depth))*s.zoom;
    const bw=size*(s.cols+.05*depth),bh=size*(s.rows*stride+.09*depth);
    const clamp=(n,max)=>Math.sign(n)*Math.min(Math.abs(n),Math.max(0,max));
    s.dx=clamp(s.dx,(bw-w)/2+12);s.dy=clamp(s.dy,(bh-area)/2+6);
    c.save();c.beginPath();c.rect(0,52,w,area+8);c.clip();
    for(const t of s.tiles){
      t.left=(w-bw)/2+s.dx+size*(t.x+.05*(depth-t.z));
      t.top=55+(area-bh)/2+s.dy+size*(t.y*stride+.09*(depth-t.z));
      const mode=s.flash===t?'blocked':t===s.selected?'selected':s.hint.includes(t)?'hint':s.open.includes(t)?'free':'dim';
      tile(c,t,size,mode);
    }
    if(s.animation>0)for(const t of s.pop)tile(c,t,size,'selected',s.animation/.22);
    c.restore();
  }
  function cover(c){
    backdrop(c,840,460,chapters[0]);
    for(const [x,y,angle,face] of [[214,257,-.29,4],[630,250,.29,15],[420,207,0,27]]){
      c.save();c.translate(x,y);c.rotate(angle);
      tile(c,{left:-114,top:-135,face},230,'free');c.restore();
    }
  }
  window.JadeMahjong={name:'Mahjong',levels,chapters,chapterOf,create,input,step,stats,format,action,cover,draw,
    guide:s=>'Tippe zwei gleiche, helle Steine an. Oben und links oder rechts muss Platz sein. ★★★ bis '+format(s.target)+'.'};
})();

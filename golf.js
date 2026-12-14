window.LagoonGolf = (() => {
  // Start, cup, par, rails [x,y,width,height,horizontal travel], sand, water, portals.
  const courses=[
    ['Am Steg',[300,698],[300,116],2,[[40,375,150,38],[410,375,150,38]]],
    ['Sandbank',[160,700],[440,128],3,[[40,384,305,36]],[[365,470,180,112]]],
    ['Zickzack',[452,710],[160,116],4,[[260,525,300,35],[40,275,315,35]]],
    ['Inselblick',[136,680],[460,110],3,[],[[48,230,130,126]],[[230,310,315,204]]],
    ['Gezeiten',[300,710],[300,116],3,[[208,403,184,40,148]],[[70,160,110,170],[420,160,110,170]]],
    ['Doppeldeck',[110,705],[490,700],4,[[280,258,40,522]],[],[[50,405,126,150],[426,405,124,150]]],
    ['Abkürzung',[160,685],[436,125],3,[[290,40,30,740]],[],[],[[145,200],[440,620]]],
    ['Schleuse',[480,692],[124,128],4,[[40,350,189,34],[371,350,189,34],[210,550,180,32,140]],[[238,220,124,96]]],
    ['Korallenriff',[300,705],[300,115],4,[[215,436,170,34,136]],[],[[44,224,184,145],[372,224,184,145],[255,540,95,75]]],
    ['Inselsprung',[440,690],[440,130],4,[[40,383,520,42],[240,530,320,34]],[[46,60,130,110]],[],[[120,475],[145,294]]],
    ['Hafenkurve',[125,120],[465,116],5,[[280,40,42,509],[75,612,126,35,32],[385,612,126,35,32]],[[340,288,127,116]],[[44,315,90,146],[478,434,78,100]]],
    ['Finale',[90,712],[478,112],5,[[40,384,520,36],[229,578,138,33,156],[277,188,140,32,115]],[[60,480,124,111]],[[290,255,177,104]],[[475,488],[119,282]]]
  ];
  const chapters=[
    {name:'Lagoon',difficulty:'Easy',start:0,count:12,accent:'#c6fa75',turf:['#55bc58','#62c45e']},
    {name:'Desert',difficulty:'Medium-Easy',start:12,count:25,accent:'#ffcf81',turf:['#c68247','#d08c50']},
    {name:'Winter',difficulty:'Medium',start:37,count:25,accent:'#92eeff',turf:['#6fb4cb','#76bed6']},
    {name:'Jungle',difficulty:'Medium-Hard',start:62,count:25,accent:'#97f29c',turf:['#197554','#207e58']},
    {name:'Space',difficulty:'Hard',start:87,count:25,accent:'#e1b4ff',turf:['#302963','#372e70']}
  ];
  // Hand-set layouts from tee to cup. Digits are lanes 1–5. The three
  // symbols are obstacle bands. Optional trailing digits locate the keys.
  const layouts=[
    [
      'Karawanenweg 15 s2R','Dünenkamm 42 Ls3','Sonnenrad 33 .r.','Schattenpass 51 4sL','Oase 45 a3b',
      'Staubwirbel 13 rs4','Kupfertor 44 2m4','Die Zisterne 31 b3a','Salzstraße 54 LkR','Wanderbrücke 23 .f.',
      'Goldader 41 sFd','Sicheldüne 15 bRr','Fata Morgana 32 apb','Skarabäus 53 h2m','Nomadenpfad 24 4L5',
      'Sanduhr 35 msk','Sonnentempel 21 3f4','Sandsturm 52 r4h','Bernstein 14 kW2','Kamelrücken 43 2d5',
      'Sirokko 11 bmR','Spiegelmeer 34 F3b','Feuerrad 51 dsh','Königsgrab 25 rpL','Tor der Sphinx 42 kfr'
    ],
    [
      'Eisblume 24 i3i','Frostkante 51 4iL','Kufenlauf 32 ir4','Schneewalze 43 2mi','Eisscholle 14 if3',
      'Gletschersee 25 akF','Kristallgrat 31 h5i','Schneepflug 54 mi2','Polarkreis 13 iri','Firnfeld 35 1k4',
      'Kalte Quelle 42 ipc','Schneelabyrinth 51 2R1','Eisbrecher 22 mf4','Schlittschuh 15 idL','Schneekrone 43 W2h',
      'Gipfelkreuz 34 cmR','Eiswind 52 rd3','Nordlicht 21 kfi','Eiszapfen 45 Fh1','Lawinenhang 11 4i4',
      'Stille Nacht 35 hpm','Mondschein 23 rFd','Eismeer 41 2f5','Blizzard 54 mdk','Mitternachtssonne 12 dfr'
    ],
    [
      'Tempelschlüssel 34 3aL 2','Bambus 51 4c1 4','Wasserfall 25 f2b','Lianen 13 dr4 3','Froschteich 42 bFa 1',
      'Farnwald 35 h3c 5','Lichtung 21 LmR 2','Goldfrosch 53 5k1 4','Stromschnelle 44 aFh 3','Schlangenpfad 15 1R4 2',
      'Dschungelrad 32 kdk 4','Seilfähre 41 rfm 2','Flussdelta 24 W3F 3','Steinmaske 51 dpc 2','Panther 13 m2d 4',
      'Baldachin 45 4c2 35','Verwunschene Ruine 31 h5r 42','Orchideental 52 kL3 15','Hängebrücke 22 3fL 24','Tukan 14 amW 31',
      'Blätterdach 55 d2R 43','Mayaquelle 23 hF4 25','Smaragdtür 41 2p5 13','Grüne Hölle 35 mdh 42','Herz des Waldes 12 rfd 24'
    ],
    [
      'Startfenster 13 3gR 2','Mondstaub 42 r4g 4','Pulsar 51 gdm 3','Sternentor 25 2p4 1','Schwerelos 34 Fgk 5',
      'Kometenbahn 15 gmW 31','Rote Sonne 43 hgr 24','Raumstation 21 df3 42','Andromeda 54 c5d 15','Milchstraße 32 mFr 34',
      'Orbitalring 14 kgh 53','Sonnenwind 53 4d1 42','Dunkle Materie 31 gfg 25','Weißer Zwerg 45 rpk 34','Meteorit 22 WmF 13',
      'Hyperraum 51 dpd 24','Sternenstaub 24 mgh 35','Asteroidengürtel 13 kdk 52','Saturnringe 42 hfm 31','Doppelstern 35 dgk 14',
      'Quasar 12 FdF 43','Ereignishorizont 54 gpr 25','Supernova 21 rgr 41','Zeitspalt 43 mfd 52','Letzter Orbit 15 dgd 24'
    ]
  ];
  const lane=n=>100+100*(Number(n)-1);
  function buildCourse(entry,world,n){
    const [,name,ends,bands,keys='']=entry.match(/^(.+) ([1-5]{2}) (.{3})(?: ([1-5]{1,2}))?$/);
    const rails=[],sand=[],water=[],portals=[],rotors=[],bridges=[],ice=[],bumpers=[],wells=[];
    const gems=[...keys].map((digit,i)=>[lane(digit),495-i*170]);
    const speed=.62+world*.24+n*.012;
    const gap=202-world*19-n*1.1;
    const direction=n%2?1:-1;
    const phase=n*1.9;
    for(const [j,token] of [...bands].entries()){
      const y=580-j*170, sign=direction*(j===1?-1:1);
      const rotor=(x,r,spin)=>rotors.push([x,y,r,spin*speed,phase+j]);
      const gate=(x,width)=>{
        const left=x-width/2,right=x+width/2;
        if(left>50)rails.push([40,y-15,left-40,30]);
        if(right<550)rails.push([right,y-15,560-right,30]);
      };
      switch(token){
        case '.':break;
        case 'L':rails.push([40,y-17,326,34]);break;
        case 'R':rails.push([234,y-17,326,34]);break;
        case 's':sand.push([58,y-53,148,106],[394,y-53,148,106]);break;
        case 'i':ice.push([74,y-66,452,132]);break;
        case 'a':water.push([40,y-58,294,116]);break;
        case 'b':water.push([266,y-58,294,116]);break;
        case 'W':water.push([164,y-52,272,104]);break;
        case 'r':rotor(300,106,sign);break;
        case 'd':rotor(177,79,sign);rotor(423,79,-sign);break;
        case 'h':rotor(sign>0?212:388,96,sign*1.18);break;
        case 'm':rails.push([220,y-17,160,34,sign*156,speed]);break;
        case 'k':bumpers.push([165,y,34],[300,y,36],[435,y,34]);break;
        case 'c':bumpers.push([106,y,38],[490,y,38]);rotor(300,90,-sign);break;
        case 'f':case 'F':
          water.push([40,y-40,520,80]);
          bridges.push([y,gap+22,(token==='F'?-1:1)*speed*.72,phase+j]);
          break;
        case 'p':
          rails.push([40,y-14,520,28]);
          portals.push([sign>0?134:466,y+64],[sign>0?466:134,y-64]);
          break;
        case 'g':wells.push([sign>0?224:376,y,154]);break;
        default:gate(lane(token),gap);
      }
    }
    const par=3+Math.floor(world/2)+keys.length+Number(bands.includes('p'));
    return [name,[lane(ends[0]),711],[lane(ends[1]),106],par,rails,sand,water,portals,
      {rotors,bridges,ice,bumpers,wells,gems}];
  }
  layouts.forEach((list,k)=>list.forEach((entry,n)=>courses.push(buildCourse(entry,k+1,n))));
  // Dedicated switchbacks, split fairways and spiral approaches break up the cross-course gates.
  function hairpin(id,start,cup,par,rails,extras={},sand=[],water=[]){
    courses[id]=[courses[id][0],start,cup,par,rails,sand,water,[],extras];
  }
  hairpin(19,[118,700],[478,697],4,[[260,252,80,528]],
    {bumpers:[[300,125,34]]},[[48,388,126,150]],[[430,289,130,208]]);
  hairpin(26,[488,97],[120,98],4,[[269,40,62,534],[40,336,118,35],[427,424,133,35]],
    {rotors:[[300,669,68,.76,1]]},[[372,243,120,87]]);
  hairpin(31,[103,707],[475,376],5,[[216,232,34,548],[250,541,310,32]],
    {rotors:[[365,255,86,-1,0]]},[[116,427,100,166]]);
  hairpin(44,[490,695],[110,698],4,[[270,265,60,515],[221,136,158,24,112,1.34]],
    {ice:[[350,310,210,345],[40,310,210,345]]});
  hairpin(48,[120,691],[298,396],5,[[191,210,35,570],[226,541,334,32],[358,40,30,245]],
    {ice:[[56,196,126,308]],bumpers:[[303,196,28],[470,345,32]]});
  hairpin(55,[132,115],[480,115],5,[[274,40,52,495]],
    {ice:[[80,563,440,182]],rotors:[[161,342,80,1.17,0],[434,428,78,-1.23,1]]});
  hairpin(67,[480,697],[117,665],5,[[275,221,50,559],[370,420,121,28,44,1.7]],
    {gems:[[445,262]],rotors:[[132,350,68,1.53,1]]},[],[[40,498,124,80]]);
  hairpin(71,[100,705],[491,714],6,[[189,40,31,496],[368,298,31,482]],
    {gems:[[292,405]],bumpers:[[478,257,38],[101,353,34]]});
  hairpin(79,[120,696],[452,395],6,[[200,219,34,561],[234,537,326,31]],
    {gems:[[116,322],[458,120]],rotors:[[306,133,72,1.67,0]]},[],[[245,350,146,124]]);
  hairpin(94,[464,700],[107,704],6,[[274,241,52,539]],
    {gems:[[422,260],[142,429]],wells:[[343,131,144]],rotors:[[453,494,74,1.8,2]]});
  hairpin(97,[97,106],[459,127],6,[[270,40,60,470]],
    {gems:[[122,451],[443,421]],wells:[[300,623,160]],rotors:[[164,292,79,1.7,0],[441,280,78,-1.6,1]]});
  hairpin(106,[475,711],[103,692],7,[[181,283,31,497],[375,40,34,494]],
    {gems:[[299,428],[144,182]],wells:[[387,651,147],[229,185,126]],bumpers:[[473,374,27],[116,488,37]]});
  const gliding=new Set([28,34,42,49,56,61,68,76,82,86,89,95,101,107,111]);
  function cupAt(s,t){
    return [300+Math.sin(t*s.cupRate+s.i)*158,106];
  }
  const chapterOf=i=>chapters.find(c=>i>=c.start&&i<c.start+c.count);
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const dist=(s,p)=>Math.hypot(s.x-p[0],s.y-p[1]);
  const moving=s=>!!(s.vx||s.vy);
  function create(i,tone) {
    const [,start,cup,par,rails,sand=[],water=[],portals=[],extras={}]=courses[i];
    const chapter=chapterOf(i);
    const {rotors=[],bridges=[],ice=[],bumpers=[],wells=[],gems=[]}=extras;
    const cupRate=gliding.has(i) ? .47+i*.006:0;
    return {i,cupRate,chapter,number:i-chapter.start+1,rotors,bridges,ice,bumpers,wells,gems,collected:0,tone,start,cup:cupRate?cupAt({cupRate,i},0):cup,par,rails,sand,water,portals,x:start[0],y:start[1],vx:0,vy:0,
      time:0,shots:0,aim:null,warp:0,notice:'',until:0,trail:[],lastBounce:-1,spin:0,sunk:0};
  }
  function transform(w,h) {
    const wide=w>h;
    return {wide,z:Math.min(w/(wide?820:600),(h-50)/(wide?600:820)),cx:w/2,cy:h/2+25};
  }
  const maxSpeed=830;
  const turfDrag=190;
  const shotSpeed=aim=>Math.hypot(aim.dx,aim.dy);
  function input(s,action,x,y,w,h) {
    if(action==='cancel') {s.aim=null;return}
    if(moving(s)||s.sunk) return;
    if(action==='down') s.aim={x,y,dx:0,dy:0};
    if(!s.aim) return;
    const {wide,z}=transform(w,h);
    const dx=(x-s.aim.x)/z,dy=(y-s.aim.y)/z;
    const distance=Math.hypot(dx,dy);
    // Fine control for tap-ins, full power after a third of the green's width.
    const force=Math.min(3.35+distance*.004,maxSpeed/Math.max(1,distance));
    s.aim.dx=(wide?dy:dx)*force;
    s.aim.dy=(wide?-dx:dy)*force;
    if(action==='up') {
      if(distance>6) {
        const deck=platformAt(s);
        if(!deck)s.last=[s.x,s.y];
        s.launch=s.time;
        s.vx=s.aim.dx;s.vy=s.aim.dy;
        s.shots++;s.tone(300+shotSpeed(s.aim)*.48,.09);s.until=0;
      }
      s.aim=null;
    }
  }
  const railX=(rail,t)=>rail[0]+(rail[4]||0)*Math.sin(t*(rail[5]||1.65));
  const inside=(s,[x,y,w,h])=>s.x>x&&s.x<x+w&&s.y>y&&s.y<y+h;
  function reflect(s,x,y,w,h,wallSpeed=0) {
    const dx=s.x-clamp(s.x,x,x+w),dy=s.y-clamp(s.y,y,y+h);
    const d=Math.hypot(dx,dy);
    if(d>=11||!d) return false;
    const nx=dx/d,ny=dy/d;
    s.x+=nx*(11-d);s.y+=ny*(11-d);
    const dot=(s.vx-wallSpeed)*nx+s.vy*ny;
    if(dot>=0) return false;
    s.vx-=1.9*dot*nx;s.vy-=1.9*dot*ny;
    return true;
  }
  const walls=[[0,0,40,820],[560,0,40,820],[0,0,600,40],[0,780,600,40]];
  const bridgeX=([,width,speed,phase],t)=>300+(250-width/2)*Math.sin(t*speed+phase);
  const unlocked=s=>s.collected===(1<<s.gems.length)-1;
  function platformAt(s) {
    return s.bridges.find(([y])=>Math.abs(s.y-y)<=40);
  }
  // Solve the collision at the closest point of a spinning capsule. The
  // surface velocity at the contact point affects both direction and speed.
  function deflect(s,x,y,radius,spin=0,cx=x,cy=y) {
    const dx=s.x-x,dy=s.y-y,d=Math.hypot(dx,dy);
    if(d>=radius+11)return false;
    const nx=d?dx/d:0,ny=d?dy/d:-1;
    s.x=x+nx*(radius+11);s.y=y+ny*(radius+11);
    const dot=(s.vx+spin*(y-cy))*nx+(s.vy-spin*(x-cx))*ny;
    if(dot>=0)return false;
    const impulse=-1.87*dot+(spin?0:96);
    s.vx+=impulse*nx;s.vy+=impulse*ny;
    return true;
  }
  function spinHit(s,[x,y,length,speed,phase]) {
    const a=phase+s.time*speed,ux=Math.cos(a),uy=Math.sin(a);
    const l=clamp((s.x-x)*ux+(s.y-y)*uy,-length,length);
    return deflect(s,x+l*ux,y+l*uy,10,speed,x,y);
  }
  function advance(s,dt,preview=false) {
    const platform=platformAt(s);
    // Carry a resting ball with the deck, including while aiming.
    if(platform)s.x+=bridgeX(platform,s.time+dt)-bridgeX(platform,s.time);
    s.time+=dt;
    if(s.cupRate)s.cup=cupAt(s,s.time);
    if(!moving(s)) return;
    for(const [x,y,r] of s.wells){
      const dx=x-s.x,dy=y-s.y,d=Math.hypot(dx,dy);
      if(d<r){
        const force=530*(1-d/r)*dt/Math.max(28,d);
        s.vx+=dx*force;s.vy+=dy*force;
      }
    }
    s.x+=s.vx*dt;s.y+=s.vy*dt;
    let bounce=false;
    for(const r of s.rails) {
      const frequency=r[5]||1.65;
      const railSpeed=(r[4]||0)*frequency*Math.cos(s.time*frequency);
      if(reflect(s,railX(r,s.time),r[1],r[2],r[3],railSpeed))bounce=true;
    }
    for(const rotor of s.rotors)if(spinHit(s,rotor))bounce=true;
    for(const bumper of s.bumpers)if(deflect(s,...bumper))bounce=true;
    for(const wall of walls) if(reflect(s,...wall))bounce=true;
    if(bounce&&!preview && s.time>s.lastBounce+.06){
      s.lastBounce=s.time;s.tone(224,.075);
      s.fx={x:s.x,y:s.y,time:s.time,type:'bounce'};
    }
    const speed=Math.hypot(s.vx,s.vy);
    const offset=dist(s,s.cup);
    // Fast shots can skim the rim. Centered putts are more forgiving.
    for(let i=0;i<s.gems.length;i++){
      if(!(s.collected & (1<<i)) && dist(s,s.gems[i])<29){
        s.collected|=1<<i;
        if(!preview)s.tone(unlocked(s)?940:730,.25);
      }
    }
    if(unlocked(s) && offset<19 && speed<610-offset*17) return 'cup';
    if(s.water.some(r=>inside(s,r))){
      const deck=platformAt(s);
      if(!deck||Math.abs(s.x-bridgeX(deck,s.time))>deck[1]/2)return 'water';
    }
    if(s.warp && s.portals.every(p=>dist(s,p)>28))s.warp=false;
    if(!s.warp) for(let j=0;j<s.portals.length;j++) {
      if(dist(s,s.portals[j])<25) {
        [s.x,s.y]=s.portals[1-j];s.warp=true;
        if(!preview) {s.tone(790);s.trail=[]}
        return 'warp';
      }
    }
    const drag=s.sand.some(r=>inside(s,r))?1150:s.ice.some(r=>inside(s,r))?58:s.chapter.name==='Winter'?145:turfDrag;
    const f=speed>Math.max(5,drag*dt)?(Math.min(maxSpeed,speed)-drag*dt)/speed:0;
    s.vx*=f;s.vy*=f;
    if(bounce)return 'bounce';
  }
  function step(s,dt) {
    if(s.sunk) {
      s.time+=dt;
      if(s.time-s.sunk>.85)return {stars:s.shots<=s.par?3:s.shots<=s.par+2?2:1,score:s.shots};
      return;
    }
    const event=advance(s,dt);
    if(event==='cup'){
      [s.x,s.y]=s.cup;s.vx=s.vy=0;s.trail=[];s.sunk=s.time;s.tone(680,.32);
      s.fx={x:s.x,y:s.y,time:s.time,type:'cup'};
    }
    if(event==='water'||(moving(s)&&s.time-s.launch>9)){
      s.fx={x:s.x,y:s.y,time:s.time,type:'water'};
      [s.x,s.y]=s.last;s.vx=s.vy=0;s.warp=s.portals.some(p=>dist(s,p)<25);s.trail=[];
      s.notice=s.chapter.name==='Space'?'Im All verloren · zurück zum Ufer':'Zurück zum letzten sicheren Punkt';s.until=s.time+1.6;s.tone(120,.35);
    }
    if(moving(s)){
      s.spin+=Math.hypot(s.vx,s.vy)*dt/11;
      s.trail.push([s.x,s.y]);
      if(s.trail.length>16)s.trail.shift();
    } else s.trail=[];
  }
  function forecast(s) {
    const ghost={...s,vx:s.aim.dx,vy:s.aim.dy};
    const points=[];
    let event,travel=0;
    for(let i=0;i<1080&&moving(ghost);i++){
      const before=[ghost.x,ghost.y];
      event=advance(ghost,1/120,true);
      if(event==='cup'||event==='water')break;
      if(event==='warp')continue;
      travel+=dist(ghost,before);
      if(travel>=19||event==='bounce'){
        points.push([ghost.x,ghost.y,event==='bounce']);
        travel=0;
      }
    }
    return {points,event,x:ghost.x,y:ghost.y};
  }
  let grass;
  function draw(c,s,w,h,cover=false) {
    const {wide,z,cx,cy}=transform(w,h);
    function block(color,x,y,a,b,r=0){
      c.fillStyle=color;
      if(!r) c.fillRect(x,y,a,b);
      else {c.beginPath();c.roundRect(x,y,a,b,r);c.fill()}
    }
    function disk(color,x,y,r){
      c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fillStyle=color;c.fill();
    }
    const space=s.chapter.name==='Space', trim=s.chapter.accent;
    const backdrop=window.arcadeArt?.[s.chapter.name.toLowerCase()];
    if(backdrop?.naturalWidth){
      c.save();
      if(wide)c.drawImage(backdrop,0,0,w,h);
      else {c.translate(w,0);c.rotate(Math.PI/2);c.drawImage(backdrop,0,0,h,w)}
      c.restore();
    }else block('#107d97',0,0,w,h);
    c.save();
    c.translate(cx,cy);c.scale(z,z);if(wide)c.rotate(Math.PI/2);c.translate(-300,-410);
    if(cover){c.translate(300,410);c.scale(1.09,1.09);c.translate(-300,-410)}
    // Timber frame and inset playing surface.
    c.shadowColor='#00263f99';c.shadowBlur=22*z;c.shadowOffsetY=12*z;
    block('#773b27',17,17,566,792,40);
    c.shadowColor='transparent';c.shadowBlur=0;c.shadowOffsetY=0;
    block(s.i<12?'#f7ce86':trim,16,14,566,786,38);
    block('#b36e3b',21,19,556,776,34);
    block(s.i<12?'#eab970':trim,24,22,550,768,32);
    for(let i=0;i<11;i++) {
      for(const x of [19,558]) {
        block('#86532d',x,73+i*67,20,2);
        disk('#935f40',x+11,80+i*67,2.4);
      }
    }
    for(let i=0;i<7;i++)for(const y of [15,778]) {
      block('#985d34',94+i*70,y,2,20);
      disk('#915b36',100+i*70,y+11,2.4);
    }
    block('#114c3a',33,31,534,758,24);
    c.save();c.beginPath();c.roundRect(40,40,520,740,17);c.clip();
    const turf=s.i>=12?s.chapter.turf:[['#55bc58','#62c45e'],['#31ac79','#3fb87f'],['#7cbc41','#84c548']][Math.floor(s.i/4)];
    for(let i=0;i<14;i++)block(turf[i%2],40,i*60,520,60);
    const shade=c.createRadialGradient(330,350,120,300,410,460);
    shade.addColorStop(0,space?'#cf70fc35':'#e1ff9f30');shade.addColorStop(1,'#02665666');
    block(shade,40,40,520,740);
    if(!grass) {
      grass=document.createElement('canvas');
      grass.width=520;grass.height=740;
      const b=grass.getContext('2d');
      let n=23;
      const random=()=> (n=n*16807%2147483647)/2147483647;
      for(let j=0;j<32000;j++){
        b.fillStyle=j%2?'#135d4819':'#e6fa991c';
        b.fillRect(random()*520,random()*740,1,1+random()*3);
      }
    }
    c.drawImage(grass,40,40);
    for(let i=0;i<14;i++){
      c.strokeStyle='#073e2e0a';c.lineWidth=2;
      c.strokeRect(40+i,40+i,520-i*2,740-i*2);
    }
    disk('#ffffff20',...s.start,28);
    if(s.cupRate){
      block('#15283755',142,101,316,10,5);
      for(const a of [142,458])disk('#ffecc4',a,106,7);
    }
    disk('#ffffff21',...s.cup,60);
    for(const [x,y,a,b] of s.sand){
      block('#ba954f',x,y,a,b,16);block('#ffdc94',x,y+5,a,b-5,16);
      for(let j=0;j<40;j++)disk('#cc9e5e',x+12+(j*27.3)%(a-24),y+12+(j*11.7)%(b-24),1.6);
    }
    for(const [x,y,a,b] of s.water){
      if(space){
        block('#0c0826',x,y,a,b,10);
        for(let j=0;j<40;j++)disk('#b8aafa',x+9+(j*33.8)%(a-18),y+9+(j*47.3)%(b-18),j%3===0?1.8:1);
        continue;
      }
      block('#0c728d',x,y,a,b,14);block('#28b7db',x+3,y+8,a-6,b-10,12);
      for(let j=0;j<13;j++)block('#b8fdff99',x+10+(j*57.6+s.time*8)%(a-44),y+18+j*73.9%(b-34),20,3);
      for(let j=0;j<3;j++){
        const a0=x+15+j*13,b0=y+b-18-(j%2)*14;
        disk('#157c70',a0,b0+2,9);disk('#92d958',a0,b0,9);
        if(j===1){disk('#ff99a6',a0,b0,5);disk('#ffe59a',a0,b0,2)}
      }
    }
    for(const [x,y,a,b] of s.ice){
      block('#c8f7ff99',x,y,a,b,18);
      c.save();c.beginPath();c.roundRect(x,y,a,b,18);c.clip();
      for(let j=0;j<13;j++){
        c.beginPath();c.moveTo(x+j*57,y);c.lineTo(x+j*57-96,y+b);
        c.strokeStyle='#ffffff77';c.lineWidth=j%3?2:12;c.stroke();
      }
      c.restore();
    }
    for(const [x,y,r] of s.wells){
      const whirl=c.createRadialGradient(x,y,0,x,y,r);
      whirl.addColorStop(0,'#100d36');whirl.addColorStop(.24,'#8148ebcc');whirl.addColorStop(1,'#a84ce500');
      disk(whirl,x,y,r);
      for(let j=0;j<4;j++){
        const a=s.time*1.7+j*Math.PI/2;
        c.beginPath();
        for(let l=0;l<=32;l++){
          const radius=18+l*3.4,angle=a-l*.06;
          c.lineTo(x+Math.cos(angle)*radius,y+Math.sin(angle)*radius);
        }
        c.strokeStyle='#d5bcff96';c.lineWidth=2;c.stroke();
      }
      disk('#c4acff',x,y,19);disk('#130937',x,y,15);
    }
    for(const deck of s.bridges){
      const [y,a]=deck,x=bridgeX(deck,s.time)-a/2;
      block('#14253077',x+3,y-40,a,88,6);
      block(space?'#664bb3':'#98502f',x,y-44,a,88,5);
      for(let k=0;k<6;k++)block(space?'#ab97fb':'#e4b675',x+4,y-40+k*13,a-8,11,2);
      for(const left of [x,x+a-6])block('#fef2be',left,y-44,6,88,3);
      c.fillStyle='#192e42';c.font='900 30px system-ui';c.textAlign='center';c.fillText('↔',x+a/2,y+9);
    }
    for(const [x,y,r] of s.bumpers){
      disk('#0004',x+3,y+5,r);disk('#602039',x,y,r);disk('#ff4065',x,y-3,r-3);
      disk('#ffeeba',x,y-4,r-8);disk('#dd284f',x,y-4,r-12);
      disk('#ff8795',x-6,y-11,6);
    }
    for(const [x,y,length,speed,phase] of s.rotors){
      c.save();c.translate(x,y);c.rotate(phase+s.time*speed);
      block('#11193477',-length-10,-7,length*2+20,21,10);
      block('#591f33',-length-10,-10,length*2+20,20,10);
      block('#ff5b43',-length-9,-9,length*2+18,15,8);
      for(let j=-length+6;j<length-5;j+=23)block('#ffe8a6',j,-9,7,15);
      disk('#302937',0,0,15);disk('#ffb643',0,0,10);disk('#fff2c5',-2,-2,5);
      c.restore();
    }
    for(const r of s.rails){
      const x=railX(r,s.time);
      block('#00473c69',x+4,r[1]+6,r[2],r[3],7);
      block('#82513e',x,r[1],r[2],r[3],6);
      block(r[4]?'#ff8b67':'#eab773',x,r[1],r[2],r[3]-6,6);
      block('#ffe6a9',x+3,r[1]+2,r[2]-6,3);
      if(r[4]){c.textAlign='center';c.font='bold 22px system-ui';c.fillStyle='white';c.fillText('↔',x+r[2]/2,r[1]+21)}
    }
    c.restore();
    for(const [x,y] of s.portals){
      disk('#562793',x,y,26);disk('#cf98ff',x,y,21);disk('#5d2f9f',x,y,16);
      disk('white',x+20*Math.sin(s.time*3),y+20*Math.cos(s.time*3),4);
    }
    const [x,y]=s.cup;
    disk('#beeeac',x,y+3,19);disk('#092d35',x,y,18);
    disk('#030f1e',x,y-2,15);
    c.save();c.translate(x,y);if(wide)c.rotate(-Math.PI/2);
    c.rotate(.05);
    block('#12442e4d',0,-2,49,5);
    block('#d3e2d7',-2,-66,5,66);
    block('#fff',-2,-66,2,66);
    disk('#fff8bb',0,-68,4);
    if(x>440&&!wide&&!s.cupRate)c.scale(-1,1);
    const lift=4*Math.sin(s.time*3);
    c.beginPath();c.moveTo(2,-66);c.quadraticCurveTo(25,-72,45,-62+lift);
    c.lineTo(45,-38+lift);c.quadraticCurveTo(21,-47,2,-40);c.fillStyle='#ff4949';c.fill();
    c.fillStyle='white';c.font='900 18px system-ui';c.textAlign='center';
    if(x>440&&!wide&&!s.cupRate){c.scale(-1,1);c.fillText(s.number,-22,-48)}
    else c.fillText(s.number,22,-48);
    c.restore();
    s.gems.forEach(([a,b],n)=>{
      if(s.collected&(1<<n))return;
      c.save();c.translate(a,b);c.rotate(Math.PI/4);
      c.shadowColor='#ffe254';c.shadowBlur=14*z;
      block('#fff5b4',-15,-15,30,30,4);c.shadowBlur=0;
      block('#fb9928',-12,-12,24,24,3);
      block('#ffe958',-10,-10,16,16,2);block('#fff8cc',-9,-9,7,7,1);
      c.restore();
    });
    if(!unlocked(s)){
      disk('#17172d',x,y,19);
      c.strokeStyle='#ffdc69';c.lineWidth=3;
      c.beginPath();c.arc(x,y-4,6,Math.PI,2*Math.PI);c.stroke();
      block('#ffdc69',x-9,y-4,18,14,3);
    }
    if(s.aim && shotSpeed(s.aim)>20) {
      const path=forecast(s);
      for(const [a,b,bank] of path.points){
        disk('#17452c70',a,b+1,bank?7:4);
        disk(bank?'#ffeb75':'#ffffffe6',a,b,bank?6:3.2);
      }
      const color=path.event==='water'?'#ff6955':path.event==='cup'?'#ffec6e':'white';
      c.strokeStyle=color;c.lineWidth=3;c.beginPath();c.arc(path.x,path.y,12,0,Math.PI*2);c.stroke();
      c.beginPath();c.arc(s.x,s.y,23,-Math.PI/2,-Math.PI/2+shotSpeed(s.aim)/maxSpeed*Math.PI*2);
      c.strokeStyle='#ffed84';c.lineWidth=5;c.stroke();
    }
    if(s.fx) {
      const {x,y,time,type}=s.fx,t=s.time-time;
      if(t<.76) {
        c.save();c.globalAlpha=Math.max(0,1-t/.76);
        if(type==='cup'){
          for(let j=0;j<38;j++){
            const angle=j*2.4,r=t*(100+21*(j%9));
            disk(['#ffdb34','#ff6381','#ffffff','#53e9ff'][j%4],x+Math.sin(angle)*r,y+Math.cos(angle)*r,3+j%3);
          }
        }else{
          c.beginPath();c.arc(x,y,9+65*t,0,Math.PI*2);
          c.strokeStyle=type==='water'?'#b4fcff':'#fff9';c.lineWidth=3;c.stroke();
        }
        c.restore();
      }
    }
    s.trail.forEach(([a,b],i)=>disk('#ffffff70',a,b,1+i*.36));
    c.save();c.translate(s.x,s.y);
    const size=s.sunk?Math.max(0,1-(s.time-s.sunk)*4):1;
    c.scale(size,size);
    disk('#07332580',2,4,12);
    const ball=c.createRadialGradient(-4,-5,1,0,0,12);
    ball.addColorStop(0,'white');ball.addColorStop(.58,'#fcfcff');ball.addColorStop(1,'#a4b9d1');
    disk(ball,0,0,11);
    for(let i=-1;i<=1;i++)for(let j=0;j<6;j++){
      const phase=s.spin+j*Math.PI/3;
      if(Math.cos(phase)>0)disk('#476b952f',i*5,Math.sin(phase)*(9-2*Math.abs(i)),1.1);
    }
    c.restore();
    c.restore();
    if(s.aim&&!cover){
      const power=shotSpeed(s.aim)/maxSpeed;
      const length=Math.min(260,w*.62);
      block('#061e27bb',(w-length)/2,h-15,length,8,4);
      if(power)block(power>.88?'#ffbf6c':'#dafa77',(w-length)/2,h-15,length*power,8,4);
    }
  }
  function guide(s){
    const tips=[];
    if(s.i===0)tips.push('Ziehe in Spielrichtung und lass los. Je länger du ziehst, desto stärker der Schlag.');
    if(s.cupRate)tips.push('Das Ziel bewegt sich.');
    if(s.gems.length)tips.push('Sammle alle goldenen Kristalle fürs Ziel.');
    if(s.bridges.length)tips.push('Überquere den Abgrund auf der beweglichen Plattform.');
    if(s.wells.length)tips.push('Gravitationsfelder lenken den Ball ab.');
    if(s.ice.length)tips.push('Auf Eis rollt der Ball besonders weit.');
    if(s.rotors.length)tips.push('Achte auf die Dreharme.');
    if(s.bumpers.length)tips.push('Rote Puffer geben Schwung.');
    if(s.portals.length)tips.push('Lila Ringe teleportieren dich.');
    if(s.sand.length)tips.push('Sand bremst.');
    if(!tips.length)tips.push(s.water.length?'Meide das Wasser.':'Nutze die Banden.');
    return tips.slice(0,3).join(' ')+' Par '+s.par+' für drei Sterne.';
  }
  return {name:'Lagoon Golf',chapters,chapterOf,levels:courses.map(r=>r[0]),create,input,step,draw,
    guide,
    format:n=>n+(n===1?' Schlag':' Schläge'),
    stats:s=>s.sunk?(s.shots===1?'Hole-in-one!':'Eingelocht!'):s.until>s.time?s.notice:'Bahn '+s.number+(s.gems.length?'   ◆ '+s.gems.filter((_,k)=>s.collected&(1<<k)).length+'/'+s.gems.length:'')+'   ·   Par '+s.par+'   ·   '+s.shots+(s.shots===1?' Schlag':' Schläge')+(s.aim?'   ·   '+Math.round(shotSpeed(s.aim)*100/maxSpeed)+' %':''),
    cover(c){
      const s=create(1);s.cup=[205,178];s.x=405;s.y=642;s.aim={dx:-180,dy:-414};
      s.water=[[60,428,153,182]];s.sand=[[352,170,168,132]];s.rails=[[287,390,273,40]];
      draw(c,s,840,460,true);
    }
  };
})();

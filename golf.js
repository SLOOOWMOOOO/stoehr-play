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
  const clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
  const dist=(s,p)=>Math.hypot(s.x-p[0],s.y-p[1]);
  const moving=s=>!!(s.vx||s.vy);
  function create(i,tone) {
    const [,start,cup,par,rails,sand=[],water=[],portals=[]]=courses[i];
    return {i,tone,start,cup,par,rails,sand,water,portals,x:start[0],y:start[1],vx:0,vy:0,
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
        s.last=[s.x,s.y];s.vx=s.aim.dx;s.vy=s.aim.dy;
        s.shots++;s.tone(300+shotSpeed(s.aim)*.48,.09);s.until=0;
      }
      s.aim=null;
    }
  }
  const railX=(rail,t)=>rail[0]+(rail[4]||0)*Math.sin(t*1.65);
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
  function advance(s,dt,preview=false) {
    s.time+=dt;
    if(!moving(s)) return;
    s.x+=s.vx*dt;s.y+=s.vy*dt;
    let bounce=false;
    for(const r of s.rails) {
      const railSpeed=(r[4]||0)*1.65*Math.cos(s.time*1.65);
      if(reflect(s,railX(r,s.time),r[1],r[2],r[3],railSpeed))bounce=true;
    }
    for(const wall of walls) if(reflect(s,...wall))bounce=true;
    if(bounce&&!preview && s.time>s.lastBounce+.06){
      s.lastBounce=s.time;s.tone(224,.075);
      s.fx={x:s.x,y:s.y,time:s.time,type:'bounce'};
    }
    const speed=Math.hypot(s.vx,s.vy);
    const offset=dist(s,s.cup);
    // Fast shots can skim the rim. Centered putts are more forgiving.
    if(offset<19 && speed<610-offset*17) return 'cup';
    if(s.water.some(r=>inside(s,r)))return 'water';
    if(s.warp && s.portals.every(p=>dist(s,p)>28))s.warp=false;
    if(!s.warp) for(let j=0;j<s.portals.length;j++) {
      if(dist(s,s.portals[j])<25) {
        [s.x,s.y]=s.portals[1-j];s.warp=true;
        if(!preview) {s.tone(790);s.trail=[]}
        return 'warp';
      }
    }
    const drag=s.sand.some(r=>inside(s,r))?1150:turfDrag;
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
    if(event==='water'){
      s.fx={x:s.x,y:s.y,time:s.time,type:'water'};
      [s.x,s.y]=s.last;s.vx=s.vy=0;s.warp=s.portals.some(p=>dist(s,p)<25);s.trail=[];
      s.notice='Wasser · zurück zum letzten Schlag';s.until=s.time+1.6;s.tone(120,.35);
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
    for(let i=0;i<600&&moving(ghost);i++){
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
    const backdrop=window.arcadeArt?.lagoon;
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
    block('#f7ce86',16,14,566,786,38);
    block('#b36e3b',21,19,556,776,34);
    block('#eab970',24,22,550,768,32);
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
    const turf=[['#55bc58','#62c45e'],['#31ac79','#3fb87f'],['#7cbc41','#84c548']][Math.floor(s.i/4)];
    for(let i=0;i<14;i++)block(turf[i%2],40,i*60,520,60);
    const shade=c.createRadialGradient(330,350,120,300,410,460);
    shade.addColorStop(0,'#e1ff9f30');shade.addColorStop(1,'#02665666');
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
    disk('#ffffff21',...s.cup,60);
    for(const [x,y,a,b] of s.sand){
      block('#ba954f',x,y,a,b,16);block('#ffdc94',x,y+5,a,b-5,16);
      for(let j=0;j<40;j++)disk('#cc9e5e',x+12+(j*27.3)%(a-24),y+12+(j*11.7)%(b-24),1.6);
    }
    for(const [x,y,a,b] of s.water){
      block('#0c728d',x,y,a,b,14);block('#28b7db',x+3,y+8,a-6,b-10,12);
      for(let j=0;j<13;j++)block('#b8fdff99',x+10+(j*57.6+s.time*8)%(a-44),y+18+j*73.9%(b-34),20,3);
      for(let j=0;j<3;j++){
        const a0=x+15+j*13,b0=y+b-18-(j%2)*14;
        disk('#157c70',a0,b0+2,9);disk('#92d958',a0,b0,9);
        if(j===1){disk('#ff99a6',a0,b0,5);disk('#ffe59a',a0,b0,2)}
      }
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
    if(x>440&&!wide)c.scale(-1,1);
    const lift=4*Math.sin(s.time*3);
    c.beginPath();c.moveTo(2,-66);c.quadraticCurveTo(25,-72,45,-62+lift);
    c.lineTo(45,-38+lift);c.quadraticCurveTo(21,-47,2,-40);c.fillStyle='#ff4949';c.fill();
    c.fillStyle='white';c.font='900 18px system-ui';c.textAlign='center';
    if(x>440&&!wide){c.scale(-1,1);c.fillText(s.i+1,-22,-48)}
    else c.fillText(s.i+1,22,-48);
    c.restore();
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
  return {name:'Lagoon Golf',levels:courses.map(r=>r[0]),create,input,step,draw,
    guide:s=>'Ziehe irgendwo in Spielrichtung und lass los. Je länger du ziehst, desto stärker der Schlag. '+(s.portals.length?'Lila Ringe teleportieren den Ball. ':s.water.length?'Meide das Wasser. ':s.sand.length?'Sand bremst. ':'')+'Par '+s.par+' für drei Sterne.',
    format:n=>n+(n===1?' Schlag':' Schläge'),
    stats:s=>s.sunk?(s.shots===1?'Hole-in-one!':'Eingelocht!'):s.until>s.time?s.notice:'Bahn '+(s.i+1)+'   ·   Par '+s.par+'   ·   '+s.shots+(s.shots===1?' Schlag':' Schläge')+(s.aim?'   ·   '+Math.round(shotSpeed(s.aim)*100/maxSpeed)+' %':''),
    cover(c){
      const s=create(1);s.cup=[205,178];s.x=405;s.y=642;s.aim={dx:-180,dy:-414};
      s.water=[[60,428,153,182]];s.sand=[[352,170,168,132]];s.rails=[[287,390,273,40]];
      draw(c,s,840,460,true);
    }
  };
})();

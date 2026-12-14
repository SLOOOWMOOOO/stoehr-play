window.SunsetSprint = (() => {
  const levels=['Palmenbucht','Lavapass','Blaue Stunde','Kupferküste','Polarlicht','Letzte Ausfahrt'];
  const palettes=[
    ['#493387','#fa6792','#ffcf81','#723879','#2e234d'],
    ['#562761','#e45040','#ffc969','#973c42','#461b38'],
    ['#111944','#5150ae','#ed8fd2','#333173','#171633'],
    ['#17507a','#ed967b','#ffe2a4','#96565c','#442b43'],
    ['#0c183b','#15777e','#8affde','#23516d','#13203d'],
    ['#240c59','#ae2a99','#ff8664','#601d75','#241441']
  ];
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const cars=[
    {name:'Coral',style:'Allrounder',paint:'#ff5646',unlock:0,top:56,accel:18,grip:3.6,turbo:80},
    {name:'Glacier',style:'Mehr Grip',paint:'#45eaff',unlock:0,top:54,accel:23,grip:4.7,turbo:78},
    {name:'Volt',style:'Mehr Turbo',paint:'#ffe041',unlock:5,top:59,accel:16,grip:3.1,turbo:92}
  ];
  function create(i,tone,vehicle=0) {
    const length=1500+i*360;
    const objects=[];
    let seed=812+i*44;
    const roll=()=> (seed=seed*16807%2147483647)/2147483647;
    const lane=()=>Math.floor(roll()*3)-1;
    // Traffic moves at a common speed, so a clear lane stays open in every row.
    for(let d=145;d<length;d+=116-10*i) {
      const col=lane();
      objects.push({d,x:col*.64,type:'car',paint:Math.floor(roll()*4)});
      if (roll()<.14+i*.085) objects.push({d,x:(col===1?0:col+1)*.64,type:'car',paint:1});
    }
    for(let d=95;d<length-40;d+=180) objects.push({d,x:lane()*.64,type:'boost'});
    return {i,tone,car:cars[vehicle],length,objects,limit:Math.ceil(length/(42+i*2))+(i===2?-2:2),time:0,d:0,x:0,speed:0,
      lean:0,trace:[],chain:0,bonus:0,boost:0,hit:0,left:false,right:false,target:null,passed:0};
  }
  function input(s,action,x,y,w) {
    s.target=action==='down'||action==='move'?clamp((x-w/2)/Math.min(w*.43,420),-1,1):null;
    if(action==='cancel') s.left=s.right=false;
  }
  function key(s,k,on) {
    if(k==='ArrowLeft') s.left=on;
    if(k==='ArrowRight') s.right=on;
  }
  const bend=(s,d)=>(Math.sin(d/105+s.i)+.45*Math.sin(d/47))*(.48+.09*s.i);
  function step(s,dt) {
    s.time+=dt;
    s.bonus=Math.max(0,s.bonus-dt);
    // Sample pace and lateral position every 10 metres for a local ghost replay.
    while(s.trace.length/2*10<=s.d) s.trace.push(Math.round(s.time*100),Math.round(s.x*100));
    s.hit=Math.max(0,s.hit-dt);
    s.boost=Math.max(0,s.boost-dt);
    const top=s.boost?s.car.turbo:s.car.top;
    s.speed+=clamp(top-s.speed,-16*dt,s.car.accel*dt);
    const drift=bend(s,s.d)*s.speed/(29*s.car.grip);
    const steering=s.target===null?(+s.right-Number(s.left))*s.car.grip*.68:clamp((s.target-s.x)*13,-s.car.grip,s.car.grip);
    s.lean+=(clamp(steering,-1,1)-s.lean)*dt*7;
    s.x=clamp(s.x+(steering-drift)*dt,-1.13,1.13);
    if(Math.abs(s.x)>.93) s.speed=Math.max(Math.min(s.speed,18),s.speed-44*dt);
    s.d+=s.speed*dt;
    for(const obj of s.objects) {
      if(obj.done) continue;
      if(obj.type==='car') obj.d+=16*dt;
      const delta=obj.d-s.d;
      if(delta< -4) {
        obj.done=true;
        if(obj.type==='car'){
          s.passed++;
          if(Math.abs(s.x-obj.x)<.49){
            s.chain++;s.bonus=1;
            s.boost=Math.min(3,s.boost+.6);
            s.tone(470+Math.min(s.chain,5)*85,.14);
          }
        }
        continue;
      }
      if(Math.abs(delta)>3.8||Math.abs(s.x-obj.x)>.28) continue;
      obj.done=true;
      if(obj.type==='boost') {s.boost=2.4;s.tone(760,.25)}
      else if(!s.hit){s.speed*=.32;s.time+=1;s.chain=0;s.hit=1;s.boost=0;s.tone(85,.24)}
    }
    if(s.d>=s.length) return {stars:s.time<s.length/60?3:s.time<s.length/54?2:1,score:+s.time.toFixed(2),trace:s.trace};
    if(s.time>=s.limit) return {stars:0,message:'Noch '+Math.ceil(s.length-s.d)+' m. Nimm die türkisen Turbofelder und bleib auf der Straße.'};
  }

  function draw(c,s,w,h) {
    const [sky,dusk,sun,ridge,ground]=palettes[s.i];
    const bg=window.arcadeArt?.[['sunset','peaks','neon'][s.i%3]];
    const horizon=h*.39, base=h*.855;
    const road=Math.min(w*.51,h*.86);
    const curve=bend(s,s.d)*Math.min(w*.23,road*.48);
    const center=t=>w/2+curve*(1-t)**2-s.x*t*Math.max(0,road-w*.37);
    const half=t=>road*(.043+.957*t);
    const Y=t=>horizon+(base-horizon)*t;
    const project=d=>(1-d/410)/(1+d/36);
    function poly(color,...xy) {
      c.fillStyle=color;c.beginPath();c.moveTo(xy[0],xy[1]);
      for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
      c.closePath();c.fill();
    }
    function rect(color,x,y,a,b){c.fillStyle=color;c.fillRect(x,y,a,b)}
    function fade(y,height,colors){
      const g=c.createLinearGradient(0,y,0,y+height);
      colors.forEach((value,i)=>g.addColorStop(i/(colors.length-1),value));
      return g;
    }
    const edge=s.i%3===0?'#ff8b67':s.i%3===1?'#81ffea':'#fd63dd';
    if(bg?.naturalWidth){
      const sw=Math.min(bg.naturalWidth,bg.naturalHeight*1.72*w/h);
      c.drawImage(bg,(bg.naturalWidth-sw)*.58,0,sw,bg.naturalHeight,0,0,w,h*.51);
    }else rect(fade(0,horizon,[sky,dusk,sun]),0,0,w,h*.51);
    rect(fade(horizon,h*.32,['#14172a00',ground,'#0e1222']),0,horizon,w,h);
    const asphalt=fade(horizon,h-horizon,[ridge,'#333348','#252637','#15182a']);
    const reflection=fade(horizon,h-horizon,[edge+'88',edge+'26',edge+'00']);
    const strips=52;
    for(let n=0;n<strips*1.36;n++) {
      const t=n/strips,u=(n+1)/strips;
      const x=center(t),xx=center(u),a=half(t),b=half(u),y=Y(t),yy=Y(u)+1;
      const dist=36*(1-t)/(t+36/410);
      const stripe=Math.floor((dist+s.d)/6)%2===0;
      const strip=(lo,hi,color)=>poly(color,x+lo*a,y,x+hi*a,y,xx+hi*b,yy,xx+lo*b,yy);
      strip(-1.26,1.26,'#1c2033');
      strip(-1.09,1.09,stripe?edge:'#eeecf5');
      strip(-1,1,asphalt);
      if(stripe)strip(-1,1,'#ffffff06');
      strip(-.29,.29,reflection);
      for(const side of [-1,1]){
        strip(side*.97,side*.99,'#ffecdb');
        if(stripe) strip(side*.31,side*.332,'#fdf1e6');
        const p=x+1.23*a*side,q=xx+1.23*b*side;
        poly('#19182e',p,y,q,yy,q,yy-b*.145,p,y-a*.145);
        poly(edge,p,y-a*.127,q,yy-b*.127,q,yy-b*.146,p,y-a*.146);
        if(stripe)poly('#ffffff8c',p,y-a*.054,q,yy-b*.054,q,yy-b*.064,p,y-a*.064);
      }
    }
    function palm(x,y,size,side){
      c.save();c.translate(x,y);c.scale(side*size,size);
      poly('#20172a',-.026,0,.03,0,.049,-.34,.12,-.87,.094,-.87,.014,-.4);
      c.translate(.1,-.87);
      for(let j=0;j<9;j++){
        c.save();c.rotate(j*.76);
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(.26,-.12,.43,.12);
        for(let l=1;l<10;l++){
          const a=.43-l*.043,b=.13-l*.032+l*l*.002;
          c.lineTo(a,b);c.lineTo(a+.018,b+.042);
        }
        c.fillStyle=j%2?'#271931':'#170f28';c.fill();c.restore();
      }
      c.restore();
    }
    for(let j=12;j>=0;j--){
      const t=project(j*31+31-s.d%31);
      for(const side of [-1,1]){
        const x=center(t)+side*half(t)*1.43;
        const size=Math.min(h*.47,w*.56)*(.04+t);
        if(s.i===0 || s.i===3) palm(x,Y(t),size,side);
        else if(s.i===1 || s.i===4){
          rect('#191634',x-size*.025,Y(t)-size*.18,size*.05,size*.18);
          for(let k=0;k<3;k++){
            const offset=Y(t)-size*(.15+k*.14),span=size*(.18-k*.028);
            poly(k===1?'#191634':'#232246',x-span,offset,x,offset-size*.41,x+span,offset);
          }
        }else{
          rect('#0e1531',x,Y(t)-size*.78,size*.024,size*.78);
          rect('#0e1531',x,Y(t)-size*.78,-side*size*.18,size*.02);
          rect('#82f3ff',x,Y(t)-size*.76,-side*size*.18,size*.025);
          rect(dusk,x,Y(t)-size*.62,size*.024,size*.36);
        }
        rect(sun,x,Y(t)-h*.06*t,side*half(t)*.04,h*.06*t);
      }
    }
    function car(x,y,size,color,hero) {
      c.save();c.translate(x,y);c.scale(size/200,size/200);
      const paint=fade(-115,110,['#fff3d4',color,color,'#151326']);
      const dark='#080c18';
      const box=(fill,x,y,w,h,r=2)=>{
        c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
      };
      c.beginPath();c.ellipse(0,-2,114,11,0,0,7);c.fillStyle='#070718aa';c.fill();
      if(hero) c.rotate(s.lean*.027);
      box(dark,-96,-52,32,52,6);box(dark,64,-52,32,52,6);
      box('#121221',-91,-61,182,52,12);
      poly(paint,-98,-29,-102,-57,-82,-76,-57,-108,-43,-113,43,-113,57,-108,82,-76,102,-57,98,-29);
      poly(fade(-107,41,['#241934',ridge,edge]),-72,-73,-51,-105,51,-105,72,-73);
      poly('#ffffff33',-66,-78,-50,-104,22,-104,-20,-78);
      for(let j=0;j<4;j++)rect('#100e2099',-53-j*4,-98+j*6,106+j*8,2.4);
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        poly(color,62,-55,74,-83,88,-81,103,-63,101,-26,83,-24);
        poly('#ffffff82',62,-58,76,-81,89,-79,74,-77);
        box(dark,83,-86,23,9,4);
        rect(color,86,-86,19,3);
        box(dark,49,-81,6,16);
        c.restore();
      }
      if(hero){
        const span=s.car===cars[1]?81:s.car===cars[2]?108:98;
        box('#0b0c19',-span,-87,span*2,8,2);rect('#90788e',-span,-87,span*2,1.5);
        for(const a of [-span,span-5])box(color,a,-91,5,14);
      }
      box(paint,-99,-67,198,45,9);
      box('#160f20',-95,-59,190,23,6);
      rect('#f44961',-90,-51,180,2);
      for(const side of [-1,1]){
        c.save();c.scale(side,1);
        box('#ff3649',21,-56,70,14,4);
        box('#ffb08d',24,-54,64,5,2);
        for(let j=0;j<3;j++)rect('#720f2d',36+j*15,-56,3,14);
        box('#121220',40,-28,49,13,5);
        for(const a of [51,69]){
          box('#9e9baa',a,-24,14,10,5);box(dark,a+2,-23,10,7,3);
          if(hero&&s.boost){
            const len=30+13*Math.sin(s.time*41+a);
            poly('#00f3ff88',a,-18,a+14,-18,a+7,len);
            poly('#efffff',a+2,-18,a+12,-18,a+7,len*.53);
          }
        }
        c.restore();
      }
      box('#f3f5ff',-19,-33,38,12);
      if(hero){
        c.textAlign='center';c.font='900 10px system-ui';c.fillStyle='#201329';
        c.fillText('SP '+String(s.i+1).padStart(2,'0'),0,-23);
      }
      for(let j=-2;j<=2;j++)rect('#090e1b',j*12,-18,4,12);
      c.restore();
    }
    const ahead=s.objects.filter(o=>!o.done&&o.d>=s.d-4&&o.d-s.d<400&&o.d<s.length).sort((a,b)=>b.d-a.d);
    if(s.ghost){
      let j=0;
      while(j+2<s.ghost.length&&s.ghost[j+2]<=s.time*100)j+=2;
      if(j+2<s.ghost.length){
        const f=clamp((s.time*100-s.ghost[j])/Math.max(1,s.ghost[j+2]-s.ghost[j]),0,1);
        const delta=(j/2+f)*10-s.d;
        if(delta>5&&delta<380){
          const t=project(delta), x=(s.ghost[j+1]*(1-f)+s.ghost[j+3]*f)/100;
          c.save();c.globalAlpha=.35;
          car(center(t)+x*half(t),Y(t),half(t)*.32,'#d7faff',false);
          c.restore();
        }
      }
    }
    for(const o of ahead){
      const t=project(o.d-s.d),x=center(t)+o.x*half(t),y=Y(t),size=half(t)*.32;
      if(o.type==='car')car(x,y,size,['#ffc44c','#44c4dd','#b189ff','#eee8de'][o.paint]);
      else {
        rect('#00ded988',x-size*.62,y-size*.4,size*1.24,size*.55);
        for(let k=0;k<2;k++) {
          const y0=y-size*(k*.22);
          poly('#94fff2',x-size*.5,y0,x,y0-size*.16,x+size*.5,y0,x+size*.5,y0+size*.09,x,y0-size*.07,x-size*.5,y0+size*.09);
        }
      }
    }
    if(s.length-s.d<400){
      const t=project(s.length-s.d),a=half(t);
      for(let k=0;k<16;k++)for(let j=0;j<2;j++)rect((k+j)%2?'white':'#111',center(t)-a+k*a/8,Y(t)-j*a*.06,a/8+1,a*.06);
    }
    if(s.boost) {
      for(let j=0;j<24;j++){
        const f=(j*.618+s.time*1.5)%1,side=j%2?1:-1;
        const a=center(f)+side*half(f)*(1.12+j%4*.22);
        poly('#8dffff88',a,Y(f),a+side*2,Y(f),a+side*w*.06,Y(f+.16));
      }
    }
    car(center(1)+s.x*road,base,road*.39,s.car.paint,true);
    if(s.hit>.7)rect('#ff424232',0,0,w,h);
    rect('#ffffff44',0,h-6,w,6);rect('#75fdea',0,h-6,w*s.d/s.length,6);
    if(s.time>0){
      c.fillStyle='#fff';c.font='italic 900 18px system-ui';c.textAlign='center';
      if(s.boost)rect('#37f8ff',w/2-70,h-11,140*s.boost/3,3);
      c.fillText(s.hit?'Kontakt · +1 s':s.bonus?'KNAPP VORBEI × '+s.chain:s.boost?'TURBO  '+Math.round(s.speed*3.6)+' km/h':Math.abs(s.x)>.93?'Zurück auf die Straße':Math.round(s.speed*3.6)+' km/h',w/2,h-18);
    }
  }
  return {name:'Sunset Sprint',levels,cars,create,step,input,key,draw,
    guide:s=>s.length+' m in '+s.limit+' s. Halte oder wische zum Lenken. Türkise Felder und knappes Überholen geben Turbo. Kontakt kostet 1 s.',
    format:t=>t.toFixed(2).replace('.',',')+' s',
    stats:s=>{
      const j=Math.floor(s.d/10)*2;
      const delta=s.ghost?.[j]!=null&&s.trace[j]!=null?(s.trace[j]-s.ghost[j])/100:null;
      const pace=delta===null?s.passed+' überholt':(delta>0?'+':'')+delta.toFixed(2)+' s zum Rekord';
      return Math.max(0,s.limit-s.time).toFixed(1)+' s   ·   '+Math.max(0,Math.ceil(s.length-s.d))+' m   ·   '+pace;
    },
    cover(c){const s=create(0);s.objects=[{x:-.64,d:28,type:'car',paint:0},{x:.64,d:60,type:'car',paint:1},{x:0,d:61,type:'boost'}];draw(c,s,840,460)}
  };
})();

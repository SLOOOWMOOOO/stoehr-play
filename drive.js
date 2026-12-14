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
      boost:0,hit:0,left:false,right:false,target:null,passed:0};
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
    s.hit=Math.max(0,s.hit-dt);
    s.boost=Math.max(0,s.boost-dt);
    const top=s.boost?s.car.turbo:s.car.top;
    s.speed+=clamp(top-s.speed,-16*dt,s.car.accel*dt);
    const drift=bend(s,s.d)*s.speed/(29*s.car.grip);
    const steering=s.target===null?(+s.right-Number(s.left))*s.car.grip*.68:clamp((s.target-s.x)*13,-s.car.grip,s.car.grip);
    s.x=clamp(s.x+(steering-drift)*dt,-1.13,1.13);
    if(Math.abs(s.x)>.93) s.speed=Math.max(Math.min(s.speed,18),s.speed-44*dt);
    s.d+=s.speed*dt;
    for(const obj of s.objects) {
      if(obj.done) continue;
      if(obj.type==='car') obj.d+=16*dt;
      const delta=obj.d-s.d;
      if(delta< -4) {obj.done=true;if(obj.type==='car')s.passed++;continue}
      if(Math.abs(delta)>3.8||Math.abs(s.x-obj.x)>.28) continue;
      obj.done=true;
      if(obj.type==='boost') {s.boost=2.4;s.tone(760,.25)}
      else if(!s.hit){s.speed*=.32;s.time+=1;s.hit=1;s.boost=0;s.tone(85,.24)}
    }
    if(s.d>=s.length) return {stars:s.time<s.length/60?3:s.time<s.length/54?2:1,score:+s.time.toFixed(2)};
    if(s.time>=s.limit) return {stars:0,message:'Noch '+Math.ceil(s.length-s.d)+' m. Nimm die türkisen Turbofelder und bleib auf der Straße.'};
  }

  function draw(c,s,w,h) {
    const [sky,dusk,sun,ridge,ground]=palettes[s.i];
    const horizon=h*.34, base=h*.86;
    const road=Math.min(w*.49,h*.88);
    const curve=bend(s,s.d)*Math.min(w*.24,road*.5);
    const center=t=>w/2+curve*(1-t)**2-s.x*t*Math.max(0,road-w*.37);
    const half=t=>road*(.055+.945*t);
    const Y=t=>horizon+(base-horizon)*t;
    const project=d=>(1-d/410)/(1+d/36);
    function poly(color,...xy) {
      c.fillStyle=color;c.beginPath();c.moveTo(xy[0],xy[1]);
      for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
      c.closePath();c.fill();
    }
    function rect(color,x,y,a,b){c.fillStyle=color;c.fillRect(x,y,a,b)}
    function circle(color,x,y,r){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()}
    const grad=c.createLinearGradient(0,0,0,horizon);
    grad.addColorStop(0,sky);grad.addColorStop(.63,dusk);grad.addColorStop(1,sun);
    rect(grad,0,0,w,horizon+2);
    const r=Math.min(w*.14,h*.125),sx=w*.68-curve*.22,sy=horizon*.68;
    const glow=c.createRadialGradient(sx,sy,r*.7,sx,sy,r*2.6);
    glow.addColorStop(0,sun+'9a');glow.addColorStop(1,sun+'00');
    rect(glow,0,0,w,horizon);
    circle('#fff3bc',sx,sy,r);
    for(let k=0;k<6;k++)rect(dusk,sx-r,sy+r*k*.16,2*r,1+r*k*.012);
    for(let j=0;j<2;j++) {
      c.beginPath();c.moveTo(0,horizon+2);
      for(let x=0;x<w+22;x+=18) {
        const a=(x+curve*(.35+j*.21))/h;
        c.lineTo(x,horizon-h*(.11-.052*j+.043*Math.sin(a*12+j)+.024*Math.sin(a*33)+.015*Math.sin(a*57+j)));
      }
      c.lineTo(w,horizon+2);c.fillStyle=j?ground:ridge;c.fill();
    }
    if (s.i===2 || s.i===5) {
      for(let j=-1;j<48;j++){
        const a=w/44,x=j*a-curve*.05,y=horizon*(.54+.4*Math.abs(Math.sin(j*19)));
        rect('#161734',x,y,a+1,horizon-y);
        for(let k=0;k<8;k++) if(y+k*10<horizon-6)rect(k%3?dusk:sun,x+3,y+k*10+4,a*.38,3);
      }
    }
    rect(ground,0,horizon,w,h-horizon);
    for(let n=0;n<62;n++) {
      const t=n/46,u=(n+1)/46;
      const x=center(t),xx=center(u),a=half(t),b=half(u),y=Y(t),yy=Y(u)+1;
      const dist=36*(1-t)/(t+36/410);
      const stripe=Math.floor((dist+s.d)/6)%2===0;
      const strip=(lo,hi,color)=>poly(color,x+lo*a,y,x+hi*a,y,xx+hi*b,yy,xx+lo*b,yy);
      strip(-1.09,1.09,stripe?'#ff6485':'#fff4cd');
      strip(-1,1,stripe?'#38364b':'#353349');
      for(const side of [-1,1]){
        strip(side*.97,side*.99,'#ffecdb');
        if(stripe) strip(side*.308,side*.335,'#fdf1e6');
      }
    }
    function palm(x,y,size,side){
      c.save();c.translate(x,y);c.scale(side*size,size);
      poly('#231837',-.032,0,.03,0,.12,-.88,.085,-.89);
      c.translate(.1,-.87);
      for(let j=0;j<7;j++){
        c.save();c.rotate(j*.91);
        poly('#201732',0,0,.13,-.08,.29,-.06,.42,.05,.22,.005,.14,.026);
        c.restore();
      }
      c.restore();
    }
    for(let j=12;j>=0;j--){
      const t=project(j*31+30-s.d%31);
      for(const side of [-1,1]){
        const x=center(t)+side*half(t)*1.24;
        const size=h*(.03+.62*t);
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
      c.save();c.translate(x,y);c.scale(size,size);
      poly('#0b0c20aa',-.6,.03,.6,.03,.44,-.3,-.44,-.3);
      for(const a of [-.47,.31])rect('#11101e',a,-.25,.16,.25);
      poly(color,-.5,-.11,-.52,-.35,-.4,-.44,-.29,-.65,.29,-.65,.4,-.44,.52,-.35,.5,-.11);
      poly('#141832',-.35,-.43,-.26,-.61,.26,-.61,.35,-.43);
      poly('#605375',-.34,-.44,-.26,-.6,.15,-.6,-.12,-.44);
      rect('#19172b',-.47,-.33,.94,.13);
      rect('#2b2239',-.38,-.16,.76,.08);
      for(const side of [-1,1]){
        rect('#ff3d61',side*.43,-.31,-side*.29,.065);
        rect('#ffe5a7',side*.42,-.305,-side*.21,.025);
        if(hero && s.boost) poly('#61fffb',side*.34,-.12,side*.19,-.12,side*.27,.26+.1*Math.sin(s.time*40));
      }
      rect('#fff6de',-.105,-.24,.21,.076);
      rect('#ffffff77',-.37,-.4,.74,.025);
      if(hero)rect('#13162b',-.5,-.46,1,.04);
      c.restore();
    }
    const ahead=s.objects.filter(o=>!o.done&&o.d>=s.d-4&&o.d-s.d<400&&o.d<s.length).sort((a,b)=>b.d-a.d);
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
    car(center(1)+s.x*road,base,road*.36,s.car.paint,true);
    if(s.hit>.7)rect('#ff424232',0,0,w,h);
    rect('#ffffff44',0,h-6,w,6);rect('#75fdea',0,h-6,w*s.d/s.length,6);
    if(s.time>0){
      c.fillStyle='#fff';c.font='bold 15px system-ui';c.textAlign='center';
      c.fillText(s.hit?'Kontakt · +1 s':s.boost?'TURBO':Math.abs(s.x)>.93?'Zurück auf die Straße':Math.round(s.speed*3.6)+' km/h',w/2,h-18);
    }
  }
  return {name:'Sunset Sprint',levels,cars,create,step,input,key,draw,
    guide:s=>s.length+' m in '+s.limit+' s. Zum Lenken links oder rechts halten oder wischen. Weiche Autos aus und sammle türkise Turbofelder. Gas geht automatisch. Kontakt kostet 1 s.',
    format:t=>t.toFixed(2).replace('.',',')+' s',
    stats:s=>Math.max(0,s.limit-s.time).toFixed(1)+' s   ·   '+Math.max(0,Math.ceil(s.length-s.d))+' m   ·   '+s.passed+' überholt',
    cover(c){const s=create(0);s.objects=[{x:-.64,d:28,type:'car',paint:0},{x:.64,d:60,type:'car',paint:1},{x:0,d:61,type:'boost'}];draw(c,s,840,460)}
  };
})();

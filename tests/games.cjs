// Run with node tests/games.cjs. No browser, packages or build step needed.
const assert=require('node:assert/strict');
global.window={};
require('../drive.js');
require('../golf.js');
const golf=window.LagoonGolf, drive=window.SunsetSprint;
const silent=()=>{};
const dt=1/120;

function putt(state,x,y) {
  golf.input(state,'down',0,0,600,870);
  golf.input(state,'up',x,y,600,870);
  for(let tick=0;tick<1200;tick++){
    const result=golf.step(state,dt);
    if(result)return result;
    if(!state.vx&&!state.vy&&!state.sunk)return null;
  }
  assert.fail('Ball did not settle on '+golf.levels[state.i]);
}

const easy=golf.create(0,silent);
putt(easy,0,-80);
assert.ok(easy.time>1.5&&easy.time<1.6);
assert.ok(698-easy.y>225&&698-easy.y<235);
const bunker=golf.create(0,silent);
bunker.sand=[[200,400,200,350]];
putt(bunker,0,-80);
assert.ok(698-bunker.y<45);

// Reference gestures in portrait course coordinates. Start each shot at rest.
const gestures=[
  [[0.0, -165.1887]],
  [[140.1507, -43.2308], [-17.2893, -159.0631]],
  [[-91.4452, 114.6686], [148.723, 101.3976]],
  [[-146.6667, 0.0], [170.756, 116.4195]],
  [[-6.1445, -81.9923], [-170.756, -116.4195]],
  [[57.7778, 100.074], [40.0538, -175.487]],
  [[75.4949, -153.178]],
  [[90.0, -155.8846]],
  [[60.2732, 55.9253], [112.2282, 140.7297]],
  [[-132.1421, -63.6363]],
  [[40.0538, -175.487], [45.9877, 201.4851]],
  [[128.8546, -161.5785]],
];
assert.equal(gestures.length,golf.chapters[0].count);
assert.equal(golf.levels.length,112);
assert.equal(new Set(golf.levels).size,112);
for(const [i,shots] of gestures.entries()){
  const s=golf.create(i,silent);
  let result;
  for(const [x,y] of shots)result=putt(s,x,y);
  assert.equal(result?.stars,3,golf.levels[i]);
  assert.equal(result.score,shots.length);
}

// Each fixture is a sequence of [wait in ticks, horizontal drag, vertical drag].
const paths=require('./golf-paths.json');
assert.equal(paths.length,100);
for(const [n,path] of paths.entries()){
  const i=n+gestures.length,s=golf.create(i,silent);
  assert.equal(s.number,i-s.chapter.start+1);
  let result;
  for(const [wait,dx,dy] of path){
    for(let t=0;t<wait;t++)golf.step(s,dt);
    result=putt(s,dx,dy);
  }
  assert.equal(result?.stars,3,golf.levels[i]);
  assert.equal(s.collected,(1<<s.gems.length)-1);
}

for(const [i,name] of drive.levels.entries()){
  const s=drive.create(i,silent);
  let result;
  for(let tick=0;!result&&tick<12000;tick++){
    const close=s.objects.filter(o=>!o.done&&o.type==='car'&&o.d>s.d-4&&o.d<s.d+52);
    s.target=[0,-.64,.64].find(lane=>!close.some(o=>o.x===lane))??0;
    result=drive.step(s,dt);
  }
  assert.ok(result?.stars>0,name);
  assert.ok(result.trace.length>=2*Math.floor(s.length/10));
  assert.ok(result.trace.every(Number.isFinite));
}
console.log('Roll distance, sand, 112 golf courses and 6 races passed.');

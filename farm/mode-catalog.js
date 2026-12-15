export const MODES = [
 {id:'farm',name:'FARM',status:'Spielbereit',color:'#64c36a',dark:'#12361f',theme:'#235d32',image:'./assets/menu/farm-1080.jpg',video:'./assets/menu/farm-1080p30.mp4',hero:'./assets/menu/farm-hero.png',available:true,music:'./assets/music.mp3',musicVol:.35},
 {id:'dorf',name:'DORF',status:'Im Aufbau',color:'#f4d05a',dark:'#43340f',theme:'#a8811b',image:'./assets/menu/dorf-1080.jpg',video:'./assets/menu/dorf-1080p30.mp4',hero:'./assets/menu/dorf-hero.png',available:true,music:'./assets/music.mp3',musicVol:.35},
 {id:'stadt',name:'STADT',status:'Später',color:'#6aafff',dark:'#102944',theme:'#214e87',image:'./assets/menu/stadt.svg',available:false},
 {id:'grossstadt',name:'GROSSSTADT',status:'Später',color:'#e3e9f3',dark:'#202b39',theme:'#657487',image:'./assets/menu/grossstadt.svg',available:false,sparkle:'silver'},
 {id:'metropole',name:'METROPOLE',status:'Später',color:'#f5d076',dark:'#33230c',theme:'#936b22',image:'./assets/menu/metropole.svg',available:false,sparkle:'gold'},
 {id:'action',name:'ACTION',status:'Quarantäne · Horror-Labyrinth',color:'#bc7aff',dark:'#10051e',theme:'#541a97',image:'./assets/menu/action-dark.svg',hero:'./assets/menu/action-hero.png?v=vex',available:true,music:'./assets/action/trap.mp3',musicVol:.3},
];
export const ROSTERS = {
 farm:[['Hero_Farmwoman_Alma','Alma','Farmfrau','Strohhut · Beerenrot'],['Hero_Farmwoman_Nora','Nora','Farmfrau','Halstuch · Türkis'],['Hero_Farmer_Finn','Finn','Farmer','Kappe · Kornblumenblau'],['Hero_Farmer_Oskar','Oskar','Farmer','Strohhut · Ockergelb']],
 dorf:[['Hero_Dorf_Mila','Mila','Cafébesitzerin','Kupferhaar · Rosenholz'],['Hero_Dorf_Juna','Juna','Floristin','Dunkle Zöpfe · Lavendel'],['Hero_Dorf_Emil','Emil','Lieferant','Baskenmütze · Salbei'],['Hero_Dorf_Theo','Theo','Gastgeber','Silberhaar · Nachtblau']],
 stadt:[['Hero_Stadt_Lea','Lea','Gründerin','Kurzer Zopf · Koralle'],['Hero_Stadt_Aylin','Aylin','Gestalterin','Dunkles Haar · Himmelblau'],['Hero_Stadt_Ben','Ben','Tüftler','Kappe · Senfgelb'],['Hero_Stadt_Noah','Noah','Entdecker','Locken · Petrol']],
 grossstadt:[['Hero_Grossstadt_Lina','Lina','Architektin','Aubergine · Kupferhaar'],['Hero_Grossstadt_Zoe','Zoé','Künstlerin','Türkis · Dunkles Haar'],['Hero_Grossstadt_Luis','Luis','Planer','Granitgrau · Mütze'],['Hero_Grossstadt_Aron','Aron','Unternehmer','Weinrot · Silberhaar']],
 metropole:[['Hero_Metropole_Ella','Ella','Visionärin','Creme · Kastanienhaar'],['Hero_Metropole_Mina','Mina','Ingenieurin','Indigo · Schwarzes Haar'],['Hero_Metropole_Leon','Leon','Erfinder','Bernstein · Kappe'],['Hero_Metropole_Malik','Malik','Stratege','Smaragd · Dunkles Haar']],
 action:[['Hero_Action_Vex','Vex','Nachtsicht-Agent','Spezialanzug · Nachtsicht','male'],['Hero_Action_Ruby','Ruby','Scout','Rote Jacke · Kupferzopf','female'],['Hero_Action_Kira','Kira','Rangerin','Violett · Dunkles Haar','female'],['Hero_Action_Jax','Jax','Wächter','Olive · Einsatzkappe','male'],['Hero_Action_Levi','Levi','Schütze','Blaugrau · Silberhaar','male']],
};
for (const [mode,rows] of Object.entries(ROSTERS)) ROSTERS[mode]=rows.map(([id,name,role,detail,gender],i)=>({id,name,role,detail,gender:gender||(i<2?'female':'male')}));
export const ALL_HEROES=Object.values(ROSTERS).flat();

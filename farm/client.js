/**
 * Kürbiskuchen-Farm — client.
 * Three.js world + real-time farm simulation in the browser.
 * The server room (src/logic.js) stores the save game per player.
 */
import * as THREE from "three";
import { HEROES, heroHeight, updateAlmaMotion, visualPack, loadVisualPack, cloneVisual, animateVisual, createPortraits, combatBurst, updateCombatBursts, addPathLight, updatePathLights } from "./visual-refresh.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

import { MODES, ROSTERS } from './mode-catalog.js';
import { createWorldMenu } from './world-menu.js';
import { createMenuMusic } from './menu-music.js';
import { startAction } from './action-game.js';
const ACTIVE_MODE = new URLSearchParams(location.search).get('mode') === 'dorf' ? 'dorf' : 'farm';
let worldMenu = null, arcadeGame = null;
/* ============================== config ============================== */
const CFG = {
  speed: 5.4,
  capPumpkin: 6,
  capPie: 6,
  helperCap: 8,
  sellerCap: 12,
  levelMax: 10,
  grindTimeTurbo: 0.5,
  pieValue: 12,
  coffeeValue: 20,
  brewTime: 5,
  grindTime: 1.2,
  coffeeGrow: 8,
  cupMax: 12,
  millMax: 12,
  growTime: 6.5,
  bakeTime: 2.4,
  bakeTimeTurbo: 1.1,
  ovenMax: 12,
  trayMax: 12,
  counterMax: 18,
  queueMax: 14,
  queueMin: 2,
};
const VX = 400; // chapter 3 village lies far east of the farm
const VBOUNDS = { x0: VX - 62, x1: VX + 62, z0: -30, z1: 30 };
const UPGRADES = [
  { id: "chute", name: "Kürbis-Rutsche", cost: 60, x: -2.9, z: -4.4, requires: null },
  { id: "helper", name: "Helfer einstellen", cost: 150, x: 4.4, z: 3.6, requires: "chute" },
  { id: "field2", name: "Neues Feld", cost: 250, x: -8, z: 2.1, requires: "helper" },
  { id: "oven2", name: "Zweiter Ofen", cost: 350, x: 1.5, z: 8.6, requires: "field2" },
  { id: "helper2", name: "Zweiter Helfer", cost: 450, x: 4.4, z: 3.6, requires: "oven2" },
  { id: "seller", name: "Verkäufer einstellen", cost: 600, x: 9.6, z: -6.2, requires: "helper2" },
  { id: "seller2", name: "Verkäufer 2", cost: 600, x: 5.8, z: 7.0, requires: "seller" },
  { id: "oven", name: "Turbo-Öfen", cost: 800, x: 5.4, z: -8.6, requires: "seller2" },
  { id: "shop2", name: "Shop Lv 2: Coffee Truck", cost: 1200, x: 7.6, z: 4.0, requires: "oven" },
  { id: "tent", name: "Krankenzelt", cost: 300, x: -3.4, z: -9.0, requires: "helper" },
  { id: "coffeeHelper", name: "Kaffee-Helfer", cost: 1500, x: -15.8, z: -3.0, requires: "shop2", cond: () => save.level >= 8 && BASE_IDS.every((k) => save.owned[k]) },
  { id: "millTurbo", name: "Turbo-Mühle", cost: 1800, x: -23.8, z: 5.2, requires: "coffeeHelper" },
  { id: "coffeeSeller", name: "Kaffee-Verkäufer", cost: 2000, x: -16.0, z: 6.2, requires: "millTurbo" },
  { id: "cafe", name: "☕ Kaffeehaus", cost: 5000, x: 12.0, z: 4.6, requires: null, cond: () => ch2() },
  { id: "barista", name: "Barista-Station", cost: 3000, x: 7.6, z: 4.0, requires: null, cond: () => ch2() },
  { id: "chainsaw", name: "🪚 Kettensäge", cost: 2500, x: 18.5, z: -5.0, requires: null, cond: () => ch2() },
  { id: "seating", name: "Sitzbereich", cost: 60, cur: "wood", x: 9.6, z: 6.6, requires: "cafe", cond: () => ch2() && save.owned.chainsaw },
  { id: "coffee2", name: "Farm vergrößern", cost: 120, cur: "wood", x: -16.0, z: 12.0, requires: "chainsaw", cond: () => ch2() },
  { id: "clinic", name: "Krankenpraxis", cost: 80, cur: "wood", x: -1.2, z: -9.2, requires: "tent", cond: () => ch2() && save.owned.chainsaw },
  { id: "houses", name: "Mitarbeiterhäuser", cost: 150, cur: "wood", x: 0, z: 16.5, requires: "chainsaw", cond: () => ch2() },
  { id: "bunny", name: "🐰 Hasenhaus", cost: 100, cur: "wood", x: 8.5, z: 16.8, requires: "chainsaw", cond: () => ch2() },
  { id: "millAuto", name: "⚙️ Automatisierte Mühle", cost: 4000, x: -23.8, z: 5.2, requires: "millTurbo", cond: () => ch2() },
  { id: "cart", name: "🛒 Wagen für Kaffee-Verkäufer", cost: 3500, x: -18.4, z: 9.6, requires: "coffeeSeller", cond: () => ch2() },
  { id: "forge", name: "⚒️ Schmiede", cost: 3000, x: -11.4, z: 15.4, requires: null, cond: () => ch2() && L(16) },
  { id: "bakery", name: "🍞 Backstube", cost: 5000, x: 16.5, z: 10.8, requires: null, cond: () => ch2() && L(16) },
  { id: "wheat", name: "🌾 Weizenplantage", cost: 2000, x: 12.6, z: 17.2, requires: null, cond: () => ch2() && L(16) },
  { id: "sugar", name: "🎋 Zuckerplantage", cost: 2000, x: 21.4, z: 17.2, requires: null, cond: () => ch2() && L(16) },
  { id: "well", name: "💧 Wasserquelle", cost: 1500, x: 21.0, z: 11.6, requires: null, cond: () => ch2() && L(16) },
  { id: "tractor", name: "🚜 Traktor-Helfer", cost: 6000, x: 14.0, z: 11.2, requires: "bakery", cond: () => ch2() && L(17) && save.owned.forge && save.owned.wheat && save.owned.sugar && save.owned.well },
  { id: "bank", name: "🏦 Bank", cost: 15000, wood2: 150, x: 19.4, z: 3.0, requires: null, cond: () => !!save.bankPapers },
  { id: "vanBig", name: "🚐 Größerer Lieferwagen", cost: 6000, x: VX - 2, z: -8.5, requires: null, village: true, cond: () => !!world.village },
  { id: "terrace", name: "🌿 Terrasse (+6 Plätze)", cost: 5000, x: VX - 24, z: -4.5, requires: null, village: true, cond: () => !!world.village },
  { id: "vStaff", name: "👩‍🍳 Café-Bedienung", cost: 8000, x: VX - 17, z: -6.6, requires: null, village: true, cond: () => !!world.village && L(21) },
  { id: "vCourier", name: "🚚 Lieferservice", cost: 18000, x: VX + 35, z: 6.8, requires: null, village: true, cond: () => !!world.village && L(24) },
  { id: "vPlaza", name: "🌳 Dorfplatz mit Brunnen", cost: 25000, x: VX - 11, z: 6.8, requires: null, village: true, cond: () => !!world.village && L(25) },
  { id: "vPension", name: "🏨 Pension Sonnenblick", cost: 40000, x: VX + 4, z: 6.8, requires: null, village: true, cond: () => !!world.village && L(29) },
  { id: "vIce", name: "🍦 Eisdiele", cost: 55000, x: VX + 4, z: -6.8, requires: null, village: true, cond: () => !!world.village && L(32) },
  { id: "vTownhall", name: "🏛️ Rathaus", cost: 90000, x: VX + 34, z: -6.8, requires: null, village: true, cond: () => !!world.village && L(36) },
  { id: "coffeeV2", name: "☕ Kaffeemaschine v2", cost: 2500, x: 11.6, z: -5.9, requires: "shop2", cond: () => save.level >= 9 },
  { id: "coffeeHelper2", name: "Kaffee-Helfer 2", cost: 2000, x: -15.6, z: 15.5, requires: "coffee2", cond: () => ch2() },
];
const UP_IDS = UPGRADES.map((u) => u.id);
const BASE_IDS = ["chute", "helper", "field2", "oven2", "helper2", "seller", "seller2", "oven", "shop2", "tent"];
const MAX_LEVEL = 40; // highest level that exists (load must never clamp below this) – Lv 21-40 = Dorf (Kapitel 3)
const levelCap = () => (save.chapter >= 3 ? 40 : save.level >= 10 && save.chapter >= 2 ? 20 : save.owned.coffeeSeller ? 10 : 8);
const ch2 = () => save.chapter >= 2;
const WS = () => (save.owned.houses ? 1.25 : 1); // worker houses buff
const ovenMax = () => (ch2() ? 24 : CFG.ovenMax);
const trayMax = () => (ch2() ? 24 : CFG.trayMax);
const brewTime = () => (counter.cafe ? 0 : (save.owned.barista ? 2.5 : CFG.brewTime) / (save.owned.coffeeV2 ? 1.5 : 1)); // v2: +50 % throughput
// coffee seller load: cart triples it, coffee machine v2 doubles it
const sellerCap = () => (save.owned.cart ? 36 : 12) * (save.owned.coffeeV2 ? 2 : 1);
function applySellerCap() { const s = coffeeWorkers.find((w) => w.kind === "coffeeSeller"); if (s) s.carrier.cap.ground = sellerCap(); }
const cupMax = () => (save.owned.barista ? 24 : CFG.cupMax);
const groundMax = () => (save.owned.barista ? 24 : CFG.millMax);
const fieldMul = () => Math.pow(0.9, (save.fieldLv || 1) - 1);
const growTime = () => CFG.growTime * fieldMul();
const coffeeGrow = () => CFG.coffeeGrow * fieldMul();
const FIELD_MAX = 10;
const FIELD_PAD = { x: -13.2, z: 5.2 };
const grindTime = () => (save.owned.millAuto ? CFG.grindTimeTurbo / 2 : save.owned.millTurbo ? CFG.grindTimeTurbo : CFG.grindTime);
// forge upgrades: Lv 1-3 faster tree regrowth, Lv 4-5 more silver from zombies + burn barrel
const FORGE_MAX = 5;
const FORGE_PAD = { x: -8.6, z: 16.9 };
const FORGE_COST = [4000, 6000, 9000, 13000, 18000];
const FORGE_INFO = ["", "Bäume wachsen schneller nach", "Bäume wachsen noch schneller nach", "Bäume wachsen sehr schnell nach · +25 % Holz", "Zombies ×2 Silber · Tonne 5 🥈", "Zombies ×3 Silber · Tonne 10 🥈"];
const treeRegrowT = () => [75, 55, 40, 21][Math.min(3, save.forgeLv || 0)]; // Lv 3: 15 % faster than before (25 s)
// wood per felled tree: Lv 3 of the forge gives +25 % (stochastic rounding keeps it fair on average)
const woodPerTree = () => { const base = L(15) ? 6 : 3; const v = (save.forgeLv || 0) >= 3 ? base * 1.25 : base; return Math.floor(v) + (Math.random() < v - Math.floor(v) ? 1 : 0); };
const zombieMul = () => ((save.forgeLv || 0) >= 5 ? 3 : (save.forgeLv || 0) >= 4 ? 2 : 1);
const barrelSilver = () => ((save.forgeLv || 0) >= 5 ? 10 : (save.forgeLv || 0) >= 4 ? 5 : L(19) ? 2 : 1);
const fieldCost = (lv) => Math.round((400 * Math.pow(1.3, lv - 1)) / 10) * 10;
const WAGE = 60, MACHINE = 15, TAX = 0.1;
const BOUNDS = { x0: -13, x1: 15, z0: -11.5, z1: 13 };
const LEVEL_PAD = { x: 7.0, z: -6.4 };
const LV_COST = { 10: 3000, 11: 3500, 12: 4000, 13: 5000, 14: 6000, 15: 7500, 16: 9000, 17: 11000, 18: 13000 };
const levelCost = (lv) => (lv >= 20 ? Math.round((14000 * Math.pow(1.13, lv - 20)) / 500) * 500 : 0) || LV_COST[lv] || Math.round((80 * Math.pow(1.6, lv - 1)) / 10) * 10;
const PERKS = { 11: "❤️ +1 Leben in der Nacht", 12: "🔥 Verbrennungstonne", 13: "🏹 Hase mit Pfeil & Bogen", 14: "💀 Größerer Tank, doppelte Belohnung", 15: "🪚 Besseres Sägeblatt", 16: "🏗️ Neue Gebäude", 17: "🚜 Traktor-Helfer", 18: "🍞 Quest: Neue Zeit", 19: "🥈 Doppeltes Silber", 20: "🏦 Bankpapiere" , 21: "☕ Dorf-Kaffee +50 %", 22: "🥨 Brezeln im Großhandel", 23: "🚐 Lieferwagen +20 % Tempo", 24: "🚚 Lieferservice", 25: "🌳 Dorfplatz mit Brunnen", 26: "💰 Dorfkasse 150.000", 27: "🍰 Torten im Großhandel", 28: "🚐 Lieferwagen +30 Plätze", 29: "🏨 Pension", 30: "⭐ Alle Dorfpreise +15 %", 31: "👥 +25 % Gäste", 32: "🍦 Eisdiele", 33: "🍦 Eis im Großhandel", 34: "🚚 Bonus-Truck kommt öfter", 35: "💰 Tresor 400.000", 36: "🏛️ Rathaus", 37: "⚡ Schnellere Bedienung", 38: "🚚 Lieferservice doppelt", 39: "🎪 Quest: Großes Dorffest", 40: "🏆 Dorf-Meister" };
const maxHp = () => (save.level >= 11 ? 6 : 5);
const goldCap = () => (save.chapter >= 3 && save.level >= 35 ? 400000 : save.chapter >= 3 && save.level >= 26 ? 150000 : save.owned.bank ? 50000 : 25000);
const L = (n) => save.level >= n;
const saleMul = () => (L(5) ? 1.5 : 1);   // Lv 5: +50 % per sale
const custMul = () => (L(5) ? 1.2 : 1);   // Lv 5: +20 % customer throughput
// ---------- Kapitel 3 · Dorf (Level 20 – 40) ----------
const VPROD = {
  croissant: { name: "Croissant", icon: "🥐", buy: 6, sell: 20, lv: 20, col: 0, sold: "vSoldC" },
  brezel: { name: "Brezel", icon: "🥨", buy: 8, sell: 26, lv: 22, col: 1, sold: "vSoldB" },
  torte: { name: "Torte", icon: "🍰", buy: 18, sell: 50, lv: 27, col: 2, sold: "vSoldT" },
  eis: { name: "Eis", icon: "🍦", buy: 12, sell: 35, lv: 33, need: "vIce", col: 3, sold: "vSoldE" },
};
const VKEYS = Object.keys(VPROD);
const vOpen = (k) => save.level >= VPROD[k].lv && (!VPROD[k].need || !!save.owned[VPROD[k].need]);
const vPriceMul = () => (L(30) ? 1.15 : 1) * (save.owned.vTownhall ? 1.25 : 1);
const vCoffee = () => Math.round(12 * (L(21) ? 1.5 : 1) * vPriceMul());
const vCustMul = () => (L(31) ? 1.25 : 1) * (save.owned.vPlaza ? 1.2 : 1);
const vServeT = () => 0.35 * (save.owned.vStaff ? 0.5 : 1) * (L(37) ? 0.7 : 1);
const vanCap = () => (save.owned.vanBig ? 60 : 30) + (L(28) ? 30 : 0);
const vanSpeedMul = () => (L(23) ? 1.2 : 1);
const VSTOCK_MAX = 90;
// quests that must be finished before the next village level can be bought
const VQUEST = {
  24: [{ key: "vSoldC", n: 400, label: "🥐 Croissants verkaufen / liefern" }],
  29: [{ key: "vSoldB", n: 200, label: "🥨 Brezeln verkaufen / liefern" }],
  34: [{ key: "vSoldT", n: 150, label: "🍰 Torten verkaufen / liefern" }],
  39: [{ key: "vSoldE", n: 150, label: "🍦 Eis verkaufen / liefern" }, { key: "vTrucks", n: 3, label: "🚚 Bonus-Trucks im Dorf beliefern" }],
};
const VQUEST_NAME = { 24: "Dorfplatz-Spende", 29: "Besuch vom Bürgermeister", 34: "Tortenfestival", 39: "Großes Dorffest" };
const vQuestDone = (lv) => !VQUEST[lv] || VQUEST[lv].every((q) => (save[q.key] || 0) >= q.n);
const capForLevel = (lv) => Math.min(24, 6 + 2 * (lv - 1));

/* ============================== net / save ============================== */
function makePlayerId() {
  const key = "hf:game:playerId";
  let id = null;
  try { id = localStorage.getItem(key); } catch {}
  if (!id || !/^[A-Za-z0-9_-]{4,40}$/.test(id)) {
    id = Math.random().toString(36).slice(2, 10);
    try { localStorage.setItem(key, id); } catch {}
  }
  return id;
}
const PID = makePlayerId();
const SLOTS_KEY = ACTIVE_MODE === 'dorf' ? 'hf:village:slots:v1' : 'hf:pumpkin:slots';
const CUR_KEY = ACTIVE_MODE === 'dorf' ? 'hf:village:currentSlot:v1' : 'hf:pumpkin:currentSlot';
let slotId = 1;
try { slotId = Math.max(1, parseInt(localStorage.getItem(CUR_KEY) || "1", 10) || 1); } catch {}
const roomHint = new URLSearchParams(location.search).get('room');
const ROOM = ACTIVE_MODE === 'dorf' ? 'dorf-' + PID + (slotId === 1 ? '' : '-s' + slotId) : (roomHint || (slotId === 1 ? 'farm-' + PID : 'farm-' + PID + '-s' + slotId));
let socket = null;
let retry = 0;
let serverChecked = false;
let pendingServerSave = null;
let worldReady = false;

function connect() {
  if (!location.hostname.endsWith("higgsfield.app")) return;
  const proto = location.protocol === "https:" ? "wss:" : "ws:";
  try {
    socket = new WebSocket(`${proto}//${location.host}/ws/${encodeURIComponent(ROOM)}`);
  } catch {
    return;
  }
  socket.addEventListener("open", () => {
    retry = 0;
    send({ type: "join", playerId: PID });
  });
  socket.addEventListener("message", (e) => {
    if (e.data === "__pong") return;
    let m;
    try { m = JSON.parse(e.data); } catch { return; }
    if (m.type === "state" && !serverChecked) {
      serverChecked = true;
      const s = m.view && m.view.save;
      if (ACTIVE_MODE === "farm") preserveLegacyVillage(s);
      if (s && s.rev > save.rev) {
        if (worldReady) applySave(s);
        else pendingServerSave = s;
      }
    }
  });
  socket.addEventListener("close", () => {
    retry = Math.min(retry + 1, 6);
    setTimeout(connect, 500 * 2 ** (retry - 1));
  });
}
function send(m) {
  if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(m));
}
setInterval(() => {
  if (socket && socket.readyState === WebSocket.OPEN) socket.send("__ping");
}, 30000);

const save = { vSoldC: 0, vSoldB: 0, vSoldT: 0, vSoldE: 0, vTrucks: 0, burnCount: 0, questBread: 0, bankPapers: 0, wood: 0, fieldLv: 1, fieldPaid: 0, forgeLv: 0, forgePaid: 0, dayRevenue: 0, levelPaidS: 0, chapter: 1, money: 0, sold: 0, rev: 0, level: 1, levelPaid: 0, silver: 0, dayT: 0, nights: 0, owned: {}, paid: {} };
for (const k of UP_IDS) { save.owned[k] = false; save.paid[k] = 0; }
let dirty = false;
const SAVE_KEY = ACTIVE_MODE === 'dorf' ? 'hf:village:save:v1:s' + slotId : (slotId === 1 ? 'hf:pumpkin:save:v1' : 'hf:pumpkin:save:v1:s' + slotId);
// Keep legacy village progress before Farm becomes its own entry. A newer cloud
// legacy snapshot may refresh an untouched migration, never a played Dorf save.
function preserveLegacyVillage(oldSave){
 if(!oldSave || oldSave.chapter<3)return;
 try{
  const key='hf:village:save:v1:s1';const existing=JSON.parse(localStorage.getItem(key)||'null');
  const sourceRev=+localStorage.getItem('hf:village:migrationSourceRev:v1')||0;
  if(!existing || (existing.rev===0 && (oldSave.rev||0)>sourceRev)){
   localStorage.setItem(key,JSON.stringify({...oldSave,rev:0}));
   localStorage.setItem('hf:village:migrated:v1','1');
   localStorage.setItem('hf:village:migrationSourceRev:v1',String(oldSave.rev||0));
  }
 }catch{}
}
try{
 const oldSlot=Math.max(1,parseInt(localStorage.getItem('hf:pumpkin:currentSlot')||'1',10)||1);
 preserveLegacyVillage(JSON.parse(localStorage.getItem(oldSlot===1?'hf:pumpkin:save:v1':'hf:pumpkin:save:v1:s'+oldSlot)||'null'));
}catch{}
function readSlots() {
  try {
    const a = JSON.parse(localStorage.getItem(SLOTS_KEY) || "[]");
    if (Array.isArray(a)) return a;
  } catch {}
  return [];
}
function writeSlotMeta() {
  const a = readSlots();
  let e = a.find((x) => x.id === slotId);
  if (!e) { e = { id: slotId }; a.push(e); }
  Object.assign(e, { money: Math.floor(save.money), silver: Math.floor(save.silver || 0), sold: save.sold, level: save.level, shop2: !!save.owned.shop2, updated: Date.now() });
  try { localStorage.setItem(SLOTS_KEY, JSON.stringify(a)); } catch {}
}
function loadLocal() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) || "null");
    if (s && typeof s.money === "number") return s;
  } catch {}
  return null;
}
function applySave(s) {
  save.money = Math.max(0, +s.money || 0);
  save.sold = Math.max(0, s.sold | 0);
  save.rev = s.rev | 0;
  save.level = Math.min(MAX_LEVEL, Math.max(1, s.level | 0 || 1));
  save.levelPaidS = Math.max(0, +s.levelPaidS || 0);
  save.chapter = ACTIVE_MODE === 'dorf' ? 3 : Math.min(2,s.chapter | 0 || 1);
  save.wood = Math.max(0, s.wood | 0);
  save.burnCount = Math.max(0, s.burnCount | 0);
  save.questBread = Math.max(0, s.questBread | 0);
  for (const k of ["vSoldC", "vSoldB", "vSoldT", "vSoldE", "vTrucks"]) save[k] = Math.max(0, s[k] | 0);
  save.bankPapers = s.bankPapers ? 1 : 0;
  save.vDelivered = s.vDelivered ? 1 : 0;
  save.fieldLv = Math.min(FIELD_MAX, Math.max(1, s.fieldLv | 0 || 1));
  save.fieldPaid = Math.max(0, +s.fieldPaid || 0);
  save.forgeLv = Math.min(FORGE_MAX, Math.max(0, s.forgeLv | 0));
  save.forgePaid = Math.max(0, +s.forgePaid || 0);
  save.dayRevenue = Math.max(0, +s.dayRevenue || 0);
  save.levelPaid = Math.max(0, +s.levelPaid || 0);
  save.silver = Math.max(0, s.silver | 0);
  save.nights = Math.max(0, s.nights | 0);
  save.dayT = Math.max(0, +s.dayT || 0);
  if (typeof world !== "undefined") world.t = save.dayT;
  applyLevel();
  for (const k of UP_IDS) {
    save.paid[k] = Math.max(0, +(s.paid && s.paid[k]) || 0);
    if (s.owned && s.owned[k] && !save.owned[k]) own(k, true);
  }
  if (save.chapter >= 2) applyChapter2(true);
  applyPerks();
  if (ACTIVE_MODE === 'dorf') enterVillage(true);
  if (s.broken && typeof s.broken === "object") for (const st of structures) if (s.broken[st.id]) breakStructure(st, true);
  updateHud(true);
}
function persist() {
  save.rev++;
  const data = { vSoldC: save.vSoldC, vSoldB: save.vSoldB, vSoldT: save.vSoldT, vSoldE: save.vSoldE, vTrucks: save.vTrucks, money: Math.round(save.money * 100) / 100, sold: save.sold, rev: save.rev, level: save.level, levelPaid: Math.round(save.levelPaid * 100) / 100, levelPaidS: Math.round(save.levelPaidS * 100) / 100, chapter: save.chapter, wood: Math.round(save.wood * 100) / 100, burnCount: save.burnCount, questBread: save.questBread, bankPapers: save.bankPapers, vDelivered: save.vDelivered ? 1 : 0, fieldLv: save.fieldLv, fieldPaid: Math.round(save.fieldPaid), forgeLv: save.forgeLv, forgePaid: Math.round(save.forgePaid), dayRevenue: Math.round(save.dayRevenue), silver: save.silver, nights: save.nights, dayT: Math.round(Math.max(0, Math.min(save.dayT, dayLen() - 10))), broken: brokenMap(), owned: { ...save.owned }, paid: {} };
  for (const k of UP_IDS) data.paid[k] = Math.round(save.paid[k] * 100) / 100;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch {}
  writeSlotMeta();
  send({ type: "action", action: { type: "save", save: data } });
  dirty = false;
}
setInterval(() => { if (dirty && worldReady) persist(); }, 3000);
addEventListener("pagehide", () => { if (dirty && worldReady) persist(); });

/* ============================== renderer ============================== */
const canvas = document.getElementById("game");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap; // soft PCF costs ~4x the shadow lookups
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;

const scene = new THREE.Scene();
scene.background = new THREE.Color("#f6d2a0");
scene.fog = new THREE.Fog("#f6d2a0", 34, 70);
const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 90); // everything past the fog (70) is culled
const CAM_OFF = new THREE.Vector3(0, 13, 9.6);
const camFocus = new THREE.Vector3(0, 0, 0);

const hemi = new THREE.HemisphereLight("#fff3dc", "#8a6a45", 1.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight("#ffe0ad", 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 70 });
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.045;
scene.add(sun, sun.target);

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 0.8 ? 55 : 42;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize);
resize();
// ---- graphics quality (settings: Low / Medium / Ultra – fixed, no automatic switching) ----
// The 3D world can be drawn at a reduced internal resolution (perf.scale) and is then scaled up;
// text bubbles / labels (LABEL_LAYER) are always drawn afterwards at full screen sharpness.
const LABEL_LAYER = 1;
camera.layers.enable(LABEL_LAYER);
const GFX = {
  low: { scale: 0.7, shadows: false, map: 1024, pr: 1.5, samples: 2, hint: "Für ältere Geräte: keine Schatten, Welt in 70 % Auflösung." },
  medium: { scale: 0.85, shadows: true, map: 1024, pr: 1.5, samples: 4, hint: "Ausgewogen: einfache Schatten, Welt in 85 % Auflösung." },
  ultra: { scale: 1, shadows: true, map: 2048, pr: 2, samples: 4, hint: "Volle Qualität: scharfe Schatten, volle Auflösung." },
};
const perf = { scale: 1, samples: 4, quality: "medium" };
function applyGraphics(q) {
  const g = GFX[q] || GFX.medium;
  perf.quality = GFX[q] ? q : "medium";
  perf.scale = g.scale;
  if (perf.samples !== g.samples && lowRT) { lowRT.dispose(); lowRT = null; }
  perf.samples = g.samples;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, g.pr));
  if (sun.shadow.mapSize.x !== g.map) { sun.shadow.mapSize.set(g.map, g.map); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
  sun.castShadow = g.shadows;
  renderer.shadowMap.type = perf.quality === "ultra" ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  sun.shadow.radius = perf.quality === "ultra" ? 2.5 : 1;
  renderer.shadowMap.needsUpdate = true;
  resize();
  try { localStorage.setItem("farmGfx", perf.quality); } catch (e) {}
}
let lowRT = null;
const blitScene = new THREE.Scene(), blitCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const blitMat = new THREE.MeshBasicMaterial({ depthTest: false, depthWrite: false });
blitScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blitMat));
const bufSize = new THREE.Vector2();
function renderFrame() {
  if (perf.scale >= 0.999) { renderer.render(scene, camera); return; }
  renderer.getDrawingBufferSize(bufSize);
  const w = Math.max(1, Math.round(bufSize.x * perf.scale)), h = Math.max(1, Math.round(bufSize.y * perf.scale));
  if (!lowRT) {
    lowRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: perf.samples });
    blitMat.map = lowRT.texture;
  } else if (lowRT.width !== w || lowRT.height !== h) lowRT.setSize(w, h);
  // 1) world without labels into the smaller buffer
  camera.layers.disable(LABEL_LAYER);
  renderer.setRenderTarget(lowRT);
  renderer.render(scene, camera);
  renderer.setRenderTarget(null);
  // 2) scale it up onto the screen
  renderer.render(blitScene, blitCam);
  // 3) labels on top at full resolution (no shadow pass, no background)
  camera.layers.set(LABEL_LAYER);
  const ac = renderer.autoClear, su = renderer.shadowMap.autoUpdate, bg = scene.background;
  renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; scene.background = null;
  renderer.clearDepth();
  renderer.render(scene, camera);
  renderer.autoClear = ac; renderer.shadowMap.autoUpdate = su; scene.background = bg;
  camera.layers.set(0); camera.layers.enable(LABEL_LAYER);
}
{
  let q = "medium";
  try { q = localStorage.getItem("farmGfx") || "medium"; } catch (e) {}
  applyGraphics(q);
}

/* ============================== helpers ============================== */
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, flatShading: false, ...extra });
const M = {
  grass: mat("#a4b56b"), grass2: mat("#8da45f"), dirt: mat("#8b5a34"), burnt: mat("#3a2a20"), furrow: mat("#6e4325"),
  leaf: mat("#5f9a3a"), wood: mat("#c98f55"), woodDark: mat("#8a5a33"), red: mat("#c8432f"),
  white: mat("#fbf3e4"), roof: mat("#6b3a2a"), skin: mat("#f2c49b"), crust: mat("#e2a85f"),
  fill: mat("#d8701f"), cream: mat("#fff6e8"), gold: mat("#f5c542", { metalness: 0.35, roughness: 0.4 }),
  stone: mat("#b9aea0"), brick: mat("#c4593a"), dark: mat("#2b1d14"), hay: mat("#e7c25d"),
  pumpkin: mat("#f07f1f"), stem: mat("#6b8a2e"), denim: mat("#3f6fb0"), path: mat("#dcc08f"), lantern: new THREE.MeshStandardMaterial({ color: "#ffd27a", emissive: "#ffae3b", emissiveIntensity: 1.2 }),
};
function mesh(geo, m, x = 0, y = 0, z = 0) {
  const me = new THREE.Mesh(geo, m);
  me.position.set(x, y, z);
  me.castShadow = true;
  me.receiveShadow = true;
  return me;
}
// shared geometry / material caches: items are created all the time – never allocate new GPU buffers for them
const GEO_CACHE = new Map(), MAT_CACHE = new Map();
function cg(type, ...a) { const k = type + a.join(","); let g = GEO_CACHE.get(k); if (!g) { g = new THREE[type + "Geometry"](...a); GEO_CACHE.set(k, g); } return g; }
function cmat(color, extra = {}) { const k = color + JSON.stringify(extra); let m = MAT_CACHE.get(k); if (!m) { m = mat(color, extra); MAT_CACHE.set(k, m); } return m; }
// remove an object and free the canvas textures of its labels (customer orders, zombie hearts)
function removeObj(o) {
  scene.remove(o);
  o.traverse((c) => { if (c.isSprite && c.material) { if (c.material.map) c.material.map.dispose(); c.material.dispose(); } });
}
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

function normalize(obj, height) {
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = box.getSize(new THREE.Vector3());
  obj.scale.multiplyScalar(height / (size.y || 1));
  obj.updateMatrixWorld(true);
  const b2 = new THREE.Box3().setFromObject(obj);
  const c = b2.getCenter(new THREE.Vector3());
  obj.position.x -= c.x;
  obj.position.z -= c.z;
  obj.position.y -= b2.min.y;
  const g = new THREE.Group();
  g.add(obj);
  return g;
}

const COIN_RE = /(🪙|🥈)/;
let billMode = false; // village: money is shown as green bank notes
function drawBill(ctx, x, y, r) {
  const w = r * 2.3, h = r * 1.35;
  ctx.save();
  ctx.fillStyle = "#3f9d58"; ctx.strokeStyle = "#1f6b3a"; ctx.lineWidth = r * 0.14;
  const x0 = x - w / 2, y0 = y - h / 2, rr = r * 0.18; // manual rounded rect (older Safari has no roundRect)
  ctx.beginPath(); ctx.moveTo(x0 + rr, y0); ctx.arcTo(x0 + w, y0, x0 + w, y0 + h, rr); ctx.arcTo(x0 + w, y0 + h, x0, y0 + h, rr); ctx.arcTo(x0, y0 + h, x0, y0, rr); ctx.arcTo(x0, y0, x0 + w, y0, rr); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#c9f2c4";
  ctx.beginPath(); ctx.ellipse(x, y, h * 0.3, h * 0.3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = "rgba(201,242,196,0.7)"; ctx.lineWidth = r * 0.08;
  ctx.strokeRect(x - w / 2 + r * 0.22, y - h / 2 + r * 0.22, w - r * 0.44, h - r * 0.44);
  ctx.restore();
}
function drawCoin(ctx, x, y, r, silver) {
  if (billMode && !silver) { drawBill(ctx, x, y, r); return; }
  const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, silver ? "#ffffff" : "#fff3a6");
  g.addColorStop(0.55, silver ? "#c9d0d8" : "#f5c542");
  g.addColorStop(1, silver ? "#8e98a3" : "#c98a0c");
  ctx.save();
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.lineWidth = r * 0.14; ctx.strokeStyle = silver ? "#7d8792" : "#b07208"; ctx.stroke();
  ctx.beginPath(); ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
  ctx.lineWidth = r * 0.08; ctx.strokeStyle = silver ? "rgba(255,255,255,0.75)" : "rgba(255,240,180,0.85)"; ctx.stroke();
  ctx.restore();
}
function drawRich(ctx, text, cx, cy) {
  if (!COIN_RE.test(text)) { ctx.fillText(text, cx, cy); return; }
  const size = parseInt((ctx.font.match(/(\d+)px/) || [0, 50])[1], 10);
  const parts = text.split(COIN_RE).filter(Boolean);
  const cw = size * (billMode ? 1.15 : 0.85);
  const isCoin = (p) => p === "🪙" || p === "🥈";
  const widths = parts.map((p) => (isCoin(p) ? cw : ctx.measureText(p).width));
  let x = cx - widths.reduce((a, b) => a + b, 0) / 2;
  const align = ctx.textAlign;
  ctx.textAlign = "left";
  parts.forEach((p, i) => {
    if (isCoin(p)) drawCoin(ctx, x + cw / 2, cy, cw * 0.42, p === "🥈");
    else ctx.fillText(p, x, cy);
    x += widths[i];
  });
  ctx.textAlign = align;
}
function setRich(el, text) {
  el.textContent = "";
  for (const p of String(text).split(COIN_RE)) {
    if (!p) continue;
    if (p === "🪙" || p === "🥈") {
      const sp = document.createElement("span");
      sp.className = "coin" + (p === "🥈" ? " silver" : "");
      el.append(sp);
    } else el.append(p);
  }
}
const decor = [];
function makeInstanced(geo, matl, items, castShadow = false) {
  const im = new THREE.InstancedMesh(geo, matl, items.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  items.forEach((it, i) => {
    e.set(it.rx || 0, it.ry || 0, 0);
    q.setFromEuler(e);
    p.set(it.x, it.y, it.z);
    sc.set(it.sx || 1, it.sy || 1, it.sz || 1);
    m4.compose(p, q, sc);
    im.setMatrixAt(i, m4);
    if (it.color) im.setColorAt(i, it.color);
    decor.push({ im, i, x: it.x, z: it.z });
  });
  im.castShadow = castShadow;
  im.receiveShadow = true;
  im.frustumCulled = false;
  im.instanceMatrix.needsUpdate = true;
  if (im.instanceColor) im.instanceColor.needsUpdate = true;
  scene.add(im);
  return im;
}
const decoTrees = [];
// [x, z, width, depth] of everything trees must keep away from
const TREE_BLOCK = [
  [-8, -10.8, 7, 6], [-8, -3, 6.4, 7.4], [-8, 7, 6.4, 7.4], [-20.5, -3, 6.4, 7.4], [-20.5, 15.5, 6.4, 7.4],
  [13.4, 20.6, 5.6, 4], [20.6, 20.6, 5.6, 4], [1.5, -7.3, 6.5, 5.5], [1.5, 11.3, 6.5, 5.5], [-2, -5.5, 5, 2.5], [-2, 9.5, 5, 2.5],
  [11, 0, 9, 7], [14.5, 5, 6, 12], [6.9, -3.5, 2.4, 2.4], [7, -6.4, 2.4, 2.4], [-20.5, 7.5, 6, 6], [-3.4, -10.6, 4, 4],
  [-11.6, -7.4, 3.5, 2.5], [12.2, -9.4, 5.5, 4.5], [12.5, 7.5, 5.5, 5.5], [16.5, 14.4, 6, 7], [21, 13.4, 3.5, 4.5],
  [22.6, 3, 6.5, 5.5], [-11.4, 18.2, 5, 4.5], [0, 19.8, 16, 4.5], [8.5, 19.6, 3.5, 3.5],
  [0, -4.2, 10, 1.6], [5, 5.4, 1.6, 21], [-9.5, 1.6, 30, 1.6], [15.5, -4.2, 22, 1.6], [26, 6.4, 1.6, 22], [-1.5, 15, 29, 1.6],
  [17.5, 0, 4, 22], // customer walkway east of the stand
  // village
  [388, -14, 20, 15], [446, 14, 13, 10], [400, 0, 128, 7], [422, 0, 8, 60],
];
const TREE_GAP = 1.8;
function treeAllowed(x, z, gap = TREE_GAP) {
  for (const [bx, bz, w, d] of TREE_BLOCK) if (Math.abs(x - bx) < w / 2 + gap && Math.abs(z - bz) < d / 2 + gap) return false;
  for (const u of UPGRADES) if (Math.abs(x - u.x) < 1.2 + gap && Math.abs(z - u.z) < 1.2 + gap) return false;
  if (typeof FIELD_PAD !== "undefined" && Math.abs(x - FIELD_PAD.x) < 1.2 + gap && Math.abs(z - FIELD_PAD.z) < 1.2 + gap) return false;
  if (typeof FORGE_PAD !== "undefined" && Math.abs(x - FORGE_PAD.x) < 1.2 + gap && Math.abs(z - FORGE_PAD.z) < 1.2 + gap) return false;
  return true;
}
function addDecoTree(t) { decoTrees.push(t); scene.add(t); return t; }
function clearDecorAround(x, z, r) {
  hideDecor((dx, dz) => Math.hypot(dx - x, dz - z) < r);
  for (const t of decoTrees) if (Math.hypot(t.position.x - x, t.position.z - z) < r + 1.5) t.visible = false;
  if (typeof forest !== "undefined") for (const tr of forest) if (tr.state !== "gone" && dist2(tr.x, tr.z, x, z) < r + 1.5) { tr.obj.visible = false; tr.stump.visible = false; tr.state = "gone"; }
}
function hideDecor(test) {
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const touched = new Set();
  for (const d of decor) if (test(d.x, d.z)) { d.im.setMatrixAt(d.i, zero); touched.add(d.im); }
  touched.forEach((im) => { im.instanceMatrix.needsUpdate = true; });
}
function measureRich(ctx, text) {
  const size = parseInt((ctx.font.match(/(\d+)px/) || [0, 50])[1], 10);
  let wsum = 0;
  for (const p of String(text).split(COIN_RE)) {
    if (!p) continue;
    wsum += p === "🪙" || p === "🥈" ? size * 0.85 : ctx.measureText(p).width;
  }
  return wsum;
}
function makeLabel(scale = 2.4, w = 512, h = 200) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  sp.scale.set(scale, (scale * h) / w, 1);
  sp.renderOrder = 10;
  sp.layers.set(LABEL_LAYER);
  let last = "";
  const MAXW = 1100, PADX = 48;
  sp.userData.set = (lines, progress = -1) => {
    const key = lines.join("|") + "|" + (progress >= 0 ? Math.round(progress * 40) : "");
    if (key === last) return;
    last = key;
    const two = lines.length > 1;
    const fonts = two ? [[800, 50], [900, 60]] : [[900, 66]];
    // measure, then widen the label (and shrink the font only if it would get huge)
    let need = 0;
    lines.forEach((ln, i) => { ctx.font = `${fonts[i][0]} ${fonts[i][1]}px Nunito, sans-serif`; need = Math.max(need, measureRich(ctx, ln)); });
    let k = 1;
    let cw = Math.max(w, Math.ceil(need + PADX * 2));
    if (cw > MAXW) { k = (MAXW - PADX * 2) / need; cw = MAXW; }
    if (c.width !== cw) { c.width = cw; tex.dispose(); }
    sp.scale.set((scale * cw) / w, (scale * h) / w, 1);
    ctx.clearRect(0, 0, cw, h);
    const pad = 10, r = 46;
    ctx.fillStyle = "rgba(255,250,240,0.95)";
    ctx.beginPath();
    ctx.roundRect(pad, pad, cw - pad * 2, h - pad * 2, r);
    ctx.fill();
    ctx.fillStyle = "#3a2a1c";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const f = (i) => `${fonts[i][0]} ${Math.floor(fonts[i][1] * k)}px Nunito, sans-serif`;
    if (!two) {
      ctx.font = f(0);
      drawRich(ctx, lines[0], cw / 2, h / 2 + (progress >= 0 ? -14 : 2));
    } else {
      ctx.font = f(0);
      drawRich(ctx, lines[0], cw / 2, h * 0.34);
      ctx.font = f(1);
      ctx.fillStyle = "#2f7fc1";
      drawRich(ctx, lines[1], cw / 2, h * 0.68);
    }
    if (progress >= 0) {
      ctx.fillStyle = "#e9dcc6";
      ctx.beginPath(); ctx.roundRect(80, h - 52, cw - 160, 18, 9); ctx.fill();
      ctx.fillStyle = "#f08a24";
      ctx.beginPath(); ctx.roundRect(80, h - 52, Math.max(18, (cw - 160) * progress), 18, 9); ctx.fill();
    }
    tex.needsUpdate = true;
  };
  return sp;
}

/* ============================== audio ============================== */
let actx = null;
function unlockAudio() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    else if (actx.state === "suspended") actx.resume();
    audioBuses();
  } catch {}
}
// User volume buses (Sounds / Musik). Media elements are routed through Web Audio so the
// sliders also work on iPad, where HTMLMediaElement.volume is read-only.
let busSfx = null, busMusic = null;
function volGain(v) { return Math.pow((v ?? 80) / 80, 2); }
function audioBuses() {
  if (!actx) return null;
  if (!busSfx) {
    busSfx = actx.createGain(); busMusic = actx.createGain();
    busSfx.connect(actx.destination); busMusic.connect(actx.destination);
    applyVolumes();
    for (const [el, bus] of [[music, busMusic], [musicNight, busMusic], [bonusSong, busMusic], [hornSnd, busSfx]]) {
      try { actx.createMediaElementSource(el).connect(bus); } catch (e) {}
    }
  }
  return busSfx;
}
// main menu: each world plays its own soundtrack while it is focused
const menuMusic = createMenuMusic({ getCtx: () => actx, getBus: () => (audioBuses(), busMusic) });
let menuFocus = null;
function syncMenuMusic(mode = menuFocus?.mode, visible = menuFocus?.visible) {
  menuFocus = { mode, visible };
  menuMusic.set(visible && settings.music ? mode?.music : null, { volume: mode?.musicVol ?? 0.35, quick: !visible });
}
document.addEventListener("pointerdown", () => { if (document.getElementById("intro")?.hidden) return; unlockAudio(); menuMusic.kick(); }, { capture: true });
document.addEventListener("keydown", () => { if (document.getElementById("intro")?.hidden) return; unlockAudio(); menuMusic.kick(); }, { capture: true });
function applyVolumes() {
  if (!busSfx) return;
  busSfx.gain.value = volGain(settings.volSfx);
  busMusic.gain.value = volGain(settings.volMusic);
}
const SETTINGS_KEY = "hf:pumpkin:settings";
const settings = { sfx: true, music: true, lighting: true, effects: true, hero: "Hero_Farmwoman_Alma", volSfx: 80, volMusic: 80, volShots: 80 };
try { Object.assign(settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}")); } catch {}
function saveSettings() { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch {} }
const music = new Audio("./assets/music.mp3");
music.loop = true;
music.volume = 0.35;
music.preload = "auto";
const musicNight = new Audio("./assets/music_night.mp3");
musicNight.loop = true;
musicNight.volume = 0;
musicNight.preload = "auto";
const MUSIC_VOL = 0.35;
const mv = { day: MUSIC_VOL, night: 0 };
let gameStarted = false;
function syncMusic() {
  if (!(settings.music && gameStarted)) { music.pause(); musicNight.pause(); if (typeof bonusSong !== "undefined") bonusSong.pause(); }
}
function setTrack(a, v) {
  a.volume = Math.max(0, Math.min(1, v));
  if (v > 0.002) { if (a.paused) a.play().catch(() => {}); }
  else if (!a.paused) a.pause();
}
// day music fades out over the last 15 s before night; the night track fades out before dawn
function updateMusic(dt) {
  if (!(settings.music && gameStarted)) { syncMusic(); return; }
  world.sinceDawn += dt;
  let tDay = 0, tNight = 0;
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  if (world.phase === "day") {
    const left = cycleActive() ? dayLen() - world.t : 999;
    tDay = MUSIC_VOL * clamp01(left / 15) * clamp01((world.sinceDawn - 3) / 4);
  } else {
    tNight = MUSIC_VOL * clamp01((NIGHT_MAX - world.t) / 15) * clamp01(world.t / 3);
  }
  const rate = (MUSIC_VOL / 3) * dt;
  mv.day += Math.max(-rate, Math.min(rate, tDay - mv.day));
  mv.night += Math.max(-rate, Math.min(rate, tNight - mv.night));
  const duck = !bonusSong.paused ? 0.15 : 1;
  setTrack(music, mv.day * duck);
  setTrack(musicNight, mv.night * duck);
}
function tone(f, d = 0.08, type = "sine", vol = 0.07, slide = 0) {
  if (!actx || !settings.sfx) return;
  const t = actx.currentTime;
  const o = actx.createOscillator(), g = actx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(f * slide, t + d);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  o.connect(g).connect(audioBuses() || actx.destination);
  o.start(t);
  o.stop(t + d + 0.02);
}
const sfx = {
  pick: () => tone(rand(500, 600), 0.07, "triangle", 0.06, 1.6),
  drop: () => tone(rand(280, 330), 0.08, "triangle", 0.06, 0.7),
  coin: () => { tone(988, 0.08, "square", 0.035); setTimeout(() => tone(1319, 0.14, "square", 0.035), 70); },
  buy: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.16, "triangle", 0.08), i * 90)),
  pay: () => tone(760, 0.03, "sine", 0.025),
  sell: () => tone(660, 0.1, "sine", 0.05, 1.3),
};

/* ============================== assets ============================== */
const assets = { pumpkin: null, oven: null, farmer: null, walk: null, customers: [], trees: [], truck: null, zombie: null, farmhouse: null, cafe: null, bunny: null, van: null };
function prep(obj, h) {
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
      if (o.isSkinnedMesh) o.frustumCulled = false;
    }
  });
  return normalize(obj, h);
}
function stripRootMotion(clip) {
  for (const t of clip.tracks) {
    if (!t.name.endsWith(".position") || t.values.length < 6) continue;
    const v = t.values, n = v.length / 3;
    const net = [0, 1, 2].map((a) => Math.abs(v[(n - 1) * 3 + a] - v[a]));
    const range = [0, 1, 2].map((a) => {
      let lo = Infinity, hi = -Infinity;
      for (let i = 0; i < n; i++) { lo = Math.min(lo, v[i * 3 + a]); hi = Math.max(hi, v[i * 3 + a]); }
      return hi - lo;
    });
    const minRange = Math.min(...range) || 1e-6;
    for (let a = 0; a < 3; a++) {
      if (net[a] > 0.25 * range[a] && range[a] > 3 * minRange) {
        const base = v[a];
        for (let i = 0; i < n; i++) v[i * 3 + a] = base;
      }
    }
  }
}
/* ---------- custom model library ---------- */
const NM = {};
const NM_FILES = ["Farmhouse_01", "Cafe_Furniture_Orange_01", "Clinic_Small_01", "Garden_Well_01", "Sugarcane_Ripe_01", "Sugarcane_Harvested_01", "Wheat_Ripe_01", "Wheat_Harvested_01", "Water_Bucket_01", "Hay_Bale_Round_01", "Coffee_Bush_Ripe_01", "Bush_Round_01", "Bush_Tall_01", "Flowers_Cream_01", "Grass_Clump_01", "Rabbit_Hutch_01", "Tractor_Green_01", "Farm_Lamp_Short_01", "Farm_Lamp_Tall_01", "Field_Path_Straight_01", "Field_Path_Corner_01", "Field_Path_Cross_01", "Blacksmith_01", "Bakehouse_01", "Golden_Chest_Closed_01", "Golden_Chest_Open_01", "Pond_01", "Bush_Flowering_02", "Bush_Berry_02", "Bush_Tall_02", "Village_House_01_Ochre", "Village_House_02_Sage", "Village_House_03_Blue", "Village_House_04_Cream", "Delivery_Truck_01", "Delivery_Truck_02_Upgrade"];
// colour variants share geometry with a base model – only these glTF material colours differ (linear RGB)
const NM_VARIANTS = {
  Farmhouse_Blau_01: ["Farmhouse_01", { 0: [0.0595112381629812, 0.21223075741405523, 0.4910208498478356], 1: [0.11697066775851084, 0.3049873140698863, 0.5711248294648731] }],
  Farmhouse_Gruen_01: ["Farmhouse_01", { 0: [0.12213877222960187, 0.26225065752969623, 0.09084171118340768], 1: [0.20507873639031693, 0.3662525955988395, 0.14412847085805777] }],
  Cafe_Furniture_Blue_01: ["Cafe_Furniture_Orange_01", { 8: [0.0953074666309647, 0.31398871337571754, 0.5209955732043543], 9: [0.41254261348390375, 0.6444796819705821, 0.7379104087727308] }],
  Cafe_Furniture_Turquoise_01: ["Cafe_Furniture_Orange_01", { 8: [0.07227185068231748, 0.39675523072562685, 0.35153259950043936], 9: [0.3419144249086609, 0.6514056374198242, 0.5332764040105052] }],
  Cafe_Furniture_Yellow_01: ["Cafe_Furniture_Orange_01", { 8: [0.8227857543962835, 0.5520114015120001, 0.06480326669290577], 9: [0.9215818562772946, 0.7379104087727308, 0.35153259950043936] }],
};
const NO_SHADOW = /^(Grass_Clump|Flowers_Cream|Field_Path|Wheat_|Sugarcane_|Farm_Lamp|Coffee_Bush|Water_Bucket|Golden_Chest)/;
async function loadModelLibrary(loader) {
  const res = await Promise.allSettled(NM_FILES.map((n) => loader.loadAsync(`./assets/m/${n}.glb`)));
  res.forEach((r, i) => {
    if (r.status !== "fulfilled") return;
    const gltf = r.value, root = gltf.scene;
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.castShadow = !NO_SHADOW.test(NM_FILES[i]);
      o.receiveShadow = true;
      const a = gltf.parser.associations.get(o.material);
      if (a && a.materials !== undefined) o.material.userData.gi = a.materials;
    });
    NM[NM_FILES[i]] = root;
  });
  for (const [name, [base, cols]] of Object.entries(NM_VARIANTS)) {
    if (!NM[base]) continue;
    const v = NM[base].clone();
    const done = new Map();
    v.traverse((o) => {
      if (!o.isMesh || cols[o.material.userData.gi] === undefined) return;
      if (!done.has(o.material)) {
        const m = o.material.clone();
        const c = cols[o.material.userData.gi];
        m.color.setRGB(c[0], c[1], c[2], THREE.LinearSRGBColorSpace);
        done.set(o.material, m);
      }
      o.material = done.get(o.material);
    });
    NM[name] = v;
  }
}
// clone a library model (optionally scaled / rotated), or null if it is missing
function nm(name, scale = 1, rotY = 0) {
  if (!NM[name]) return null;
  const g = new THREE.Group();
  const c = NM[name].clone();
  c.scale.setScalar(scale);
  c.rotation.y = rotY;
  g.add(c);
  return g;
}
// many copies of one model as InstancedMeshes (one per sub-mesh)
function instModel(name, items, shadow = false) {
  const src = NM[name];
  if (!src || !items.length) return false;
  src.updateMatrixWorld(true);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  src.traverse((o) => {
    if (!o.isMesh) return;
    const im = new THREE.InstancedMesh(o.geometry, o.material, items.length);
    items.forEach((it, i) => {
      e.set(0, it.ry || 0, 0); q.setFromEuler(e);
      p.set(it.x, it.y || 0, it.z); sc.setScalar(it.s || 1);
      m4.compose(p, q, sc).multiply(o.matrixWorld);
      im.setMatrixAt(i, m4);
      decor.push({ im, i, x: it.x, z: it.z });
    });
    im.castShadow = shadow;
    im.receiveShadow = true;
    im.frustumCulled = false;
    scene.add(im);
  });
  return true;
}
// lay a path out of straight path tiles (2 long, 1.1 wide); falls back to a flat box
// ---- field path network: straight runs + corner / cross pieces, all PW wide ----
const PW = 1.5, PJ = PW / 1.1; // path width, junction scale (junction arms reach +-PJ)
const pathJ = {};
let pathSurfaceMaterial = null;
function getPathSurfaceMaterial() {
  if (pathSurfaceMaterial) return pathSurfaceMaterial;
  const c=document.createElement("canvas");c.width=c.height=128;const x=c.getContext("2d");
  x.fillStyle="#f5eedf";x.fillRect(0,0,128,128);
  for(let i=0;i<800;i++){x.fillStyle=i%3?"rgba(125,107,73,.06)":"rgba(255,255,240,.32)";x.beginPath();x.ellipse(Math.random()*128,Math.random()*128,.4+Math.random()*1.1,.3+Math.random()*.5,0,0,Math.PI*2);x.fill();}
  const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(1,1);texture.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  pathSurfaceMaterial=new THREE.MeshStandardMaterial({color:"#d4bd94",map:texture,roughness:1,metalness:0});
  return pathSurfaceMaterial;
}
function placeJunction(key, kind, x, z, rotY = 0) {
  if (pathJ[key]) {scene.remove(pathJ[key]);pathJ[key].traverse(o=>{if(o.isMesh)o.geometry.dispose();});delete pathJ[key];}
  const shape=new THREE.Shape();
  if(kind==="cross") {
    const pts=[[-.55,-1],[.55,-1],[.55,-.55],[1,-.55],[1,.55],[.55,.55],[.55,1],[-.55,1],[-.55,.55],[-1,.55],[-1,-.55],[-.55,-.55]];
    pts.forEach(([px,pz],i)=>i?shape.lineTo(px,-pz):shape.moveTo(px,-pz));shape.closePath();
  } else {
    for(let i=0;i<=32;i++){const a=i*Math.PI/64,px=-1+1.55*Math.cos(a),pz=-1+1.55*Math.sin(a);i?shape.lineTo(px,-pz):shape.moveTo(px,-pz);}
    for(let i=32;i>=0;i--){const a=i*Math.PI/64;shape.lineTo(-1+.45*Math.cos(a),1-.45*Math.sin(a));}shape.closePath();
  }
  const g=new THREE.Group();const surface=new THREE.Mesh(new THREE.ShapeGeometry(shape),getPathSurfaceMaterial());surface.rotation.x=-Math.PI/2;surface.receiveShadow=true;g.add(surface);
  g.scale.set(PJ,1,PJ);g.rotation.y=rotY;g.position.set(x,.027,z);scene.add(g);pathJ[key]=g;
  hideDecor((dx,dz)=>Math.abs(dx-x)<PJ+.3&&Math.abs(dz-z)<PJ+.3);
}
// [x, z, w, d] runs per stage; junctions [key, kind, x, z, rotY]
const PATH_RUNS = {
  base: [[-0.68, -4.2, 8.64, PW], [5, -1.3, PW, 3.08], [-1.53, 1.6, 10.34, PW]],
  west: [[-15.35, 1.6, 17.3, PW]],
  ch2: [[15.5, -4.2, 18.28, PW], [26, 7.08, PW, 19.84], [5, 8.3, PW, 10.68], [-6.18, 15, 19.64, PW], [9.68, 15, 6.64, PW]],
};
const PATH_JUNCS = {
  base: [["n", "corner", 5, -4.2, Math.PI / 2], ["s", "corner", 5, 1.6, 0]],
  west: [],
  ch2: [["n", "cross", 5, -4.2, 0], ["s", "cross", 5, 1.6, 0], ["b", "cross", 5, 15, 0], ["e", "corner", 26, -4.2, Math.PI / 2]],
};
// lanterns beside the paths (never on a junction or a build pad)
const PATH_LAMPS = {
  base: [[-1.8, -2.9], [3.7, -1.3], [-4.6, 2.9], [2.6, 2.9]],
  west: [[-12.8, 2.9], [-19.6, 2.9]],
  ch2: [[11.5, -5.5], [17, -5.5], [22.6, -5.5], [27.3, 1.5], [27.3, 8.5], [27.3, 15], [6.3, 10.4], [3.7, 5.6], [-6, 16.3], [-12.6, 13.7], [10.2, 13.7]],
};
function buildPathStage(stage) {
  for (const [x, z, w, d] of PATH_RUNS[stage]) placePath(x, z, w, d);
  for (const [k, kind, x, z, r] of PATH_JUNCS[stage]) placeJunction(k, kind, x, z, r);
  for (const [x, z] of PATH_LAMPS[stage]) {
    addPathLight(scene,x,z);
    const nl = nm("Farm_Lamp_Short_01", 1.15);
    if (nl) { nl.position.set(x, 0, z); scene.add(nl); continue; }
    const l = new THREE.Group();
    l.position.set(x, 0, z);
    l.add(mesh(new THREE.BoxGeometry(0.1, 1.5, 0.1), M.woodDark, 0, 0.75, 0));
    l.add(mesh(new THREE.BoxGeometry(0.28, 0.32, 0.28), M.lantern, 0, 1.62, 0));
    scene.add(l);
  }
}
function placePath(x, z, w, d) {
  hideDecor((dx,dz)=>Math.abs(dx-x)<w/2+.3&&Math.abs(dz-z)<d/2+.3);
  const surface=new THREE.Mesh(new THREE.PlaneGeometry(w+.008,d+.008),getPathSurfaceMaterial());
  surface.rotation.x=-Math.PI/2;surface.position.set(x,.027,z);surface.receiveShadow=true;surface.castShadow=false;scene.add(surface);
}

async function loadAssets() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  await loadModelLibrary(loader);
  const [p, o, f, c1, c2, c3, t1, t2, tr, zb, fh, cf, bn, vn] = await Promise.allSettled([
    loader.loadAsync("./assets/pumpkin.glb"),
    loader.loadAsync("./assets/oven.glb"),
    loader.loadAsync("./assets/farmer.glb"),
    loader.loadAsync("./assets/customer1.glb"),
    loader.loadAsync("./assets/customer2.glb"),
    loader.loadAsync("./assets/customer3.glb"),
    loader.loadAsync("./assets/tree3.glb"),
    loader.loadAsync("./assets/tree2.glb"),
    loader.loadAsync("./assets/truck.glb"),
    loader.loadAsync("./assets/zombie.glb"),
    loader.loadAsync(NM.Farmhouse_01 ? "./assets/m/Farmhouse_01.glb" : "./assets/farmhouse.glb"),
    loader.loadAsync("./assets/cafe.glb"),
    loader.loadAsync("./assets/bunny.glb"),
    loader.loadAsync("./assets/van.glb"),
  ]);
  [[c1, 1.5], [c2, 1.58], [c3, 1.15]].forEach(([r, h]) => {
    if (r.status !== "fulfilled") return;
    const clip = r.value.animations[0] || null;
    if (clip) stripRootMotion(clip);
    assets.customers.push({ model: prep(r.value.scene, h), clip, h });
  });
  if (tr.status === "fulfilled") {
    const m = tr.value.scene;
    m.updateMatrixWorld(true);
    const sz = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
    if (sz.x > sz.z) m.rotation.y = Math.PI / 2; // long side along z, like the old counter
    assets.truck = prep(m, 2.9);
  }
  if (cf.status === "fulfilled") {
    const m = prep(cf.value.scene, 4.0);
    const sz = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
    const foot = Math.max(sz.x, sz.z);
    if (foot > 5.0) m.scale.multiplyScalar(5.0 / foot);
    assets.cafe = m;
  }
  if (bn.status === "fulfilled") assets.bunny = prep(bn.value.scene, 0.95);
  if (vn.status === "fulfilled") {
    const m = vn.value.scene;
    m.updateMatrixWorld(true);
    const sz = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
    if (sz.x > sz.z) m.rotation.y = Math.PI / 2; // long side along z (driving direction)
    assets.van = prep(m, 2.3);
  }
  if (fh.status === "fulfilled") {
    let m = prep(fh.value.scene, 4.4);
    const sz = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
    const foot = Math.max(sz.x, sz.z);
    if (foot > 6.2) m.scale.multiplyScalar(6.2 / foot);
    if (NM.Farmhouse_01) m.rotation.y = Math.PI; // new model: porch at -Z, farm door faces +Z
    assets.farmhouse = m;
  }
  if (zb.status === "fulfilled") {
    const clip = zb.value.animations[0] || null;
    if (clip) stripRootMotion(clip);
    assets.zombie = { model: prep(zb.value.scene, 1.62), clip };
  }
  [[t1, 3.9, 2], [t2, 4.2, 1]].forEach(([r, h, weight]) => {
    if (r.status !== "fulfilled") return;
    const m = prep(r.value.scene, h);
    for (let k = 0; k < weight; k++) assets.trees.push(m); // custom autumn tree twice as common
  });
  if (p.status === "fulfilled") assets.pumpkin = prep(p.value.scene, 0.62);
  if (o.status === "fulfilled") assets.oven = prep(o.value.scene, 2.6);
  await loadVisualPack(loader);
  for (const key of ["Customer_Hiker", "Customer_Artist", "Customer_Baker"]) {
    const a = visualPack.get(key);
    if (a) assets.customers.push({model:prep(a.scene.clone(true),1.58),clip:a.animations[0]||null,h:1.58});
  }
  if (f.status === "fulfilled") {
    assets.farmer = prep(f.value.scene, 1.6);
    assets.walk = f.value.animations[0] || null;
    if (assets.walk) stripRootMotion(assets.walk);
  }
}

/* ============================== props ============================== */
const pieGeo = {
  crust: new THREE.CylinderGeometry(0.3, 0.25, 0.1, 14),
  fill: new THREE.CylinderGeometry(0.25, 0.25, 0.03, 14),
  dollop: new THREE.SphereGeometry(0.07, 8, 6),
};
function makePie() {
  const g = new THREE.Group();
  g.add(mesh(pieGeo.crust, M.crust, 0, 0.05, 0));
  g.add(mesh(pieGeo.fill, M.fill, 0, 0.1, 0));
  g.add(mesh(pieGeo.dollop, M.cream, 0, 0.13, 0));
  return g;
}
const pumpkinGeo = new THREE.SphereGeometry(0.34, 12, 8);
const stemGeo = new THREE.CylinderGeometry(0.04, 0.06, 0.16, 6);
function makePumpkin(harvested = false) {
  if (harvested) {
    const fruit=cloneVisual("Harvest_Pumpkin");
    if(fruit)return fruit;
    const g=new THREE.Group();
    for(let i=0;i<10;i++){const a=i*Math.PI/5;const lobe=mesh(cg("Sphere",.19,12,10),M.pumpkin,Math.cos(a)*.11,.25,Math.sin(a)*.11);lobe.scale.y=1.2;g.add(lobe);}
    g.add(mesh(stemGeo,M.stem,0,.53,0));return g;
  }
  if (assets.pumpkin) return assets.pumpkin.clone();
  const g = new THREE.Group();
  const b = mesh(pumpkinGeo, M.pumpkin, 0, 0.27, 0);
  b.scale.set(1, 0.8, 1);
  g.add(b, mesh(stemGeo, M.stem, 0, 0.6, 0));
  return g;
}
const coinGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.05, 14);
const makeCoin = () => mesh(coinGeo, M.gold);

function makeFallbackFarmer(shirt = "#c8432f") {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.42, 0.55, 0.28), M.denim, 0, 0.35, 0));
  g.add(mesh(new THREE.CapsuleGeometry(0.24, 0.3, 4, 8), mat(shirt), 0, 0.85, 0));
  g.add(mesh(new THREE.SphereGeometry(0.22, 10, 8), M.skin, 0, 1.3, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 14), M.hay, 0, 1.45, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.2, 12), M.hay, 0, 1.55, 0));
  return g;
}
function makeCustomer() {
  const g = new THREE.Group();
  if (assets.customers.length) {
    const a = pick(assets.customers);
    const model = SkeletonUtils.clone(a.model);
    g.add(model);
    let mixer = null, action = null;
    if (a.clip) {
      mixer = new THREE.AnimationMixer(model);
      action = mixer.clipAction(a.clip);
      action.time = rand(0, a.clip.duration);
      action.play();
    }
    return { g, mixer, action, h: a.h };
  }
  const col = pick(["#e07a5f", "#81b29a", "#3d85c6", "#f2cc8f", "#9a6fb0", "#e76f51", "#2a9d8f"]);
  g.add(mesh(new THREE.CapsuleGeometry(0.27, 0.5, 4, 8), mat(col), 0, 0.6, 0));
  g.add(mesh(new THREE.SphereGeometry(0.23, 10, 8), M.skin, 0, 1.22, 0));
  return { g, mixer: null, action: null, h: 1.4 };
}

/* ============================== world ============================== */
const obstacles = [];
const farm = { x: -8, z: -10.8, door: new THREE.Vector3(-8, 0, -8.0), zzz: null, sickLbl: null, top: 5.2 };
const tent = { x: -3.4, z: -10.6, door: new THREE.Vector3(-3.4, 0, -9.3), built: false, sickLbl: null };
function buildFarmhouse() {
  if (assets.farmhouse) {
    const m = assets.farmhouse;
    m.position.set(farm.x, 0.03, farm.z);
    scene.add(m);
    const sz = new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3());
    farm.top = sz.y + 0.6;
    obstacles.push({ x: farm.x, z: farm.z, r: Math.max(2.2, Math.min(sz.x, sz.z) * 0.45) });
    farm.door.set(farm.x, 0, farm.z + sz.z / 2 + 0.6);
  } else {
    const barn = new THREE.Group();
    barn.position.set(farm.x, 0, farm.z);
    barn.add(mesh(new THREE.BoxGeometry(5, 3, 3.2), M.red, 0, 1.5, 0));
    const roofL = mesh(new THREE.BoxGeometry(5.4, 0.2, 2.2), M.roof, 0, 3.6, -0.75); roofL.rotation.x = 0.75;
    const roofR = mesh(new THREE.BoxGeometry(5.4, 0.2, 2.2), M.roof, 0, 3.6, 0.75); roofR.rotation.x = -0.75;
    barn.add(roofL, roofR);
    barn.add(mesh(new THREE.BoxGeometry(1.4, 1.8, 0.12), M.woodDark, 0, 0.95, 1.63));
    scene.add(barn);
    obstacles.push({ x: farm.x, z: farm.z, r: 2.6 });
    farm.door.set(farm.x, 0, farm.z + 2.4);
  }
  const sign = makeLabel(2.2);
  sign.userData.set(["Farmhaus 🏡"]);
  sign.position.set(farm.x - 1.8, 1.6, farm.door.z - 0.2);
  scene.add(sign);
  farm.zzz = makeLabel(2.2);
  farm.zzz.userData.set(["💤 zzz"]);
  farm.zzz.position.set(farm.x, farm.top, farm.z);
  farm.zzz.visible = false;
  scene.add(farm.zzz);
  farm.sickLbl = makeLabel(2.6);
  farm.sickLbl.position.set(farm.x + 1.5, farm.top + 1.2, farm.z);
  farm.sickLbl.visible = false;
  scene.add(farm.sickLbl);
}
function buildTent() {
  const g = new THREE.Group();
  g.position.set(tent.x, 0, tent.z);
  const cloth = new THREE.MeshStandardMaterial({ color: "#f7f3ea", roughness: 0.9, flatShading: true });
  const body = mesh(new THREE.ConeGeometry(1.5, 2.2, 4, 1), cloth, 0, 1.1, 0);
  body.rotation.y = Math.PI / 4;
  g.add(body);
  const red = mat("#d83a34");
  g.add(mesh(new THREE.BoxGeometry(0.5, 0.14, 0.04), red, 0, 1.1, 1.0), mesh(new THREE.BoxGeometry(0.14, 0.5, 0.04), red, 0, 1.1, 1.0));
  g.add(mesh(new THREE.BoxGeometry(0.06, 2.6, 0.06), M.woodDark, 0, 1.3, 0));
  const flag = mesh(new THREE.BoxGeometry(0.5, 0.3, 0.02), red, 0.25, 2.45, 0);
  g.add(flag);
  scene.add(g);
  tent.group = g;
  clearDecorAround(tent.x, tent.z, 2.0);
  obstacles.push({ x: tent.x, z: tent.z, r: 1.2 });
  tent.sickLbl = makeLabel(2.6);
  tent.sickLbl.position.set(tent.x, 3.4, tent.z);
  tent.sickLbl.visible = false;
  scene.add(tent.sickLbl);
  tent.built = true;
}
function buildEnvironment() {
  const mc=document.createElement("canvas");mc.width=mc.height=256;const mx=mc.getContext("2d");
  mx.fillStyle="#789452";mx.fillRect(0,0,256,256);
  for(let i=0;i<3000;i++){mx.fillStyle=Math.random()<.5?"rgba(173,194,126,.08)":"rgba(54,87,43,.05)";mx.fillRect(Math.random()*256,Math.random()*256,1+Math.random()*3,1+Math.random()*3);}
  const meadow=new THREE.CanvasTexture(mc);meadow.colorSpace=THREE.SRGBColorSpace;meadow.wrapS=meadow.wrapT=THREE.RepeatWrapping;meadow.repeat.set(48,48);meadow.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());M.grass.color.set("#ffffff");M.grass2.color.set("#789452");M.grass.map=meadow;M.grass.needsUpdate=true;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), M.grass);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  // paths
  buildFarmhouse();
  // trees
  const leafCols = ["#e8742a", "#d9482b", "#f2b33d", "#c75b1e", "#e9a23b"];
  const treeSpots = [[-12.6, -5.6], [-12.8, 1.8], [-1.6, -11.6], [13.4, 5.2], [-13.5, -7], [-14.5, 1], [-14, 9], [-11.5, 14.5], [-3, 15], [3.5, 15.5], [10, 17], [17.5, 10], [17.5, 3], [17.5, -5], [14, -13.5], [6, -14], [-3.5, -14], [-15, -12.5], [20, -1], [-18, 5], [13, 19], [-8, 18],
    [-17, -6], [-19, 11], [-16, 16], [-1, 19], [7, 20], [21, 7], [22, -9], [10, -16], [-1, -17], [-12, -16], [-21, -2], [-22, 15], [18, 15], [24, 2], [-5, 22], [16, -17], [-18, -15], [3, -18]];
  for (const [x0, z0] of treeSpots) {
    const x = x0 + rand(-0.6, 0.6), z = z0 + rand(-0.6, 0.6);
    if (!treeAllowed(x, z)) continue;
    if (assets.trees.length) {
      const t = pick(assets.trees).clone();
      t.position.set(x, 0, z);
      t.rotation.y = rand(0, Math.PI * 2);
      t.scale.setScalar(rand(0.85, 1.15));
      addDecoTree(t);
      continue;
    }
    const t = new THREE.Group();
    t.position.set(x, 0, z);
    const h = rand(1.4, 2.2);
    t.add(mesh(new THREE.CylinderGeometry(0.18, 0.26, h, 6), M.woodDark, 0, h / 2, 0));
    const col = mat(pick(leafCols));
    for (let i = 0; i < 3; i++) {
      const s = rand(0.9, 1.4);
      t.add(mesh(new THREE.IcosahedronGeometry(s, 0), col, rand(-0.5, 0.5), h + 0.5 + i * 0.55, rand(-0.5, 0.5)));
    }
    scene.add(t);
  }
  // hay bales + pumpkin decor
  for (const [x, z, r] of [[-12, -4, 0], [-12, -2.5, 0.4], [15.3, -8.6, 1.2], [-12.6, 8.2, 0.3]]) {
    const hb = nm("Hay_Bale_Round_01", 0.85, r);
    if (hb) { hb.position.set(x, 0, z); scene.add(hb); }
    else {
      const b = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.9, 12), M.hay, x, 0.55, z);
      b.rotation.z = Math.PI / 2; b.rotation.y = r;
      scene.add(b);
    }
    obstacles.push({ x, z, r: 0.7 });
  }
  // grass tufts
  const tufts = [];
  for (let i = 0; i < 90; i++) {
    const x = rand(-20, 22), z = rand(-16, 18);
    if (x > -12 && x < -4 && z > -7.5 && z < 13) continue;
    tufts.push({ x, y: 0.17, z, ry: rand(0, 6) });
  }
  if (!instModel("Grass_Clump_01", tufts.map((t) => ({ x: t.x, z: t.z, ry: t.ry, s: rand(0.55, 0.8) })))) makeInstanced(new THREE.ConeGeometry(0.12, 0.35, 4), M.grass2, tufts);
}

function buildScenery() {
  // distant hills for depth
  const hillCols = ["#a8ad78", "#b5a27b", "#95a170", "#bfab7c"];
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const k = rand(1, 1.12);
    const h = mesh(new THREE.SphereGeometry(rand(7, 12), 10, 6), mat(pick(hillCols)), 6 + Math.cos(a) * 64 * k, -2, 6 + Math.sin(a) * 50 * k);
    h.scale.y = rand(0.35, 0.55);
    h.userData.keep = true;
    h.castShadow = false;
    scene.add(h);
  }
  // flowers
  const flowerCols = ["#ffffff", "#f5c542", "#e76f51", "#c77dff", "#ff8fab"].map((c) => new THREE.Color(c));
  const stems = [], heads = [];
  for (let i = 0; i < 70; i++) {
    const cx = rand(-22, 24), cz = rand(-18, 20);
    if (cx > -12.5 && cx < 12 && cz > -9 && cz < 13) continue;
    const col = pick(flowerCols);
    for (let k = 0; k < 4; k++) {
      const x = cx + rand(-0.6, 0.6), z = cz + rand(-0.6, 0.6);
      stems.push({ x, y: 0.15, z });
      heads.push({ x, y: 0.32, z, ry: rand(0, 6), color: col });
    }
  }
  if (NM.Flowers_Cream_01) {
    // Dennis' flower patches: fewer, bigger clusters (heavy model)
    const fl = [];
    for (let i = 0; i < heads.length && fl.length < 26; i += 4) fl.push({ x: heads[i].x, z: heads[i].z, ry: heads[i].ry, s: rand(0.9, 1.3) });
    instModel("Flowers_Cream_01", fl);
  } else {
    makeInstanced(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 4), M.leaf, stems);
    makeInstanced(new THREE.IcosahedronGeometry(0.09, 0), mat("#ffffff"), heads);
  }
  // rocks
  const rockM = mat("#a49a8c");
  for (const [x, z, s] of [[-12.5, 6, 0.6], [14.2, -6.5, 0.5], [13.8, 8.5, 0.7], [-2, -12.5, 0.55], [8.4, -11.6, 0.45], [-13.5, -9.5, 0.7], [18, 0, 0.9], [-16, 9, 0.8]]) {
    const r = mesh(new THREE.DodecahedronGeometry(s, 0), rockM, x, s * 0.45, z);
    r.rotation.set(rand(0, 3), rand(0, 3), 0);
    scene.add(r);
  }
  // bushes
  const bushM = [mat("#6f9a3c"), mat("#86a73f"), mat("#c8752c")];
  for (const [x, z] of [[-12.6, 3], [-12.4, 11], [15.1, -0.6], [12.8, 11.5], [-4, -12], [3, -12.2], [8.5, -12], [-1.5, 12.8], [5.5, 12.5]]) {
    const bk = pick(["Bush_Round_01", "Bush_Tall_01", "Bush_Flowering_02", "Bush_Berry_02", "Bush_Tall_02"].filter((k) => NM[k]).concat(["Bush_Round_01"]));
    const nb = nm(bk, (bk.endsWith("02") ? 1.25 : 1) * rand(0.9, 1.15), rand(0, 6));
    if (nb) { nb.position.set(x, 0, z); scene.add(nb); continue; }
    const b = new THREE.Group();
    b.position.set(x, 0, z);
    const m = pick(bushM);
    for (let k = 0; k < 3; k++) b.add(mesh(new THREE.IcosahedronGeometry(rand(0.45, 0.7), 0), m, rand(-0.4, 0.4), 0.45, rand(-0.4, 0.4)));
    scene.add(b);
  }
  // pond
  const PX = 12.2, PZ = -9.4;
  const pondM = nm("Pond_01", 1.3, 0.2);
  if (pondM) { pondM.position.set(PX, 0, PZ); scene.add(pondM); }
  else {
  const pond = new THREE.Mesh(new THREE.CircleGeometry(1.8, 28), new THREE.MeshStandardMaterial({ color: "#6fb7d6", roughness: 0.15, metalness: 0.1 }));
  pond.rotation.x = -Math.PI / 2;
  pond.position.set(PX, 0.03, PZ);
  pond.scale.set(1.3, 1, 1);
  scene.add(pond);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    scene.add(mesh(new THREE.DodecahedronGeometry(rand(0.22, 0.32), 0), rockM, PX + Math.cos(a) * 2.35, 0.1, PZ + Math.sin(a) * 1.85));
  }
  for (const [x, z] of [[PX - 0.9, PZ - 0.3], [PX + 0.9, PZ + 0.5]]) {
    const lily = new THREE.Mesh(new THREE.CircleGeometry(0.25, 10), M.leaf);
    lily.rotation.x = -Math.PI / 2;
    lily.position.set(x, 0.05, z);
    scene.add(lily);
  }
  }
  obstacles.push({ x: PX, z: PZ, r: 2.2 });
  // wooden fence around the farm
  const postG = new THREE.BoxGeometry(0.14, 0.8, 0.14);
  const fence = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 1.6));
    for (let i = 0; i <= n; i++) { const pm = mesh(postG, M.woodDark, x0 + ((x1 - x0) * i) / n, 0.4, z0 + ((z1 - z0) * i) / n); pm.userData.fence = true; scene.add(pm); }
    for (const y of [0.35, 0.65]) {
      const rail = mesh(new THREE.BoxGeometry(0.06, 0.08, len), M.wood, (x0 + x1) / 2, y, (z0 + z1) / 2);
      rail.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      rail.userData.fence = true;
      scene.add(rail);
    }
  };
  fence(-14.2, -12.6, -14.2, 13.8);
  fence(-14.2, 13.8, 8.5, 13.8);
  fence(-4.8, -12.6, 13, -12.6);
  fence(16, -4, 16, 11);
  // scarecrow next to the field
  const sc = new THREE.Group();
  sc.position.set(-11.6, 0, -0.9);
  sc.add(mesh(new THREE.BoxGeometry(0.12, 2.0, 0.12), M.woodDark, 0, 1.0, 0));
  sc.add(mesh(new THREE.BoxGeometry(1.3, 0.1, 0.1), M.woodDark, 0, 1.45, 0));
  sc.add(mesh(new THREE.BoxGeometry(0.55, 0.65, 0.3), mat("#5b8bc9"), 0, 1.3, 0));
  sc.add(mesh(new THREE.SphereGeometry(0.25, 10, 8), M.pumpkin, 0, 1.9, 0));
  sc.add(mesh(new THREE.ConeGeometry(0.45, 0.4, 10), M.hay, 0, 2.2, 0));
  scene.add(sc);
  // pumpkin decoration at the pie stand
  for (const [x, z] of [[9.6, -2.3], [9.9, -2.0], [7.6, 2.2]]) {
    const pk = makePumpkin();
    pk.position.set(x, 0, z);
    pk.rotation.y = rand(0, 6);
    scene.add(pk);
  }
  // field paths + lanterns
  buildPathStage("base");
}

/* ---------- fields ---------- */
const fields = [];
function buildField(cx, cz) {
  const dirt = mesh(new THREE.BoxGeometry(6.4, 0.14, 7.4), M.dirt, cx, 0.02, cz);
  dirt.castShadow = false;
  scene.add(dirt);
  const field = { plots: [], cx, cz, dirt, dirtMat: M.dirt, broken: false };
  for (let r = 0; r < 4; r++) {
    const f = mesh(new THREE.BoxGeometry(5.8, 0.1, 0.9), M.furrow, cx, 0.1, cz + (r - 1.5) * 1.75);
    f.castShadow = false;
    scene.add(f);
    for (let c = 0; c < 3; c++) {
      const x = cx + (c - 1) * 1.9, z = cz + (r - 1.5) * 1.75;
      const holder = new THREE.Group();
      holder.position.set(x, 0.14, z);
      for (let k = 0; k < 3; k++) {
        const lf = mesh(new THREE.SphereGeometry(0.2, 6, 4), M.leaf, Math.cos(k * 2.1 + r) * 0.4, 0.04, Math.sin(k * 2.1 + r) * 0.4);
        lf.scale.set(1, 0.3, 1);
        holder.add(lf);
      }
      const pk = makePumpkin();
      pk.rotation.y = rand(0, Math.PI * 2);
      holder.add(pk);
      scene.add(holder);
      field.plots.push({ x, z, holder, pk, growth: 0.55 + ((r * 3 + c) * 0.29) % 0.45, reserved: null });
    }
  }
  fields.push(field);
  return field;
}
let lockedField = null;
function buildLockedField() {
  lockedField = new THREE.Group();
  const patch = mesh(new THREE.BoxGeometry(6.4, 0.1, 7.4), M.grass2, -8, 0.01, 7);
  patch.castShadow = false;
  lockedField.add(patch);
  for (let i = 0; i < 14; i++) {
    lockedField.add(mesh(new THREE.IcosahedronGeometry(rand(0.25, 0.45), 0), M.leaf, -8 + rand(-2.8, 2.8), 0.2, 7 + rand(-3.3, 3.3)));
  }
  // little fence
  const post = new THREE.BoxGeometry(0.12, 0.7, 0.12);
  for (let i = 0; i <= 8; i++) {
    lockedField.add(mesh(post, M.woodDark, -11.2 + i * 0.8, 0.35, 3.3));
  }
  lockedField.add(mesh(new THREE.BoxGeometry(6.6, 0.1, 0.08), M.wood, -8, 0.5, 3.3));
  scene.add(lockedField);
}
function ripeIn(field) {
  for (const p of field.plots) if (p.growth >= 1 && !p.reserved) return true;
  return false;
}
function anyRipe() {
  for (const f of fields) for (const p of f.plots) if (p.growth >= 1) return true;
  return false;
}
function nearestRipe(pos, who, onlyField) {
  let best = null, bd = Infinity;
  for (const f of (onlyField ? [onlyField] : fields))
    for (const p of f.plots) {
      if (p.growth < 1) continue;
      if (who && p.reserved && p.reserved !== who) continue;
      const d = dist2(pos.x, pos.z, p.x, p.z);
      if (d < bd) { bd = d; best = p; }
    }
  return best;
}

/* ---------- oven ---------- */
function makeOvenState(x, z, dir) {
  return {
    x, z, dir, input: 0, inFlight: 0, tray: [], trayIn: 0, bakeT: 0, built: false,
    zone: new THREE.Vector3(x, 0, z + 3.1 * dir), mouth: new THREE.Vector3(x, 1.0, z + 1.2 * dir),
    trayPos: new THREE.Vector3(x + 2.1, 0, z + 0.9 * dir), label: null, fire: null, model: null,
  };
}
// oven 2 is the mirror image of oven 1 (opening faces the middle of the farm)
const ovens = [makeOvenState(1.5, -7.3, 1), makeOvenState(1.5, 11.3, -1)];
const oven = ovens[0];
let turbo = false;
// small cracks in the generated oven mesh let the dark inside shine through -> put a green core under the platform top
function plugOvenGaps(o, model) {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const R = Math.min(box.max.x - box.min.x, box.max.z - box.min.z) / 2;
  const rc = new THREE.Raycaster();
  let top = null, col = null;
  for (const [dx, dz] of [[0.25, 0.62], [-0.3, 0.6], [0.6, 0.3], [-0.6, -0.3]]) {
    rc.set(new THREE.Vector3(o.x + dx * R, box.max.y + 1, o.z + dz * R * o.dir), new THREE.Vector3(0, -1, 0));
    const hit = rc.intersectObject(model, true).find((h) => h.face && h.face.normal.y > 0.5);
    if (hit && hit.point.y < box.min.y + (box.max.y - box.min.y) * 0.45) { top = top === null ? hit.point.y : Math.min(top, hit.point.y); }
  }
  if (top === null) return;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.86, R * 0.86, Math.max(0.05, top - 0.06), 32), mat("#79b83f"));
  core.position.set(o.x, (top - 0.03) / 2 + 0.02, o.z);
  core.castShadow = false;
  scene.add(core);
  o.core = core;
}
function buildOven(o) {
  let model;
  if (assets.oven) model = assets.oven.clone();
  else {
    model = new THREE.Group();
    model.add(mesh(new THREE.BoxGeometry(2.6, 0.7, 2.4), M.stone, 0, 0.35, 0));
    model.add(mesh(new THREE.SphereGeometry(1.15, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.brick, 0, 0.7, 0));
    model.add(mesh(new THREE.CylinderGeometry(0.2, 0.25, 0.9, 8), M.brick, 0.5, 2.0, -0.3));
    model.add(mesh(new THREE.CircleGeometry(0.45, 12, 0, Math.PI), new THREE.MeshBasicMaterial({ color: "#ff8a2a" }), 0, 0.72, 1.12));
  }
  model.position.set(o.x, 0.04, o.z);
  if (o.dir < 0) model.rotation.y = Math.PI;
  model.updateMatrixWorld(true);
  const ovenBounds=new THREE.Box3().setFromObject(model);
  // Table half-width .6 + a visible .38 gap beyond the platform.
  o.trayPos.set(ovenBounds.max.x+.98,0,o.z+.9*o.dir);
  o.footprintRadius=Math.max(1.5,(ovenBounds.max.x-ovenBounds.min.x)/2);
  clearDecorAround(o.x,o.z,o.footprintRadius+.4);
  clearDecorAround(o.trayPos.x,o.trayPos.z,1.0);
  if (assets.oven) plugOvenGaps(o,model);
  scene.add(model);
  o.model = model;
  obstacles.push({ x: o.x, z: o.z, r: o.footprintRadius });
  o.fire = new THREE.PointLight("#ff8a2a", 6, 6, 1.6);
  o.fire.position.set(o.x, 0.9, o.z + 1.6 * o.dir);
  scene.add(o.fire);
  const t = new THREE.Group();
  t.position.copy(o.trayPos);
  t.add(mesh(new THREE.BoxGeometry(1.2, 0.08, 0.9), M.wood, 0, 0.7, 0));
  for (const [x, z] of [[-0.5, -0.35], [0.5, -0.35], [-0.5, 0.35], [0.5, 0.35]]) t.add(mesh(new THREE.BoxGeometry(0.08, 0.7, 0.08), M.woodDark, x, 0.35, z));
  scene.add(t);
  obstacles.push({ x: o.trayPos.x, z: o.trayPos.z, r: 0.7 });
  o.label = makeLabel(3.2);
  o.label.position.set(o.x, 3.5, o.z);
  scene.add(o.label);
  zoneRing(o.zone, 1.3);
  o.built = true;
}
function trayslot(o, i, out) {
  return out.set(o.trayPos.x + (i % 2 ? 0.25 : -0.25), 0.74 + Math.floor(i / 2) * 0.13, o.trayPos.z);
}

/* ---------- counter & customers ---------- */
const counter = { breads: [], breadsIn: 0, x: 8.6, z: 0, pies: [], inFlight: 0, zone: new THREE.Vector3(6.8, 0, 0), queueX: 10.1, group: null, sign: null, lv2: false,
  ground: 0, groundIn: 0, cups: [], cupsIn: 0, brewT: 0, label: null };
const cash = { x: 6.9, z: -3.5, value: 0, coins: [], zone: new THREE.Vector3(6.9, 0, -3.5) };
const customers = [];
let spawnT = 1.5;
function buildCounter() {
  const g = new THREE.Group();
  g.position.set(counter.x, 0, counter.z);
  g.add(mesh(new THREE.BoxGeometry(1.3, 1.0, 3.4), M.wood, 0, 0.5, 0));
  g.add(mesh(new THREE.BoxGeometry(1.5, 0.08, 3.6), M.woodDark, 0, 1.04, 0));
  const postGeo = new THREE.BoxGeometry(0.1, 2.4, 0.1);
  for (const [x, z] of [[-0.7, -1.75], [0.7, -1.75], [-0.7, 1.75], [0.7, 1.75]]) g.add(mesh(postGeo, M.woodDark, x, 1.2, z));
  for (let i = 0; i < 7; i++) {
    const s = mesh(new THREE.BoxGeometry(1.8, 0.08, 0.54), i % 2 ? M.white : M.red, 0, 2.45, -1.62 + i * 0.54);
    s.rotation.z = 0.18;
    g.add(s);
  }
  scene.add(g);
  counter.group = g;
  for (const z of [-1.2, 0, 1.2]) obstacles.push({ x: counter.x, z, r: 0.8, tag: "counter" });
  const sign = makeLabel(3.0);
  counter.sign = sign;
  sign.userData.set(["Kürbiskuchen 🥧"]);
  sign.position.set(counter.x, 3.3, counter.z);
  scene.add(sign);
  // cash tray
  const tray = mesh(new THREE.BoxGeometry(1.3, 0.08, 1.3), M.woodDark, cash.x, 0.04, cash.z);
  tray.castShadow = false;
  scene.add(tray);
  const cl = makeLabel(2.2);
  cl.userData.set(["Kasse 🪙"]);
  cl.position.set(cash.x, 1.6, cash.z - 0.9);
  scene.add(cl);
}
function counterSlot(i, out) {
  if (counter.lv2) return out.set(8.2, 1.08 + Math.floor(i / 3) * 0.12, -1.55 + (i % 3) * 0.55);
  const col = i % 3;
  return out.set(counter.x, 1.08 + Math.floor(i / 3) * 0.12, counter.z - 1.05 + col * 1.05);
}
function layoutCounter() {
  counter.pies.forEach((m, i) => counterSlot(i, m.position));
}
// the queue snakes in two lanes of 7: front lane next to the stand, second lane behind it
function queueSlot(s, out) {
  const lane = Math.floor(s / 7), row = s % 7;
  const r = lane % 2 === 0 ? row : 6 - row;
  return out.set(counter.queueX + lane * 1.3, 0, counter.z + r * 1.2);
}
function addCash(v) {
  cash.value += v;
  save.dayRevenue = (save.dayRevenue || 0) + v;
  const target = Math.min(45, Math.ceil(cash.value / 4));
  while (cash.coins.length < target) {
    const i = cash.coins.length, col = i % 9;
    const c = makeCoin();
    c.position.set(cash.x + ((col % 3) - 1) * 0.36, 0.12 + Math.floor(i / 9) * 0.06, cash.z + (Math.floor(col / 3) - 1) * 0.36);
    scene.add(c);
    cash.coins.push(c);
  }
}

/* ---------- zone rings ---------- */
function zoneRing(pos, r = 1.25, color = "#ffffff") {
  const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.1, r, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(pos.x, 0.09, pos.z);
  scene.add(ring);
  return ring;
}

/* ---------- pads ---------- */
const pads = {};
function buildPad(u) {
  const g = new THREE.Group();
  g.position.set(u.x, 0.05, u.z);
  const base = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), new THREE.MeshBasicMaterial({ color: "#dcecf8", transparent: true, opacity: 0.7 }));
  base.rotation.x = -Math.PI / 2;
  const fill = new THREE.Mesh(new THREE.CircleGeometry(1.0, 40), new THREE.MeshBasicMaterial({ color: "#5aa9e6" }));
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.025;
  fill.scale.setScalar(0.001);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.14, 48), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  const label = makeLabel(3.2);
  label.position.set(0, 2.3, 0);
  g.add(base, fill, ring, label);
  g.visible = false;
  scene.add(g);
  pads[u.id] = { u, g, fill, label, standT: 0, payTick: 0 };
}

/* ---------- chute ---------- */
function makeChute(zx, zz, dir, ovenIdx) {
  return {
    zone: new THREE.Vector3(zx + 1.0, 0, zz),
    A: new THREE.Vector3(zx, 1.6, zz - 1.3 * dir),
    B: new THREE.Vector3(0.15, 1.15, zz - 2.5 * dir),
    oven: ovens[ovenIdx], built: false, ring: null,
  };
}
const chutes = [makeChute(-3.9, -4.4, 1, 0), makeChute(-3.9, 8.4, -1, 1)];
const chute = chutes[0];
function buildChute(chute) {
  const g=new THREE.Group(), direction=new THREE.Vector3().subVectors(chute.B,chute.A);
  const length=direction.length(),mid=chute.A.clone().add(chute.B).multiplyScalar(.5);
  const trough=cloneVisual("Pumpkin_Chute")||new THREE.Group();
  trough.position.copy(mid).add(new THREE.Vector3(0,.2,0));trough.lookAt(chute.B.clone().add(new THREE.Vector3(0,.2,0)));trough.scale.z=length/4.3;g.add(trough);
  const steel=new THREE.MeshStandardMaterial({color:"#a9b9b1",metalness:.35,roughness:.55,side:THREE.DoubleSide});
  const hopper=mesh(new THREE.CylinderGeometry(.62,.30,.43,24,1,true),steel,chute.A.x,chute.A.y+.22,chute.A.z);g.add(hopper);
  const rim=mesh(new THREE.TorusGeometry(.62,.026,8,32),steel,chute.A.x,chute.A.y+.435,chute.A.z);rim.rotation.x=Math.PI/2;g.add(rim);
  const side=new THREE.Vector3(direction.z,0,-direction.x).normalize().multiplyScalar(.46);
  function timber(a,b,width=.09){const delta=new THREE.Vector3().subVectors(b,a);const m=mesh(new THREE.BoxGeometry(width,delta.length(),width),M.woodDark);m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());g.add(m);}
  for(const t of [.10,.53,.91]){
    const c=chute.A.clone().lerp(chute.B,t);const top=Math.max(.2,c.y-.06);
    for(const sign of [-1,1]){const x=c.x+side.x*sign,z=c.z+side.z*sign;timber(new THREE.Vector3(x,0,z),new THREE.Vector3(x,top,z),.11);}
    const a=new THREE.Vector3(c.x-side.x,.25,c.z-side.z),b=new THREE.Vector3(c.x+side.x,top-.08,c.z+side.z);timber(a,b,.07);
    timber(new THREE.Vector3(c.x-side.x,top-.08,c.z-side.z),new THREE.Vector3(c.x+side.x,.25,c.z+side.z),.07);
  }
  scene.add(g);chute.group=g;
  // Stand entirely beside the field; never coplanar with its soil rows.
  chute.ring=zoneRing(chute.zone,1.02,"#e3c58b");chute.ring.position.y=.18;
  obstacles.push({x:chute.A.x,z:chute.A.z,r:.62});chute.built=true;
}

/* ---------- player / helper ---------- */
function makeCarrier(obj, cap) { return { obj, items: [], cap }; }
const countOf = (c, type) => c.items.reduce((n, i) => n + (i.type === type ? 1 : 0), 0);
const canTake = (c, type) => countOf(c, type) < (c.cap[type] || 0);
const STACK_H = { pumpkin: 0.55, pie: 0.15, bean: 0.34, ground: 0.3, wheat: 0.3, sugar: 0.3, water: 0.32, bread: 0.22 };
const SIDE = { pumpkin: 0, bean: 0, wheat: 0, sugar: 0, pie: 1, ground: 1, water: 1, bread: 1 }; // 0 = on the back, 1 = in the hands
function slotPos(carrier, idx, out) {
  const type = carrier.items[idx] ? carrier.items[idx].type : "pumpkin";
  const side = SIDE[type];
  const cap = carrier.cap;
  const twoCols = (side ? Math.max(cap.pie || 0, cap.ground || 0, cap.water || 0, cap.bread || 0) : Math.max(cap.pumpkin || 0, cap.bean || 0, cap.wheat || 0, cap.sugar || 0)) > 6;
  const ys = [0, 0];
  let k = 0;
  for (let i = 0; i < idx; i++) {
    const t = carrier.items[i].type;
    if (SIDE[t] !== side) continue;
    ys[twoCols ? k % 2 : 0] += STACK_H[t];
    k++;
  }
  const col = twoCols ? k % 2 : 0;
  const x = twoCols ? (col ? 0.2 : -0.2) : 0;
  if (side) out.set(x, 0.95 + ys[col], 0.42);
  else out.set(x, 1.25 + ys[col], -0.45);
  return carrier.obj.localToWorld(out);
}
function pushCarry(carrier, type, m, from) {
  const item = { type, mesh: m, flying: true };
  carrier.items.push(item);
  scene.add(m);
  m.position.copy(from);
  const s = type === "pumpkin" ? 0.85 : 1;
  m.scale.setScalar(s);
  fly(m, from, () => slotPos(carrier, Math.max(0, carrier.items.indexOf(item)), tmpV2), 0.3, () => { item.flying = false; }, 0.9);
}
function takeCarry(carrier, type) {
  for (let i = carrier.items.length - 1; i >= 0; i--) {
    const it = carrier.items[i];
    if (it.type === type && !it.flying) {
      carrier.items.splice(i, 1);
      return it.mesh;
    }
  }
  return null;
}
function updateCarrier(c) {
  c.obj.updateMatrixWorld();
  c.items.forEach((it, i) => {
    if (it.flying) return;
    slotPos(c, i, it.mesh.position);
    it.mesh.rotation.y = c.obj.rotation.y;
  });
}

function makeCharacter(isHelper) {
  const obj = new THREE.Group();
  let model, mixer = null, action = null;
  if (!isHelper && visualPack.has(settings.hero)) {
    model = prep(cloneVisual(settings.hero), heroHeight(settings.hero));
    ({mixer,action}=animateVisual(model,settings.hero));
  } else if (assets.farmer) {
    model = isHelper ? SkeletonUtils.clone(assets.farmer) : assets.farmer;
    if (assets.walk) {
      mixer = new THREE.AnimationMixer(model);
      action = mixer.clipAction(assets.walk);
      action.play();
    }
  } else {
    model = makeFallbackFarmer(isHelper ? "#3d85c6" : "#c8432f");
  }
  obj.add(model);
  scene.add(obj);
  return { obj, model, mixer, action, bobT: 0 };
}
function animateChar(ch, moving, dt) {
  if(updateAlmaMotion(ch,moving,dt))return;
  if (ch.mixer && ch.action) {
    if (moving) ch.action.timeScale = 1.3;
    else { ch.action.timeScale = 0; ch.action.time = 0; }
    ch.mixer.update(dt);
  } else {
    ch.bobT += dt * (moving ? 12 : 0);
    ch.model.position.y = moving ? Math.abs(Math.sin(ch.bobT)) * 0.08 : 0;
  }
}
function faceDir(obj, dx, dz, dt) {
  const target = Math.atan2(dx, dz);
  let diff = target - obj.rotation.y;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  obj.rotation.y += diff * Math.min(1, dt * 12);
}
function moveTo(obj, x, z, speed, dt, stop) {
  const dx = x - obj.position.x, dz = z - obj.position.z;
  const d = Math.hypot(dx, dz);
  if (d <= stop) return true;
  const st = Math.min(d - stop * 0.5, speed * dt);
  obj.position.x += (dx / d) * st;
  obj.position.z += (dz / d) * st;
  faceDir(obj, dx, dz, dt);
  return false;
}
function collide(p) {
  const B = world.village && player && p === player.obj.position ? VBOUNDS : BOUNDS;
  for (const o of obstacles) {
    const dx = p.x - o.x, dz = p.z - o.z;
    const d = Math.hypot(dx, dz);
    if (d < o.r && d > 1e-4) {
      p.x = o.x + (dx / d) * o.r;
      p.z = o.z + (dz / d) * o.r;
    }
  }
  p.x = Math.min(B.x1, Math.max(B.x0, p.x));
  p.z = Math.min(B.z1, Math.max(B.z0, p.z));
}

let player = null;
const helpers = [];
const sellers = [];

function harvest(plot, carrier) {
  plot.growth = 0;
  const from = tmpV.set(plot.x, 0.4, plot.z).clone();
  pushCarry(carrier, "pumpkin", makePumpkin(true), from);
}
const hasRoom = (o) => o && o.built && !o.broken && o.input + o.inFlight < ovenMax();
function dropPumpkin(carrier, dest) {
  const isChute = !!(dest && dest.A);
  const o = isChute ? dest.oven : dest;
  if (!hasRoom(o)) return false;
  const m = takeCarry(carrier, "pumpkin");
  if (!m) return false;
  o.inFlight++;
  const done = () => { scene.remove(m); o.inFlight--; o.input++; };
  if (isChute) {
    const ch = dest;
    const top = ch.A.clone(); top.y += 0.5;
    const entry=ch.A.clone(); entry.y+=.03;
    const exit=ch.B.clone(); exit.y+=.03;
    fly(m,m.position,top,.3,()=>fly(m,top,entry,.18,()=>fly(m,entry,exit,.9,()=>fly(m,exit,o.mouth,.3,done,.3),0),0),.6);
  } else {
    fly(m, m.position, o.mouth, 0.35, done, 0.8);
  }
  return true;
}
function dropBean(carrier) {
  if (!mill.built || mill.broken || mill.input + mill.inFlight >= CFG.millMax) return false;
  const m = takeCarry(carrier, "bean");
  if (!m) return false;
  mill.inFlight++;
  fly(m, m.position, mill.mouth, 0.35, () => { scene.remove(m); mill.inFlight--; mill.input++; }, 0.8);
  return true;
}
function deliverPie(carrier) {
  if (counter.broken) return false;
  if (counter.pies.length + counter.inFlight >= CFG.counterMax) return false;
  const m = takeCarry(carrier, "pie");
  if (!m) return false;
  counter.inFlight++;
  const target = counterSlot(counter.pies.length + counter.inFlight - 1, new THREE.Vector3());
  fly(m, m.position, target, 0.3, () => { counter.inFlight--; counter.pies.push(m); layoutCounter(); }, 0.7);
  return true;
}
// where a pumpkin carrier should go: [zone, dest] or null when every oven is full
function pumpkinDest(pos, prefer) {
  const opts = [];
  for (const o of ovens) {
    if (!hasRoom(o)) continue;
    const ch = chutes.find((x) => x.built && !x.broken && x.oven === o);
    if (ch) opts.push([ch.zone, ch, o]);
    else opts.push([o.zone, o, o]);
  }
  if (!opts.length) return null;
  const pref = opts.find((x) => x[2] === prefer);
  if (pref) return pref;
  opts.sort((a, b) => dist2(pos.x, pos.z, a[0].x, a[0].z) - dist2(pos.x, pos.z, b[0].x, b[0].z));
  return opts[0];
}

function addWorker(name, x, z) {
  const ch = makeCharacter(true);
  ch.obj.position.set(x, 0, z);
  ch.model.scale.multiplyScalar(0.9);
  const tag = makeLabel(1.9);
  tag.userData.set([name]);
  tag.position.set(0, 2.3, 0);
  ch.obj.add(tag);
  const zzz = makeLabel(1.8);
  zzz.userData.set(["💤 zzz"]);
  zzz.position.set(0.5, 2.9, 0);
  zzz.visible = false;
  ch.obj.add(zzz);
  ch.zzz = zzz;
  ch.name = name;
  const sickTag = makeLabel(1.6);
  sickTag.userData.set(["🤒 krank"]);
  sickTag.position.set(0, 2.9, 0);
  sickTag.visible = false;
  ch.obj.add(sickTag);
  ch.sickTag = sickTag;
  ch.sick = 0;
  ch.inside = false;
  return ch;
}
function spawnHelper(home) {
  const ch = addWorker(home === 0 ? "Helfer" : "Helfer 2", home === 0 ? 4.4 : -4.4, home === 0 ? 3.6 : 5.4);
  helpers.push({ ...ch, kind: "helper", home, carrier: makeCarrier(ch.obj, { pumpkin: CFG.helperCap, pie: 0 }), state: "seek", plot: null, dropT: 0 });
}
function spawnSeller(home) {
  const o = ovens[home];
  const ch = addWorker(home === 0 ? "Verkäufer" : "Verkäufer 2", o.zone.x + 0.8, o.zone.z);
  sellers.push({ ...ch, kind: "seller", home, carrier: makeCarrier(ch.obj, { pumpkin: 0, pie: CFG.sellerCap }), state: "collect", actT: 0, waitT: 0 });
}
function updateHelper(h, dt) {
  const c = h.carrier;
  const field = fields[h.home] || fields[0];
  const myOven = ovens[h.home] && ovens[h.home].built ? ovens[h.home] : ovens[0];
  const myChute = chutes.find((x) => x.built && !x.broken && x.oven === myOven);
  const n = countOf(c, "pumpkin");
  let moving = false;
  if (h.state === "seek") {
    if (n >= c.cap.pumpkin) {
      if (h.plot && h.plot.reserved === h) h.plot.reserved = null;
      h.plot = null;
      h.state = "deliver";
    } else {
      if (!h.plot || h.plot.growth < 1 || h.plot.reserved !== h) {
        if (h.plot && h.plot.reserved === h) h.plot.reserved = null;
        h.plot = nearestRipe(h.obj.position, h, field);
        if (h.plot) h.plot.reserved = h;
      }
      if (h.plot) {
        h.waitT = 0;
        moving = !moveTo(h.obj, h.plot.x, h.plot.z, 3.8 * WS(), dt, 0.5);
        if (!moving) { harvest(h.plot, c); h.plot.reserved = null; h.plot = null; }
      } else {
        // nothing ripe: wait inside the own field; leave with a partial load only after a while
        moving = !moveTo(h.obj, field.cx, field.cz, 3.8 * WS(), dt, 0.4);
        if (n > 0) {
          h.waitT = (h.waitT || 0) + dt;
          if (h.waitT > 6) h.state = "deliver";
        }
      }
    }
  } else {
    const tgt = myChute ? myChute.zone : myOven.zone;
    moving = !moveTo(h.obj, tgt.x, tgt.z, 3.8 * WS(), dt, 0.6);
    if (!moving) {
      h.dropT -= dt;
      if (h.dropT <= 0) {
        h.dropT = 0.12;
        dropPumpkin(c, myChute || myOven); // waits here while the oven is full
      }
    }
    if (!countOf(c, "pumpkin")) { h.state = "seek"; h.waitT = 0; }
  }
  collide(h.obj.position);
  animateChar(h, moving, dt);
  updateCarrier(c);
}
function updateSeller(s, dt) {
  const c = s.carrier;
  const o = ovens[s.home] && ovens[s.home].built ? ovens[s.home] : ovens[0];
  let moving = false;
  const nPie = countOf(c, "pie");
  if (s.state === "collect") {
    // fill up to 12 at the own oven, then deliver
    if (!canTake(c, "pie")) s.state = "deliver";
    else {
      moving = !moveTo(s.obj, o.zone.x + 0.8, o.zone.z, 4.0 * WS(), dt, 0.5);
      if (!moving) {
        if (o.tray.length) {
          s.waitT = 0;
          s.actT -= dt;
          if (s.actT <= 0) {
            s.actT = 0.1;
            const m = o.tray.pop();
            pushCarry(c, "pie", m, m.position.clone());
          }
        } else if (nPie > 0) {
          s.waitT += dt;
          const baking = o.input > 0 || o.inFlight > 0 || o.trayIn > 0;
          if (s.waitT > (baking ? 10 : 4)) s.state = "deliver";
        }
      }
    }
  } else {
    const dz = s.home === 0 ? -0.9 : 0.9;
    moving = !moveTo(s.obj, counter.zone.x, counter.zone.z + dz, 4.0 * WS(), dt, 0.6);
    if (!moving) {
      s.actT -= dt;
      if (s.actT <= 0) {
        s.actT = 0.1;
        deliverPie(c);
        if (!countOf(c, "pie")) { s.state = "collect"; s.waitT = 0; }
      }
    }
  }
  collide(s.obj.position);
  animateChar(s, moving, dt);
  updateCarrier(c);

}

/* ============================== effects ============================== */
const flyers = [];
function fly(m, from, to, dur, done, arc = 1) {
  flyers.push({ m, from: from.clone(), to: typeof to === "function" ? to : () => to, t: 0, dur, done, arc });
}
function updateFlyers(dt) {
  for (let i = flyers.length - 1; i >= 0; i--) {
    const f = flyers[i];
    f.t += dt;
    const k = Math.min(1, f.t / f.dur);
    const e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    const to = f.to();
    f.m.position.lerpVectors(f.from, to, e);
    f.m.position.y += Math.sin(Math.PI * k) * f.arc;
    if (k >= 1) {
      flyers.splice(i, 1);
      if (f.done) f.done(f.m);
    }
  }
}
const puffs = [];
const puffGeo = new THREE.SphereGeometry(0.25, 8, 6);
const puffPool = [];
function puff(x, y, z) {
  const m = puffPool.pop() || new THREE.Mesh(puffGeo, new THREE.MeshBasicMaterial({ color: "#f4ece0", transparent: true, opacity: 0.7, depthWrite: false }));
  m.scale.setScalar(1);
  m.material.opacity = 0.7;
  m.position.set(x + rand(-0.1, 0.1), y, z + rand(-0.1, 0.1));
  scene.add(m);
  puffs.push({ m, t: 0 });
}
const confetti = [];
const confGeo = new THREE.BoxGeometry(0.12, 0.04, 0.08);
function burst(x, z) {
  for (let i = 0; i < 46; i++) {
    const m = new THREE.Mesh(confGeo, new THREE.MeshBasicMaterial({ color: pick(["#5aa9e6", "#f08a24", "#f5c542", "#e76f51", "#81b29a"]) }));
    m.position.set(x, 0.6, z);
    scene.add(m);
    confetti.push({ m, v: new THREE.Vector3(rand(-3, 3), rand(5, 8), rand(-3, 3)), t: 0 });
  }
}
const leaves = [];
function buildLeaves() {
  const geo = new THREE.PlaneGeometry(0.18, 0.12);
  for (let i = 0; i < 60; i++) {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: pick(["#e8742a", "#d9482b", "#f2b33d", "#b5541c"]), side: THREE.DoubleSide }));
    m.position.set(rand(-18, 18), rand(0, 9), rand(-14, 14));
    scene.add(m);
    leaves.push({ m, ph: rand(0, 6), sp: rand(0.5, 1.0) });
  }
}
function updateEffects(dt, t) {
  for (let i = puffs.length - 1; i >= 0; i--) {
    const p = puffs[i];
    p.t += dt;
    p.m.position.y += dt * 1.2;
    p.m.scale.setScalar(1 + p.t * 1.5);
    p.m.material.opacity = Math.max(0, 0.7 - p.t * 0.45);
    if (p.t > 1.6) { scene.remove(p.m); if (puffPool.length < 40) puffPool.push(p.m); else p.m.material.dispose(); puffs.splice(i, 1); }
  }
  for (let i = confetti.length - 1; i >= 0; i--) {
    const c = confetti[i];
    c.t += dt;
    c.v.y -= 14 * dt;
    c.m.position.addScaledVector(c.v, dt);
    c.m.rotation.x += dt * 8; c.m.rotation.z += dt * 6;
    if (c.m.position.y < 0.05) { c.m.position.y = 0.05; c.v.set(0, 0, 0); }
    if (c.t > 2.2) { scene.remove(c.m); c.m.material.dispose(); confetti.splice(i, 1); }
  }
  for (const l of leaves) {
    l.m.position.y -= dt * l.sp;
    l.m.position.x += Math.sin(t * 1.3 + l.ph) * dt * 0.7;
    l.m.rotation.x += dt * 1.7; l.m.rotation.y += dt * 1.1;
    if (l.m.position.y < 0.02) {
      l.m.position.set(camFocus.x + rand(-16, 16), rand(7, 10), camFocus.z + rand(-12, 10));
    }
  }
}

/* ============================== upgrades ============================== */
let toastTimer = 0;
function moneyPop(v) {
  const pill = document.getElementById("money");
  if (!pill || !v) return;
  const r = pill.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "money-pop";
  setRich(el, `+${Math.round(v).toLocaleString("de-DE")} 🪙`);
  el.style.left = r.left + r.width * 0.55 + "px"; el.style.top = r.bottom + 4 + "px";
  document.body.append(el);
  setTimeout(() => el.remove(), 1300);
}
function giveVillageMoney(v) {
  const amt = Math.min(v, Math.max(0, goldCap() - save.money));
  save.money += amt;
  save.dayRevenue = (save.dayRevenue || 0) + v;
  dirty = true;
  moneyPop(v);
}
const engine = { osc: null, osc2: null, lfo: null, filt: null, gain: null, offT: 0, rpm: 0 };
// soft, muffled engine: idle while sitting in the truck, two gears while driving, off when you get out
function engineUpdate(active, speed, dt) {
  if (!actx) return;
  const on = active && settings.sfx;
  if (on && !engine.osc) {
    const t0 = actx.currentTime;
    engine.osc = actx.createOscillator(); engine.osc.type = "triangle"; engine.osc.frequency.value = 34;
    engine.osc2 = actx.createOscillator(); engine.osc2.type = "sine"; engine.osc2.frequency.value = 17;
    engine.lfo = actx.createOscillator(); engine.lfo.type = "sine"; engine.lfo.frequency.value = 8;
    const lfoG = actx.createGain(); lfoG.gain.value = 1.5;
    engine.lfo.connect(lfoG); lfoG.connect(engine.osc.frequency);
    engine.filt = actx.createBiquadFilter(); engine.filt.type = "lowpass"; engine.filt.frequency.value = 160; engine.filt.Q.value = 0.5;
    const sub = actx.createGain(); sub.gain.value = 0.9;
    engine.gain = actx.createGain(); engine.gain.gain.setValueAtTime(0, t0);
    engine.osc.connect(engine.filt); engine.osc2.connect(sub); sub.connect(engine.filt);
    engine.filt.connect(engine.gain); engine.gain.connect(audioBuses() || actx.destination);
    engine.osc.start(); engine.osc2.start(); engine.lfo.start();
    engine.offT = 0; engine.rpm = 0;
  }
  if (!engine.osc) return;
  // two gears: rpm climbs within a gear and drops when shifting at ~45 % top speed
  const sp = Math.min(1, Math.abs(speed) / 15);
  const want = sp < 0.45 ? sp / 0.45 : (sp - 0.45) / 0.55 * 0.8 + 0.25;
  engine.rpm += (want - engine.rpm) * Math.min(1, (dt || 0.016) * 4);
  const r = engine.rpm, t = actx.currentTime;
  engine.gain.gain.setTargetAtTime(on ? 0.018 + 0.014 * r : 0, t, on ? 0.2 : 0.35);
  engine.osc.frequency.setTargetAtTime(34 + 34 * r, t, 0.15);
  engine.osc2.frequency.setTargetAtTime(17 + 17 * r, t, 0.15);
  engine.lfo.frequency.setTargetAtTime(8 + 8 * r, t, 0.2);
  engine.filt.frequency.setTargetAtTime(160 + 220 * r, t, 0.2);
  if (on) engine.offT = 0;
  else if ((engine.offT += dt || 0.016) > 1.5) {
    try { engine.osc.stop(); engine.osc2.stop(); engine.lfo.stop(); engine.gain.disconnect(); } catch (e) {}
    engine.osc = null;
  }
}
function toast(text) {
  const el = document.getElementById("toast");
  setRich(el, text);
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}
function own(id, silent) {
  if (save.owned[id]) return;
  const u = UPGRADES.find((x) => x.id === id);
  save.owned[id] = true;
  save.paid[id] = u.cost;
  if (id === "chute") buildChute(chutes[0]);
  if (id === "helper") spawnHelper(0);
  if (id === "oven2") { buildOven(ovens[1]); buildChute(chutes[1]); }
  if (id === "helper2") spawnHelper(1);
  if (id === "seller") spawnSeller(0);
  if (id === "seller2") spawnSeller(1);
  if (id === "field2") {
    if (lockedField) { scene.remove(lockedField); lockedField = null; }
    buildField(-8, 7);
  }
  if (id === "oven") turbo = true;
  if (id === "tent") buildTent();
  if (id === "coffeeHelper") spawnCoffeeWorker("coffeeHelper");
  if (id === "coffeeSeller") spawnCoffeeWorker("coffeeSeller");
  if (id === "coffeeHelper2") spawnCoffeeWorker("coffeeHelper", 1);
  if (id === "millAuto") buildModernMill();
  if (id === "cart") buildCart();
  if (id === "coffeeV2") applySellerCap();
  if (id === "forge") buildForge();
  if (id === "bakery") buildBakery();
  if (id === "wheat") buildCrop("wheat");
  if (id === "sugar") buildCrop("sugar");
  if (id === "well") buildWell();
  if (id === "tractor") buildTractor();
  if (id === "vanBig" && van) { van.cap = vanCap(); swapVanModel(); }
  if (VUP_BUILD[id]) buildVUp(id);
  if (id === "bank") { if (!silent) save.wood = Math.max(0, save.wood - 150); buildBank(silent); }
  if (id === "cafe") buildCafe();
  if (id === "barista") buildBarista();
  if (id === "chainsaw") buildChainsaw();
  if (id === "seating") buildSeating();
  if (id === "coffee2") buildCoffeeField(-20.5, 15.5, true);
  if (id === "clinic") buildClinic();
  if (id === "houses") buildHouses();
  if (id === "bunny") buildBunny();
  if (id === "shop2") { upgradeShop(); expandWorld(); coffee.built = true; applyLevel(); }
  if (pads[id]) pads[id].g.visible = false;
  if (!silent) {
    toast(`✨ ${u.name} freigeschaltet!`);
    sfx.buy();
    burst(u.x, u.z);
    persist();
  }
}

/* ============================== coffee (shop level 2) ============================== */
function makeBeanSack() {
  const g = new THREE.Group();
  g.add(mesh(cg("Cylinder", 0.17, 0.2, 0.3, 8), cmat("#a87c4f"), 0, 0.15, 0));
  for (let i = 0; i < 4; i++) g.add(mesh(cg("Sphere", 0.06, 6, 4), cmat("#4a2a17"), Math.cos(i * 1.6) * 0.08, 0.32, Math.sin(i * 1.6) * 0.08));
  return g;
}
function makeGroundBag() {
  const g = new THREE.Group();
  g.add(mesh(cg("Box", 0.3, 0.28, 0.2), cmat("#d8b98a"), 0, 0.14, 0));
  g.add(mesh(cg("Box", 0.31, 0.07, 0.21), cmat("#5a3420"), 0, 0.15, 0));
  return g;
}
function makeCup() {
  const g = new THREE.Group();
  g.add(mesh(cg("Cylinder", 0.11, 0.09, 0.2, 10), M.white, 0, 0.1, 0));
  g.add(mesh(cg("Cylinder", 0.1, 0.1, 0.02, 10), cmat("#5a3420"), 0, 0.2, 0));
  const h = mesh(cg("Torus", 0.05, 0.015, 6, 10), M.white, 0.12, 0.1, 0);
  g.add(h);
  return g;
}
const coffee = { plots: [], built: false };
const mill = {
  x: -20.5, z: 8.4, input: 0, inFlight: 0, tray: [], trayIn: 0, grindT: 0, built: false, sails: null, label: null,
  zone: new THREE.Vector3(-20.5, 0, 5.5), mouth: new THREE.Vector3(-20.5, 1.2, 7.0), trayPos: new THREE.Vector3(-18.2, 0, 7.2),
};
function millSlot(i, out) {
  return out.set(mill.trayPos.x + (i % 2 ? 0.22 : -0.22), 0.76 + Math.floor(i / 2) * 0.3, mill.trayPos.z);
}
function buildCoffeeField(cx, cz, second) {
  const fieldIdx = second ? 1 : 0;
  const dirt = mesh(new THREE.BoxGeometry(6.4, 0.14, 7.4), mat("#7a4e2e"), cx, 0.02, cz);
  dirt.castShadow = false;
  scene.add(dirt);
  if (!second) { coffee.dirt = dirt; coffee.dirtMat = dirt.material; coffee.cx = cx; coffee.cz = cz; }
  const leafM = mat("#3f7d3a"), leafM2 = mat("#4f9446"), cherryM = mat("#c8261f");
  const cherryG = new THREE.SphereGeometry(0.07, 6, 4);
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 3; c++) {
      const x = cx + (c - 1) * 1.9, z = cz + (r - 1.5) * 1.75;
      const holder = new THREE.Group();
      holder.position.set(x, 0.1, z);
      let cherries;
      const cb = nm("Coffee_Bush_Ripe_01", 0.92, rand(0, 6));
      if (cb) {
        holder.position.y = 0.09;
        holder.add(cb);
        cherries = cb.getObjectByName("Coffee_Cherries");
        cherries.traverse((o) => { if (o.isMesh) o.castShadow = false; });
      } else {
        for (let k = 0; k < 3; k++) holder.add(mesh(new THREE.IcosahedronGeometry(rand(0.32, 0.42), 0), k % 2 ? leafM : leafM2, rand(-0.2, 0.2), 0.35 + k * 0.22, rand(-0.2, 0.2)));
        cherries = new THREE.Group();
        for (let k = 0; k < 9; k++) {
          const a = rand(0, Math.PI * 2);
          cherries.add(mesh(cherryG, cherryM, Math.cos(a) * 0.38, rand(0.3, 0.85), Math.sin(a) * 0.38));
        }
        holder.add(cherries);
      }
      scene.add(holder);
      coffee.plots.push({ x, z, holder, cherries, growth: rand(0.3, 1), f: fieldIdx });
    }
  const sign = makeLabel(2.2);
  sign.userData.set(["Kaffee ☕"]);
  sign.position.set(cx + 4.0, 1.8, cz - 3.6);
  scene.add(sign);
}
function buildMill() {
  const g = new THREE.Group();
  g.position.set(mill.x, 0, mill.z);
  g.add(mesh(new THREE.CylinderGeometry(1.0, 1.35, 3.0, 10), mat("#e9dcc3"), 0, 1.5, 0));
  g.add(mesh(new THREE.ConeGeometry(1.25, 1.2, 10), M.roof, 0, 3.6, 0));
  g.add(mesh(new THREE.BoxGeometry(0.8, 1.3, 0.12), M.woodDark, 0, 0.65, -1.2));
  for (const y of [1.6, 2.4]) g.add(mesh(new THREE.BoxGeometry(0.4, 0.4, 0.1), mat("#6fa8d6"), 0.5, y, -1.08));
  const hub = new THREE.Group();
  hub.position.set(0, 3.0, 1.25);
  const sailM = mat("#f6efe2"), armM = M.woodDark;
  for (let i = 0; i < 4; i++) {
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    arm.add(mesh(new THREE.BoxGeometry(0.12, 2.3, 0.08), armM, 0, 1.15, 0));
    arm.add(mesh(new THREE.BoxGeometry(0.55, 1.6, 0.04), sailM, 0.32, 1.45, 0));
    hub.add(arm);
  }
  hub.add(mesh(new THREE.SphereGeometry(0.18, 8, 6), armM, 0, 0, 0));
  g.add(hub);
  scene.add(g);
  clearDecorAround(mill.x, mill.z, 2.4);
  mill.group = g;
  mill.sails = hub;
  obstacles.push({ x: mill.x, z: mill.z, r: 1.6 });
  const t = new THREE.Group();
  t.position.copy(mill.trayPos);
  t.add(mesh(new THREE.BoxGeometry(1.0, 0.08, 0.8), M.wood, 0, 0.72, 0));
  for (const [x, z] of [[-0.42, -0.32], [0.42, -0.32], [-0.42, 0.32], [0.42, 0.32]]) t.add(mesh(new THREE.BoxGeometry(0.08, 0.72, 0.08), M.woodDark, x, 0.36, z));
  scene.add(t);
  obstacles.push({ x: mill.trayPos.x, z: mill.trayPos.z, r: 0.6 });
  mill.label = makeLabel(3.2);
  mill.label.position.set(mill.x, 5.0, mill.z);
  scene.add(mill.label);
  zoneRing(mill.zone, 1.3, "#e0c39a");
  mill.built = true;
}
function buildModernMill() {
  if (mill.group) mill.group.visible = false;
  const g = new THREE.Group();
  g.position.set(mill.x, 0, mill.z);
  const steel = new THREE.MeshStandardMaterial({ color: "#c9d3dc", metalness: 0.75, roughness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: "#3d4a57", metalness: 0.6, roughness: 0.4 });
  const blue = new THREE.MeshStandardMaterial({ color: "#3b82c4", metalness: 0.4, roughness: 0.4 });
  g.add(mesh(new THREE.BoxGeometry(2.8, 0.35, 2.8), mat("#b7b2a8"), 0, 0.17, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.0, 1.0, 2.4, 20), steel, 0, 1.55, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.03, 1.03, 0.28, 20), blue, 0, 1.2, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.03, 1.03, 0.12, 20), blue, 0, 2.6, 0));
  const hopper = mesh(new THREE.CylinderGeometry(1.1, 0.45, 0.9, 20), new THREE.MeshStandardMaterial({ color: "#f5b82e", metalness: 0.3, roughness: 0.5 }), 0, 3.2, 0);
  g.add(hopper);
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 10), dark, 0.75, 3.2, -0.55));
  // control box with lamp
  g.add(mesh(new THREE.BoxGeometry(0.6, 0.8, 0.35), dark, -1.05, 1.0, -0.9));
  g.add(mesh(new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshStandardMaterial({ color: "#5cff7a", emissive: "#3dff5a", emissiveIntensity: 1.5 }), -1.05, 1.5, -0.9));
  // spinning gear on the front
  const gear = new THREE.Group();
  gear.position.set(0, 1.65, 1.05);
  gear.add(mesh(new THREE.TorusGeometry(0.42, 0.09, 8, 20), dark, 0, 0, 0));
  for (let i = 0; i < 8; i++) {
    const tooth = mesh(new THREE.BoxGeometry(0.14, 0.2, 0.12), dark, Math.cos((i / 8) * Math.PI * 2) * 0.52, Math.sin((i / 8) * Math.PI * 2) * 0.52, 0);
    tooth.rotation.z = (i / 8) * Math.PI * 2;
    gear.add(tooth);
  }
  gear.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.2, 10), blue, 0, 0, 0));
  gear.children[gear.children.length - 1].rotation.x = Math.PI / 2;
  g.add(gear);
  scene.add(g);
  mill.group = g;
  mill.sails = gear;
  if (mill.label) mill.label.position.y = 4.6;
  const st = structures.find((x) => x.id === "mill");
  if (st) st.name = "Auto-Mühle";
}
function expandWorld() {
  // clear the old western border (fence, trees, flowers) to make room
  // only remove scenery (trees, fences, flowers …) – never pads, labels or game objects
  for (const o of [...scene.children]) {
    if (!o.userData.decor && !o.userData.fence) continue;
    const { x, z } = o.position;
    if (x < -12.2 && x > -32 && z > -14 && z < 15.5) scene.remove(o);
  }
  hideDecor((x, z) => x < -12.2 && x > -32 && z > -14 && z < 15.5);
  BOUNDS.x0 = -26;
  const postG = new THREE.BoxGeometry(0.14, 0.8, 0.14);
  const fence = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 1.6));
    for (let i = 0; i <= n; i++) { const pm = mesh(postG, M.woodDark, x0 + ((x1 - x0) * i) / n, 0.4, z0 + ((z1 - z0) * i) / n); pm.userData.fence = true; scene.add(pm); }
    for (const y of [0.35, 0.65]) {
      const rail = mesh(new THREE.BoxGeometry(0.06, 0.08, len), M.wood, (x0 + x1) / 2, y, (z0 + z1) / 2);
      rail.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      rail.userData.fence = true;
      scene.add(rail);
    }
  };
  fence(-27.2, -12.6, -27.2, 13.8);
  fence(-27.2, 13.8, -14.2, 13.8);
  fence(-27.2, -12.6, -11, -12.6);
  buildPathStage("west");
  for (const [x, z] of [[-29.5, -9], [-30, -1], [-29.5, 7], [-30, 14], [-24, 16], [-18, 16.5], [-23, -15], [-16, -15.5], [-31, 3.5], [-28, -14]]) {
    if (!assets.trees.length) break;
    if (!treeAllowed(x, z)) continue;
    const t = pick(assets.trees).clone();
    t.position.set(x, 0, z);
    t.rotation.y = rand(0, 6);
    t.scale.setScalar(rand(0.9, 1.2));
    addDecoTree(t);
  }
  for (const [x, z] of [[-25.5, 11.5], [-25.6, -10.8], [-15.6, 11.8]]) {
    const hb = nm("Hay_Bale_Round_01", 0.85, rand(0, 3));
    if (hb) { hb.position.set(x, 0, z); scene.add(hb); }
    else {
      const b = mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.9, 12), M.hay, x, 0.55, z);
      b.rotation.z = Math.PI / 2;
      scene.add(b);
    }
  }
  buildCoffeeField(-20.5, -3);
  buildMill();
}
function upgradeShop() {
  counter.lv2 = true;
  CFG.counterMax = 36;
  if (counter.group) scene.remove(counter.group);
  if (counter.sign) scene.remove(counter.sign);
  for (let i = obstacles.length - 1; i >= 0; i--) if (obstacles[i].tag === "counter") obstacles.splice(i, 1);
  // serving shelf in front of the truck
  const shelf = new THREE.Group();
  shelf.position.set(8.2, 0, 0);
  shelf.add(mesh(new THREE.BoxGeometry(0.9, 1.0, 3.6), M.wood, 0, 0.5, 0));
  shelf.add(mesh(new THREE.BoxGeometry(1.1, 0.08, 3.8), M.woodDark, 0, 1.04, 0));
  scene.add(shelf);
  obstacles.push({ x: 8.2, z: -1.1, r: 0.6 }, { x: 8.2, z: 0, r: 0.6 }, { x: 8.2, z: 1.1, r: 0.6 });
  let truck;
  if (assets.truck) truck = assets.truck;
  else {
    truck = new THREE.Group();
    truck.add(mesh(new THREE.BoxGeometry(2.2, 2.2, 4.4), mat("#e8dcc4"), 0, 1.5, 0));
    truck.add(mesh(new THREE.BoxGeometry(2.25, 0.5, 4.45), mat("#4fa3a5"), 0, 0.65, 0));
    for (const z of [-1.4, 1.4]) for (const x of [-1.1, 1.1]) {
      const w = mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14), M.dark, x, 0.42, z);
      w.rotation.z = Math.PI / 2;
      truck.add(w);
    }
    truck.add(mesh(new THREE.BoxGeometry(0.05, 1.0, 2.4), M.dark, -1.12, 1.7, 0));
  }
  truck.position.set(10.1, 0.03, 0);
  clearDecorAround(10.1, 0, 3.0);
  scene.add(truck);
  counter.truck = truck;
  for (const z of [-1.5, 0, 1.5]) obstacles.push({ x: 10.1, z, r: 1.25, tag: "truck" });
  counter.zone.set(6.7, 0, 0);
  counter.queueX = 12.6;
  counter.label = makeLabel(3.4);
  counter.label.position.set(9.4, 4.1, 0);
  scene.add(counter.label);
  layoutCounter();
  layoutCups();
}
function cupSlot(i, out) {
  return out.set(8.2, 1.08 + Math.floor(i / 3) * 0.22, 0.55 + (i % 3) * 0.5);
}
function layoutCups() {
  counter.cups.forEach((m, i) => cupSlot(i, m.position));
}
function deliverGround(carrier) {
  if (!counter.lv2 || counter.broken || counter.ground + counter.groundIn >= groundMax()) return false;
  const m = takeCarry(carrier, "ground");
  if (!m) return false;
  counter.groundIn++;
  fly(m, m.position, new THREE.Vector3(9.1, 1.6, 0.2), 0.35, () => { scene.remove(m); counter.groundIn--; counter.ground++; }, 0.8);
  return true;
}
function updateCoffee(dt, t) {
  if (coffee.built || mill.built) {
    for (const p of coffee.plots) {
      if (coffee.broken) { p.growth = 0; p.cherries.visible = false; continue; }
      p.growth = Math.min(1, p.growth + dt / coffeeGrow());
      if (NM.Coffee_Bush_Ripe_01) p.cherries.visible = p.growth >= 0.999; // red cherries = ready to pick
      else {
        p.cherries.visible = p.growth > 0.25;
        p.cherries.scale.setScalar(0.4 + 0.6 * p.growth);
        p.cherries.children.forEach((ch, i) => { ch.visible = i < Math.ceil(p.growth * 9); });
      }
      if (p.growth >= 1) p.holder.rotation.y = Math.sin(t * 3 + p.x) * 0.05;
    }
  }
  if (mill.built) {
    mill.sails.rotation.z += dt * (mill.input > 0 ? 2.2 : 0.5);
    if (!mill.broken && mill.input > 0 && mill.tray.length + mill.trayIn < CFG.millMax) {
      mill.grindT += dt;
      if (mill.grindT >= grindTime()) {
        mill.grindT = 0;
        mill.input--;
        mill.trayIn++;
        const bag = makeGroundBag();
        scene.add(bag);
        const target = millSlot(mill.tray.length + mill.trayIn - 1, new THREE.Vector3());
        fly(bag, mill.mouth, target, 0.4, () => { mill.trayIn--; mill.tray.push(bag); mill.tray.forEach((m, i) => millSlot(i, m.position)); }, 0.6);
      }
    } else if (mill.input === 0) mill.grindT = 0;
    mill.label.userData.set([`🫘 ${mill.input}${mill.input + mill.inFlight >= CFG.millMax ? " voll" : ""}   ➜   ☕ ${mill.tray.length}`], mill.input > 0 ? mill.grindT / grindTime() : -1);
  }
  if (counter.lv2) {
    if (!counter.broken && counter.ground > 0 && counter.cups.length + counter.cupsIn < cupMax()) {
      counter.brewT += dt;
      if (counter.brewT >= brewTime()) {
        counter.brewT = 0;
        counter.ground--;
        counter.cupsIn++;
        const cup = makeCup();
        scene.add(cup);
        const target = cupSlot(counter.cups.length + counter.cupsIn - 1, new THREE.Vector3());
        fly(cup, new THREE.Vector3(9.1, 1.8, 0.4), target, 0.4, () => { counter.cupsIn--; counter.cups.push(cup); layoutCups(); }, 0.5);
        puff(9.6, 3.2, 0.4);
      }
    } else if (counter.ground === 0) counter.brewT = 0;
    counter.label.userData.set([`☕ Pulver ${counter.ground}  ➜  Kaffee ${counter.cups.length}`], counter.ground > 0 && brewTime() > 0 ? counter.brewT / brewTime() : -1);
  }
}

/* ============================== structures: damage + repair ============================== */
const structures = [];
const VAL = { shop: 5, oven1: 4, oven2: 4, mill: 3, chute1: 2, chute2: 2, field1: 1, field2: 1, coffee: 1 };
function registerStructures() {
  const def = (id, name, cost, active, pos, r, padPos, visual, targetObj, kind) =>
    structures.push({ id, name, cost, active, pos, r, padPos, visual, targetObj, kind, hp: 100, max: 100, broken: false, hitT: 0, label: null, pad: null, paid: 0, standT: 0, payTick: 0, orig: null, smokeT: 0 });
  def("field1", "Kürbisfeld 1", 120, () => !!fields[0], () => [fields[0].cx, fields[0].cz], 3.3, () => [fields[0].cx, fields[0].cz], () => null, () => fields[0], "field");
  def("field2", "Kürbisfeld 2", 120, () => !!fields[1], () => [fields[1].cx, fields[1].cz], 3.3, () => [fields[1].cx, fields[1].cz], () => null, () => fields[1], "field");
  def("coffee", "Kaffeefeld", 150, () => coffee.built, () => [coffee.cx, coffee.cz], 3.3, () => [coffee.cx, coffee.cz], () => null, () => coffee, "field");
  def("oven1", "Ofen 1", 200, () => ovens[0].built, () => [ovens[0].x, ovens[0].z], 1.6, () => [ovens[0].zone.x, ovens[0].zone.z], () => ovens[0].model, () => ovens[0], "build");
  def("oven2", "Ofen 2", 200, () => ovens[1].built, () => [ovens[1].x, ovens[1].z], 1.6, () => [ovens[1].zone.x, ovens[1].zone.z], () => ovens[1].model, () => ovens[1], "build");
  def("chute1", "Rutsche 1", 80, () => chutes[0].built, () => [chutes[0].A.x, chutes[0].A.z], 0.9, () => [chutes[0].zone.x, chutes[0].zone.z], () => chutes[0].group, () => chutes[0], "build");
  def("chute2", "Rutsche 2", 80, () => chutes[1].built, () => [chutes[1].A.x, chutes[1].A.z], 0.9, () => [chutes[1].zone.x, chutes[1].zone.z], () => chutes[1].group, () => chutes[1], "build");
  def("mill", "Mühle", 200, () => mill.built, () => [mill.x, mill.z], 1.7, () => [mill.zone.x, mill.zone.z], () => mill.group, () => mill, "build");
  for (const st of structures) {
    st.label = makeLabel(2.8);
    st.label.visible = false;
    scene.add(st.label);
  }
}
function brokenMap() {
  const m = {};
  for (const st of structures) if (st.broken) m[st.id] = true;
  return m;
}
function breakStructure(st, silent) {
  if (st.broken || !st.active()) return;
  st.broken = true;
  st.hp = 0;
  st.paid = 0;
  const tgt = st.targetObj();
  if (tgt) tgt.broken = true;
  const v = st.visual();
  if (v) {
    st.orig = { rx: v.rotation.x, rz: v.rotation.z, y: v.position.y };
    v.rotation.z += 0.16; v.rotation.x += 0.08; v.position.y -= 0.25;
  }
  if (st.kind === "field" && tgt && tgt.dirt) tgt.dirt.material = M.burnt;
  // repair pad
  const [px, pz] = st.padPos();
  const g = new THREE.Group();
  g.position.set(px, 0.06, pz);
  const base = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), new THREE.MeshBasicMaterial({ color: "#ffd9d4", transparent: true, opacity: 0.8 }));
  base.rotation.x = -Math.PI / 2;
  const fill = new THREE.Mesh(new THREE.CircleGeometry(1.0, 40), new THREE.MeshBasicMaterial({ color: "#e8574a" }));
  fill.rotation.x = -Math.PI / 2; fill.position.y = 0.025; fill.scale.setScalar(0.001);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.14, 48), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
  const lbl = makeLabel(3.0);
  lbl.position.set(0, 2.2, 0);
  g.add(base, fill, ring, lbl);
  scene.add(g);
  st.pad = { g, fill, lbl };
  if (!silent) { toast(`💥 ${st.name} wurde zerstört!`); tone(110, 0.4, "sawtooth", 0.06, 0.5); dirty = true; }
}
function repairStructure(st) {
  st.broken = false;
  st.hp = st.max;
  const tgt = st.targetObj();
  if (tgt) tgt.broken = false;
  const v = st.visual();
  if (v && st.orig) { v.rotation.x = st.orig.rx; v.rotation.z = st.orig.rz; v.position.y = st.orig.y; }
  if (st.kind === "field" && tgt && tgt.dirt) tgt.dirt.material = tgt.dirtMat || M.dirt;
  if (st.pad) { scene.remove(st.pad.g); st.pad = null; }
  toast(`🔧 ${st.name} repariert!`);
  sfx.buy();
  persist();
}
function updateStructures(dt, t, pp) {
  const night = world.phase === "night";
  for (const st of structures) {
    if (!st.active()) { st.label.visible = false; continue; }
    st.hitT = Math.max(0, st.hitT - dt);
    const [x, z] = st.pos();
    if (st.broken) {
      st.label.visible = true;
      st.label.userData.set([`💥 ${st.name} kaputt`]);
      st.label.position.set(x, 3.6, z);
      st.smokeT -= dt;
      if (st.smokeT <= 0) { st.smokeT = rand(0.4, 0.9); puff(x + rand(-0.8, 0.8), 1.2, z + rand(-0.8, 0.8)); }
      const pad = st.pad;
      const remaining = st.cost - st.paid;
      pad.lbl.userData.set(["🔧 Reparieren", `${Math.ceil(remaining)} 🪙`]);
      pad.lbl.position.y = 2.2 + Math.sin(t * 2.5) * 0.08;
      pad.fill.scale.setScalar(Math.max(0.001, st.paid / st.cost));
      const [px, pz] = st.padPos();
      if (dist2(pp.x, pp.z, px, pz) < 1.1) {
        st.standT += dt;
        if (st.standT > 0.3 && save.money > 0.001) {
          const amt = Math.min(save.money, (st.cost * dt) / 1.2, remaining);
          save.money -= amt;
          st.paid += amt;
          dirty = true;
          st.payTick -= dt;
          if (st.payTick <= 0) { sfx.pay(); st.payTick = 0.07; }
          if (st.paid >= st.cost - 0.001) repairStructure(st);
        }
      } else st.standT = 0;
    } else {
      st.label.visible = night && st.hp < st.max;
      if (st.label.visible) {
        st.label.userData.set([`${st.hitT > 0 ? "⚠️ " : ""}${st.name}`], st.hp / st.max);
        st.label.position.set(x, 3.6, z);
      }
    }
  }
}

/* ============================== day / night + zombies ============================== */
const dayLen = () => (settings.dayLen || 5) * 60; // default: 5 minutes of day
const cycleActive = () => !world.village && (save.level >= 4 || !!settings.forceCycle); // tutorial (Lv 1-3) is always day
const NIGHT_MAX = 300;    // the night ends at the latest after 5 minutes
const world = { queue: [], wave: -1, waveBreak: 4, phase: "day", t: 0, n: 0, toSpawn: 0, spawnT: 0, lastSaveSlot: 0, sinceDawn: 999, spawned: 0, rr: 0, sides: [0, 1, 2, 3] };
const zombies = [];
const C = (h) => new THREE.Color(h);
const LIGHT = {
  bgDay: C("#f6d2a0"), bgNight: C("#1b2240"),
  sunDay: C("#ffe0ad"), sunNight: C("#7f95d6"),
  hemiDay: C("#fff3dc"), hemiNight: C("#6b7fc0"),
};
let torch = null, stars = null, moon = null, pitchfork = null;
function buildNightProps() {
  torch = new THREE.PointLight("#ffc777", 0, 13, 1.4);
  torch.position.set(0, 2.6, 0.4);
  player.obj.add(torch);
  const pos = [];
  for (let i = 0; i < 400; i++) {
    const a = Math.random() * Math.PI * 2, e = rand(0.25, 1.2), r = 90;
    pos.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  stars = new THREE.Points(g, new THREE.PointsMaterial({ color: "#ffffff", size: 0.5, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(stars);
  moon = new THREE.Mesh(new THREE.SphereGeometry(4, 20, 14), new THREE.MeshBasicMaterial({ color: "#fff6d8", transparent: true, opacity: 0, fog: false }));
  scene.add(moon);
  // pitchfork in the farmer's hand
  pitchfork = new THREE.Group();
  const wood = mat("#9a6b3f"), steel = new THREE.MeshStandardMaterial({ color: "#b8c2cc", metalness: 0.7, roughness: 0.35 });
  const shaft = mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.7, 6), wood, 0, 0, 0);
  shaft.rotation.x = Math.PI / 2;
  pitchfork.add(shaft);
  pitchfork.add(mesh(new THREE.BoxGeometry(0.42, 0.05, 0.05), steel, 0, 0, 0.85));
  for (const x of [-0.18, 0, 0.18]) {
    const tine = mesh(new THREE.CylinderGeometry(0.018, 0.008, 0.45, 5), steel, x, 0, 1.08);
    tine.rotation.x = Math.PI / 2;
    pitchfork.add(tine);
  }
  pitchfork.position.set(0.38, 1.0, 0.2);
  pitchfork.userData.fork = pitchfork.children.slice();
  // sword (level 9): replaces the pitchfork
  const swordParts = [];
  const blade = mesh(new THREE.BoxGeometry(0.1, 0.03, 1.15), new THREE.MeshStandardMaterial({ color: "#dfe7ee", metalness: 0.85, roughness: 0.2, emissive: "#6ea8ff", emissiveIntensity: 0.15 }), 0, 0, 0.75);
  const guard = mesh(new THREE.BoxGeometry(0.42, 0.06, 0.07), mat("#f5c542", { metalness: 0.6, roughness: 0.3 }), 0, 0, 0.16);
  const grip = mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.3, 6), mat("#5a3420"), 0, 0, 0);
  grip.rotation.x = Math.PI / 2;
  const pommel = mesh(new THREE.SphereGeometry(0.05, 8, 6), mat("#f5c542", { metalness: 0.6, roughness: 0.3 }), 0, 0, -0.17);
  swordParts.push(blade, guard, grip, pommel);
  pitchfork.add(...swordParts);
  pitchfork.userData.sword = swordParts;
  const newFork=cloneVisual("Weapon_Pitchfork"), newSword=cloneVisual("Weapon_Sword");
  if(newFork){for(const o of pitchfork.userData.fork)pitchfork.remove(o);pitchfork.add(newFork);pitchfork.userData.fork=[newFork];}
  if(newSword){for(const o of swordParts)pitchfork.remove(o);pitchfork.add(newSword);pitchfork.userData.sword=[newSword];}
  pitchfork.visible = false;
  player.obj.add(pitchfork);
  player.hp = 5;
  player.inv = 0;
  player.atkCD = 0;
  player.thrust = 0;
}
function applyLighting(n) {
  scene.background.copy(LIGHT.bgDay).lerp(LIGHT.bgNight, n);
  scene.fog.color.copy(scene.background);
  sun.intensity = 2.4 * (1 - 0.82 * n);
  sun.color.copy(LIGHT.sunDay).lerp(LIGHT.sunNight, n);
  hemi.intensity = 1.25 * (1 - 0.55 * n);
  hemi.color.copy(LIGHT.hemiDay).lerp(LIGHT.hemiNight, n);
  renderer.toneMappingExposure = 1.08 - 0.12 * n;
  // night lights work on every quality level; Low/Medium use fewer lamp lights for speed
  const lightsOn = perf.quality !== "ultra" || settings.lighting !== false;
  torch.intensity = lightsOn ? 22 * n : 0;
  torch.visible = lightsOn;
  updatePathLights(n, camFocus, lightsOn, perf.quality === "low" ? 2 : perf.quality === "medium" ? 3 : 4);
  M.lantern.emissiveIntensity = 1.2 + 2.5 * n;
  stars.material.opacity = n;
  stars.position.set(camFocus.x, 0, camFocus.z);
  moon.material.opacity = n;
  moon.position.set(camFocus.x - 30, 45, camFocus.z - 60);
}
function makeZombie(isTank = false) {
  const g = new THREE.Group();
  if (isTank && visualPack.has("Zombie_Tank")) {
    const model=prep(cloneVisual("Zombie_Tank"),3.0);g.add(model);
    const {mixer,action}=animateVisual(model,"Zombie_Tank");
    return {obj:g,model,mixer,action,bobT:0,customTank:true};
  }
  if (assets.zombie) {
    const model = SkeletonUtils.clone(assets.zombie.model);
    g.add(model);
    let mixer = null, action = null;
    if (assets.zombie.clip) {
      mixer = new THREE.AnimationMixer(model);
      action = mixer.clipAction(assets.zombie.clip);
      action.time = rand(0, assets.zombie.clip.duration);
      action.play();
    }
    return { obj: g, model, mixer, action, bobT: 0 };
  }
  const skin = cmat("#9fd39a"), cloth = cmat("#6d5a8e");
  g.add(mesh(cg("Capsule", 0.28, 0.55, 4, 8), cloth, 0, 0.65, 0));
  g.add(mesh(cg("Sphere", 0.25, 10, 8), skin, 0, 1.3, 0));
  for (const x of [-0.22, 0.22]) g.add(mesh(cg("Box", 0.12, 0.12, 0.55), skin, x, 0.95, 0.3));
  return { obj: g, model: g, mixer: null, action: null, bobT: 0 };
}
// every night = 5 waves; each wave comes from one side
const WAVES = [
  { msg: "Welle 1/5 – sie greifen deine Farm an!", groups: [{ n: 4, mode: "env" }] },
  { msg: "Welle 2/5 – von einer anderen Seite!", groups: [{ n: 4, mode: "env" }] },
  { msg: "Welle 3/5 – sie haben es auf DICH abgesehen!", groups: [{ n: 3, mode: "hunter" }] },
  { msg: "Welle 4/5 – 2 jagen dich, 2 greifen die Farm an!", groups: [{ n: 2, mode: "hunter" }, { n: 2, mode: "env" }] },
  { msg: "Welle 5/5 – der TANK kommt! 💀", groups: [{ n: 1, mode: "hunter", type: "tank" }, { n: 2, mode: "env" }] },
];
function spawnZombie(mode, type, side, anchor) {
  const z = makeZombie(type === "tank");
  let x, zz;
  const a = anchor + rand(-2.5, 2.5);
  if (side === 0) { x = a; zz = BOUNDS.z0 - 1; }
  else if (side === 1) { x = a; zz = BOUNDS.z1 + 1; }
  else if (side === 2) { x = BOUNDS.x0 - 1; zz = a; }
  else { x = BOUNDS.x1 + 1; zz = a; }
  z.obj.position.set(x, 0, zz);
  scene.add(z.obj);
  const tank = type === "tank";
  const hp = tank ? (ch2() ? 8 : 5) * (L(14) ? 2 : 1) : ch2() ? 5 : 3;
  const speed = (tank ? 1.7 : Math.min(2.8, rand(1.9, 2.3) + save.nights * 0.04)) * (ch2() ? 1.15 : 1);
  if (tank) z.obj.scale.setScalar(z.customTank ? (L(14) ? 1.2 : 1) : (L(14) ? 1.9 : 1.45));
  const zz2 = { ...z, hp, maxHp: hp, type: tank ? "tank" : "normal", mode, tactic: 0, baseScale: z.obj.scale.x, atkT: 0.8, kx: 0, kz: 0, hitT: 0, speed, aggro: mode === "hunter", target: null, dps: ch2() ? 3 : 2, hearts: null };
  if (tank) {
    zz2.hearts = makeLabel(1.6);
    zz2.hearts.position.set(0, z.customTank ? 3.3 : 2.1, 0);
    z.obj.add(zz2.hearts);
    zz2.hearts.userData.set(["❤️".repeat(hp)]);
  }
  if (mode === "env") zz2.target = pickTarget(zz2);
  zombies.push(zz2);
  if (Math.random() < 0.4) tone(rand(90, 120), 0.35, "sawtooth", 0.03, 0.7);
}
function startWave(i) {
  const w = WAVES[i];
  world.wave = i;
  const side = world.sides[i % 4];
  const span = side < 2 ? [BOUNDS.x0 + 3, BOUNDS.x1 - 3] : [BOUNDS.z0 + 3, BOUNDS.z1 - 3];
  const anchor = rand(span[0], span[1]);
  world.queue = [];
  for (const g of w.groups) for (let k = 0; k < g.n; k++) world.queue.push({ mode: g.mode, type: g.type || "normal", side, anchor });
  world.queue.sort(() => Math.random() - 0.5);
  world.spawnT = 0.3;
  toast(`🧟 ${w.msg}`);
  [196, 165].forEach((f, k) => setTimeout(() => tone(f, 0.25, "sawtooth", 0.04), k * 180));
}
function pickTarget(z) {
  const alive = structures.filter((st) => st.active() && !st.broken);
  if (!alive.length) return null;
  const zp = z.obj.position;
  if (true) {
    let best = null, bd = Infinity;
    for (const st of alive) { const [x, y] = st.pos(); const d = dist2(zp.x, zp.z, x, y); if (d < bd) { bd = d; best = st; } }
    return best;
  }
  // smarter waves: spread over the most valuable buildings
  alive.sort((a, b) => (VAL[b.id] || 0) - (VAL[a.id] || 0));
  const top = alive.slice(0, Math.min(alive.length, z.tactic >= 4 ? 3 : 4));
  world.rr = (world.rr + 1) % top.length;
  return top[world.rr];
}
function startNight() {
  if (ch2()) dailyCosts();
  world.phase = "night";
  world.t = 0;
  world.spawned = 0;
  world.rr = 0;
  const sides = [0, 1, 2, 3].sort(() => Math.random() - 0.5);
  world.sides = sides;
  world.toSpawn = 0;
  world.queue = [];
  world.wave = -1;
  world.waveBreak = 4;
  for (const cu of customers) if (cu.state !== "leave") { cu.state = "leave"; cu.g.visible = true; for (const m of cu.held || []) m.visible = true; if (cu.lbl) cu.lbl.visible = false; }
  player.hp = maxHp();
  pitchfork.visible = true;
  toast("🌙 Die Nacht bricht herein – Zombies! Wehr dich mit der Mistgabel 🔱");
  [330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.3, "triangle", 0.07), i * 160));
}
function endNight(won) {
  world.phase = "day";
  world.t = 0;
  world.sinceDawn = 0;
  for (const st of structures) if (!st.broken) st.hp = st.max;
  save.dayT = 0;
  world.toSpawn = 0;
  for (const z of zombies) { puff(z.obj.position.x, 1, z.obj.position.z); removeObj(z.obj); }
  zombies.length = 0;
  pitchfork.visible = false;
  save.nights++;
  if (won) {
    save.money = Math.min(goldCap(), save.money + (L(14) ? 500 : 250));
    updateHud(true);
    toast(`🏆 Alle 5 Wellen geschafft! +${L(14) ? 500 : 250} 🪙 – ein neuer Tag beginnt`);
  }
  else toast("☀️ Die Sonne geht auf – die Zombies fliehen!");
  sfx.buy();
  persist();
}
function hurtPlayer() {
  if (player.inv > 0) return;
  player.hp--;
  player.inv = 0.8;
  tone(150, 0.2, "square", 0.06, 0.6);
  const v = document.getElementById("hurt");
  v.classList.add("show");
  setTimeout(() => v.classList.remove("show"), 180);
  if (player.hp <= 0) {
    const loss = Math.floor(save.money * 0.1);
    save.money -= loss;
    dirty = true;
    player.hp = maxHp();
    player.obj.position.set(2, 0, -1);
    for (const z of zombies) {
      const dx = z.obj.position.x - 2, dz = z.obj.position.z + 1, d = Math.hypot(dx, dz) || 1;
      z.kx = (dx / d) * 9; z.kz = (dz / d) * 9;
    }
    toast(`😵 Überrannt! Du verlierst ${loss} 🪙`);
  }
}
function killZombie(i) {
  const z = zombies[i];
  zombies.splice(i, 1);
  for (let k = 0; k < 3; k++) puff(z.obj.position.x + rand(-0.3, 0.3), 0.8 + k * 0.3, z.obj.position.z + rand(-0.3, 0.3));
  removeObj(z.obj);
  const n = (1 + (Math.random() < 0.5 ? 1 : 0) + (Math.random() < 0.15 ? 1 : 0)) * (L(19) ? 2 : 1) * zombieMul();
  for (let k = 0; k < n; k++) {
    const c = mesh(coinGeo, silverMat);
    c.position.set(z.obj.position.x, 0.8, z.obj.position.z);
    scene.add(c);
    fly(c, c.position, () => tmpV.set(player.obj.position.x, 1.2, player.obj.position.z), 0.45 + k * 0.08, () => {
      scene.remove(c);
      save.silver++;
      dirty = true;
      tone(1500, 0.07, "square", 0.03);
    }, 1.4);
  }
  tone(220, 0.15, "triangle", 0.06, 0.5);
}
const silverMat = new THREE.MeshStandardMaterial({ color: "#d9dee4", metalness: 0.6, roughness: 0.3 });
function updateWorld(dt, t) {
  world.t += dt;
  if (world.phase === "day") {
    if (!cycleActive()) world.t -= dt; // frozen during the tutorial
    save.dayT = world.t;
    const slot = Math.floor(world.t / 15);
    if (slot !== world.lastSaveSlot) { world.lastSaveSlot = slot; dirty = true; }
    if (cycleActive() && world.t >= dayLen()) startNight();
  } else {
    // spawn the current wave one by one
    world.spawnT -= dt;
    if (world.queue.length && world.spawnT <= 0) {
      const q = world.queue.shift();
      spawnZombie(q.mode, q.type, q.side, q.anchor);
      world.spawnT = 0.6;
    }
    world.toSpawn = world.queue.length + (WAVES.length - 1 - world.wave) * 0; // HUD helper
    // next wave once the current one is cleared (short breather in between)
    if (!world.queue.length && zombies.length === 0) {
      if (world.wave >= WAVES.length - 1) endNight(true);
      else {
        world.waveBreak -= dt;
        if (world.waveBreak <= 0) { world.waveBreak = 5; startWave(world.wave + 1); }
      }
    }
    if (world.phase === "night" && world.t > NIGHT_MAX) endNight(false);
  }
  // fade between day and night
  const target = world.phase === "night" ? 1 : 0;
  world.n += Math.sign(target - world.n) * Math.min(Math.abs(target - world.n), dt / 4);
  applyLighting(world.n);

  // player combat
  const pp = player.obj.position;
  player.inv = Math.max(0, player.inv - dt);
  player.atkCD -= dt;
  player.thrust = Math.max(0, player.thrust - dt);
  const sword = save.level >= 9;
  for (const o of pitchfork.userData.fork) o.visible = !sword;
  for (const o of pitchfork.userData.sword) o.visible = sword;
  pitchfork.rotation.z = sword && player.thrust > 0 ? Math.sin(player.thrust / .2 * Math.PI) * -.65 : 0;
  pitchfork.position.z = 0.2 + (player.thrust > 0 ? Math.sin((player.thrust / 0.2) * Math.PI) * 0.55 : 0);
  if (world.phase === "night" && player.atkCD <= 0) {
    let best = -1, bd = 2.0;
    zombies.forEach((z, i) => { const d = dist2(pp.x, pp.z, z.obj.position.x, z.obj.position.z); if (d < bd) { bd = d; best = i; } });
    if (best >= 0) {
      const z = zombies[best];
      player.atkCD = 0.42;
      player.thrust = 0.2;
      const dx = z.obj.position.x - pp.x, dz = z.obj.position.z - pp.z, d = Math.hypot(dx, dz) || 1;
      if (player.carrier.items.length === 0 || true) player.obj.rotation.y = Math.atan2(dx, dz);
      z.hp -= save.level >= 9 ? 2 : 1;
      z.hitT = 0.15;
      combatBurst(scene,z.obj.position,{sword,effects:perf.quality==="ultra"&&settings.effects,lighting:perf.quality==="ultra"&&settings.lighting});
      z.aggro = true;
      if (z.hearts) z.hearts.userData.set(["❤️".repeat(Math.max(0, z.hp)) + "🤍".repeat(Math.max(0, z.maxHp - z.hp))]);
      z.kx = (dx / d) * 7; z.kz = (dz / d) * 7;
      tone(rand(380, 440), 0.06, "square", 0.05, 0.6);
      if (z.hp <= 0) killZombie(best);
    }
  }
  // zombies
  const AGGRO = [5, 4.5, 3.5, 2.5, 2.5];
  for (const z of zombies) {
    const zp = z.obj.position;
    const pdx = pp.x - zp.x, pdz = pp.z - zp.z, d = Math.hypot(pdx, pdz) || 1;
    if (z.mode === "hunter") z.aggro = true;
    else {
      if (!z.aggro && d < 3) z.aggro = true;
      if (z.aggro && d > 8 && z.target) z.aggro = false;
    }
    if (z.target && (z.target.broken || !z.target.active())) z.target = pickTarget(z);
    const chase = z.aggro || !z.target;
    let gx = pp.x, gz = pp.z, stop = 0.85;
    if (!chase) { const [tx, tz] = z.target.pos(); gx = tx; gz = tz; stop = z.target.r + 0.4; }
    const dx = gx - zp.x, dz = gz - zp.z, gd = Math.hypot(dx, dz) || 1;
    let moving = false;
    if (gd > stop && z.hitT <= 0) {
      zp.x += (dx / gd) * z.speed * dt;
      zp.z += (dz / gd) * z.speed * dt;
      moving = true;
    }
    faceDir(z.obj, dx, dz, dt);
    if (!chase && gd <= stop + 0.15) {
      z.target.hp -= z.dps * dt;
      z.target.hitT = 1.5;
      if (Math.random() < dt * 0.8) tone(rand(70, 95), 0.12, "square", 0.025, 0.8);
      if (z.target.hp <= 0) breakStructure(z.target, false);
    }
    zp.x += z.kx * dt; zp.z += z.kz * dt;
    z.kx *= Math.exp(-dt * 6); z.kz *= Math.exp(-dt * 6);
    z.hitT = Math.max(0, z.hitT - dt);
    z.obj.scale.setScalar(z.baseScale * (z.hitT > 0 ? 1.12 : 1));
    for (const o of zombies) {
      if (o === z) continue;
      const ox = zp.x - o.obj.position.x, oz = zp.z - o.obj.position.z, od = Math.hypot(ox, oz);
      if (od < 0.7 && od > 1e-4) { zp.x += (ox / od) * (0.7 - od) * 0.5; zp.z += (oz / od) * (0.7 - od) * 0.5; }
    }
    collide(zp);
    if (chase && d < 1.05) {
      z.atkT -= dt;
      if (z.atkT <= 0) { z.atkT = 1.1; hurtPlayer(); }
    } else z.atkT = Math.max(z.atkT, 0.4);
    if (z.mixer) { z.action.timeScale = moving ? 1 : 0.4; z.mixer.update(dt); }
    else { z.bobT += dt * 8; z.model.rotation.z = Math.sin(z.bobT) * 0.08; }
  }
  // HUD
  const ph = world.phase === "day"
    ? (cycleActive() ? `☀️ Nacht in ${fmtTime(Math.max(0, dayLen() - world.t))}` : "☀️ Tag · Nacht ab Lv 4")
    : `🌙 Welle ${Math.max(1, world.wave + 1)}/5 · 🧟 ${zombies.length + world.queue.length}`;
  const ph2 = world.village ? "🏘️ Dorf · Kapitel 3" : ph;
  if (hud.phase.textContent !== ph2) hud.phase.textContent = ph2;
  hud.hearts.style.display = world.phase === "night" ? "" : "none";
  hud.hearts.textContent = "❤️".repeat(Math.max(0, player.hp)) + "🤍".repeat(Math.max(0, maxHp() - player.hp));
  const sv = String(Math.floor(save.silver));
  if (hud.silver.textContent !== sv) hud.silver.textContent = sv;
}

/* ============================== coffee workers ============================== */
const coffeeWorkers = [];
function spawnCoffeeWorker(kind, home = 0) {
  const helper = kind === "coffeeHelper";
  const ch = addWorker(helper ? (home ? "Kaffee-Helfer 2" : "Kaffee-Helfer") : "Kaffee-Verkäufer", helper ? -15.8 : -16.0, helper ? (home ? 15.5 : -3) : 6.2);
  coffeeWorkers.push({ ...ch, kind, home, carrier: makeCarrier(ch.obj, helper ? { bean: 8 } : { ground: sellerCap() }), state: helper ? "seek" : "collect", plot: null, actT: 0, waitT: 0 });
}
function updateCoffeeHelper(h, dt) {
  const c = h.carrier;
  const n = countOf(c, "bean");
  let moving = false;
  if (h.state === "seek") {
    if (n >= c.cap.bean) h.state = "deliver";
    else {
      if (!h.plot || h.plot.growth < 1) {
        let best = null, bd = Infinity;
        for (const p of coffee.plots) if (p.growth >= 1 && (p.f || 0) === (h.home || 0)) { const d = dist2(h.obj.position.x, h.obj.position.z, p.x, p.z); if (d < bd) { bd = d; best = p; } }
        h.plot = best;
      }
      if (h.plot) {
        h.waitT = 0;
        moving = !moveTo(h.obj, h.plot.x, h.plot.z, 3.8 * WS(), dt, 0.5);
        if (!moving && h.plot.growth >= 1) {
          h.plot.growth = 0;
          pushCarry(c, "bean", makeBeanSack(), new THREE.Vector3(h.plot.x, 0.6, h.plot.z));
          h.plot = null;
        }
      } else {
        moving = !moveTo(h.obj, h.home ? -20.5 : coffee.cx || -20.5, h.home ? 15.5 : coffee.cz || -3, 3.8 * WS(), dt, 0.4);
        if (n > 0) { h.waitT += dt; if (h.waitT > 6) h.state = "deliver"; }
      }
    }
  } else {
    moving = !moveTo(h.obj, mill.zone.x - 0.7, mill.zone.z, 3.8 * WS(), dt, 0.5);
    if (!moving) {
      h.actT -= dt;
      if (h.actT <= 0) { h.actT = 0.12; dropBean(c); }
    }
    if (!countOf(c, "bean")) { h.state = "seek"; h.waitT = 0; }
  }
  collide(h.obj.position);
  animateChar(h, moving, dt);
  updateCarrier(c);
}
function updateCoffeeSeller(s, dt) {
  const c = s.carrier;
  const n = countOf(c, "ground");
  let moving = false;
  if (s.state === "collect") {
    if (!canTake(c, "ground")) s.state = "deliver";
    else {
      moving = !moveTo(s.obj, mill.zone.x + 0.8, mill.zone.z, 4.0 * WS() * (save.owned.cart ? 0.8 : 1), dt, 0.5);
      if (!moving) {
        if (mill.tray.length) {
          s.waitT = 0;
          s.actT -= dt;
          if (s.actT <= 0) { s.actT = 0.1; const m = mill.tray.pop(); pushCarry(c, "ground", m, m.position.clone()); }
        } else if (n > 0) {
          s.waitT += dt;
          const busy = mill.input > 0 || mill.inFlight > 0 || mill.trayIn > 0;
          if (s.waitT > (busy ? 10 : 4)) s.state = "deliver";
        }
      }
    }
  } else {
    moving = !moveTo(s.obj, counter.zone.x, counter.zone.z + 1.6, 4.0 * WS() * (save.owned.cart ? 0.8 : 1), dt, 0.6);
    if (!moving) {
      s.actT -= dt;
      if (s.actT <= 0) { s.actT = 0.12; deliverGround(c); }
      if (!countOf(c, "ground")) { s.state = "collect"; s.waitT = 0; }
    }
  }
  collide(s.obj.position);
  animateChar(s, moving, dt);
  updateCarrier(c);
}

/* ============================== CHAPTER 2 ============================== */
const conveyors = [];
const forest = [];
const houses = { built: false, doors: [] };
let bunny = null, saw = null, fieldPad = null, beltTex = null;
function houseDoor(w) {
  if (!houses.built) return farm.door;
  const i = allWorkers().indexOf(w);
  return houses.doors[Math.max(0, i) % houses.doors.length];
}
function makeBeltTexture() {
  const c = document.createElement("canvas");
  c.width = 64; c.height = 64;
  const x = c.getContext("2d");
  x.fillStyle = "#3b3632"; x.fillRect(0, 0, 64, 64);
  x.fillStyle = "#5a524b"; x.fillRect(0, 0, 64, 18);
  x.fillStyle = "#2a2623"; x.fillRect(0, 30, 64, 4);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function buildConveyors() {
  for (let i = 0; i < 2; i++) {
    const chv = chutes[i], o = ovens[i], field = fields[i];
    if (!chv.built || !o.built || !field) continue;
    if (chv.group) chv.group.visible = false;
    if (chv.ring) chv.ring.visible = false;
    const S = new THREE.Vector3(field.cx + 3.5, 0.95, chv.A.z);
    const E = new THREE.Vector3(o.x - 1.35, 1.05, o.z);
    chv.A = S.clone(); chv.B = E.clone();
    const len = S.distanceTo(E);
    const g = new THREE.Group();
    const belt = new THREE.Group();
    belt.position.copy(S).add(E).multiplyScalar(0.5);
    belt.lookAt(E);
    if (!beltTex) beltTex = makeBeltTexture();
    const tex = beltTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(1, len / 0.6);
    const beltMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 });
    const top = mesh(new THREE.BoxGeometry(0.9, 0.08, len), beltMat, 0, -0.12, 0);
    belt.add(top);
    const steel = new THREE.MeshStandardMaterial({ color: "#8a96a3", metalness: 0.6, roughness: 0.4 });
    belt.add(mesh(new THREE.BoxGeometry(0.08, 0.22, len), steel, 0.5, -0.08, 0), mesh(new THREE.BoxGeometry(0.08, 0.22, len), steel, -0.5, -0.08, 0));
    for (const zz of [-len / 2, len / 2]) {
      const roller = mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.95, 10), steel, 0, -0.14, zz);
      roller.rotation.z = Math.PI / 2;
      belt.add(roller);
    }
    g.add(belt);
    const legs = Math.max(2, Math.round(len / 2.2));
    for (let k = 0; k <= legs; k++) {
      const p = S.clone().lerp(E, k / legs);
      g.add(mesh(new THREE.BoxGeometry(0.12, p.y - 0.2, 0.12), steel, p.x, (p.y - 0.2) / 2, p.z));
    }
    // intake hopper at the field
    g.add(mesh(new THREE.BoxGeometry(1.0, 0.5, 1.0), mat("#f5b82e"), S.x - 0.3, 0.5, S.z));
    scene.add(g);
    chv.group = g;
    conveyors.push({ chute: chv, oven: o, field, S, E, len, tex, t: 0 });
  }
  for (const st of structures) if (st.id === "chute1" || st.id === "chute2") st.name = st.id === "chute1" ? "Förderband 1" : "Förderband 2";
}
function updateConveyors(dt) {
  for (const cv of conveyors) {
    if (cv.chute.broken) continue;
    cv.tex.offset.y -= dt * 2.4;
    cv.t -= dt;
    if (cv.t > 0) continue;
    cv.t = 0.45;
    const o = cv.oven;
    if (!hasRoom(o)) continue;
    let best = null, bd = Infinity;
    for (const p of cv.field.plots) {
      if (p.growth < 1) continue;
      const d = dist2(cv.S.x, cv.S.z, p.x, p.z);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) continue;
    best.growth = 0;
    const m = makePumpkin(true);
    m.scale.setScalar(0.8);
    scene.add(m);
    o.inFlight++;
    const from = new THREE.Vector3(best.x, 0.4, best.z);
    const S = cv.S, E = cv.E;
    fly(m, from, S, 0.35, () => fly(m, S, E, cv.len / 2.4, () => fly(m, E, o.mouth, 0.3, () => { scene.remove(m); o.inFlight--; o.input++; }, 0.3), 0.02), 0.9);
  }
}
function expandWorld2() {
  const inNew = (x, z) => ((x > 15.2 || z > 13.2) && x > -32 && x < 48 && z > -22 && z < 34) || (x > 8.5 && x < 15.5 && z > 2.8 && z < 10.5);
  for (const o of [...scene.children]) {
    const { x, z } = o.position;
    if (o.userData.fence || (o.userData.decor && inNew(x, z))) scene.remove(o);
  }
  hideDecor(inNew);
  BOUNDS.x0 = -26; BOUNDS.x1 = 38; BOUNDS.z1 = 24;
  const postG = new THREE.BoxGeometry(0.14, 0.8, 0.14);
  const fence = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.max(1, Math.round(len / 1.6));
    for (let i = 0; i <= n; i++) { const pm = mesh(postG, M.woodDark, x0 + ((x1 - x0) * i) / n, 0.4, z0 + ((z1 - z0) * i) / n); pm.userData.fence = true; scene.add(pm); }
    for (const y of [0.35, 0.65]) {
      const rail = mesh(new THREE.BoxGeometry(0.06, 0.08, len), M.wood, (x0 + x1) / 2, y, (z0 + z1) / 2);
      rail.rotation.y = Math.atan2(x1 - x0, z1 - z0);
      rail.userData.fence = true;
      scene.add(rail);
    }
  };
  fence(-27.2, -12.6, -27.2, 25.2);
  fence(-27.2, 25.2, 39.2, 25.2);
  fence(39.2, -12.6, 39.2, 25.2);
  fence(-27.2, -12.6, -11, -12.6);
  fence(-4.8, -12.6, 39.2, -12.6);
  buildPathStage("ch2");
  // choppable forest
  const spots = [];
  for (let x = 21; x <= 37; x += 3.4) for (let z = -10; z <= 23; z += 3.4) if (Math.abs(x - 26) > 1.6) spots.push([x + rand(-0.9, 0.9), z + rand(-0.9, 0.9)]);
  for (const [x, z] of [[-24, 22], [-14, 22.5], [-10, 18.5], [14, 21], [18, 17], [-25, 20.5]]) spots.push([x, z]);
  for (const [x, z] of spots) if (treeAllowed(x, z)) spawnTree(x, z);
  // a few trees outside the new fence
  for (const [x, z] of [[42, -6], [43, 6], [42, 18], [30, 28], [10, 28.5], [-12, 28]]) {
    if (!assets.trees.length) break;
    const tr = pick(assets.trees).clone();
    tr.position.set(x, 0, z);
    tr.scale.setScalar(rand(1, 1.2));
    addDecoTree(tr);
  }
}
const stumpGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.35, 8);
function spawnTree(x, z) {
  let obj;
  if (assets.trees.length) obj = pick(assets.trees).clone();
  else {
    obj = new THREE.Group();
    obj.add(mesh(new THREE.CylinderGeometry(0.18, 0.26, 1.8, 6), M.woodDark, 0, 0.9, 0));
    obj.add(mesh(new THREE.IcosahedronGeometry(1.2, 0), mat(pick(["#e8742a", "#d9482b", "#f2b33d"])), 0, 2.4, 0));
  }
  const s = rand(0.85, 1.15);
  obj.position.set(x, 0, z);
  obj.rotation.y = rand(0, 6);
  obj.scale.setScalar(s);
  scene.add(obj);
  const stump = mesh(stumpGeo, M.woodDark, x, 0.17, z);
  stump.visible = false;
  scene.add(stump);
  forest.push({ obj, stump, x, z, s, state: "tree", t: 0, chop: 0 });
}
function buildChainsaw() {
  saw = new THREE.Group();
  saw.add(mesh(new THREE.BoxGeometry(0.22, 0.24, 0.34), mat("#f08a24"), 0, 0, 0));
  saw.add(mesh(new THREE.BoxGeometry(0.06, 0.1, 0.7), new THREE.MeshStandardMaterial({ color: "#c9d0d8", metalness: 0.8, roughness: 0.3 }), 0, -0.02, 0.5));
  saw.position.set(0.35, 1.0, 0.35);
  saw.visible = false;
  player.obj.add(saw);
  hud.wood.parentElement.style.display = "";
}
function updateForest(dt, t, pp) {
  const day = world.phase === "day";
  let chopping = false;
  let near = null, nd = 1.5;
  if (save.owned.chainsaw && day) for (const tr of forest) if (tr.state === "tree") { const d = dist2(pp.x, pp.z, tr.x, tr.z); if (d < nd) { nd = d; near = tr; } }
  for (const tr of forest) {
    if (tr === near) {
      chopping = true;
      tr.chop += dt;
      tr.obj.rotation.z = Math.sin(t * 40) * 0.03;
      if (tr.chop >= (L(15) ? 0.5 : 1.0)) { tr.state = "falling"; tr.t = 0; tr.chop = 0; tone(140, 0.3, "sawtooth", 0.05, 0.5); }
    } else if (tr.state === "tree") { tr.chop = Math.max(0, tr.chop - dt); tr.obj.rotation.z = 0; }
    if (tr.state === "falling") {
      tr.t += dt;
      tr.obj.rotation.x = Math.min(Math.PI / 2, tr.t * 3);
      if (tr.t > 0.6) {
        tr.state = "stump"; tr.t = 0;
        tr.obj.visible = false; tr.obj.rotation.set(0, tr.obj.rotation.y, 0);
        tr.stump.visible = true;
        const nLogs = woodPerTree();
        for (let k = 0; k < nLogs; k++) {
          const log = mesh(cg("Cylinder", 0.12, 0.12, 0.6, 8), M.woodDark, tr.x, 0.4, tr.z);
          log.rotation.z = Math.PI / 2;
          scene.add(log);
          fly(log, log.position, () => tmpV.set(player.obj.position.x, 1.2, player.obj.position.z), 0.4 + k * 0.1, () => { scene.remove(log); save.wood++; dirty = true; tone(520, 0.05, "triangle", 0.04); }, 1.2);
        }
      }
    } else if (tr.state === "stump") {
      tr.t += dt;
      if (tr.t > treeRegrowT()) { tr.state = "grow"; tr.t = 0; tr.stump.visible = false; tr.obj.visible = true; }
    } else if (tr.state === "grow") {
      tr.t += dt;
      tr.obj.scale.setScalar(tr.s * Math.min(1, 0.15 + tr.t / 5));
      if (tr.t > 4.3) { tr.state = "tree"; tr.obj.scale.setScalar(tr.s); }
    }
  }
  if (saw) {
    saw.visible = chopping;
    if (chopping) {
      saw.position.x = 0.35 + Math.sin(t * 50) * 0.02;
      if (Math.random() < dt * 14) tone(rand(170, 210), 0.05, "sawtooth", 0.02);
      if (near) player.obj.rotation.y = Math.atan2(near.x - pp.x, near.z - pp.z);
    }
  }
}
function buildCafe() {
  counter.cafe = true;
  if (counter.truck) { scene.remove(counter.truck); counter.truck.visible = false; }
  for (let i = obstacles.length - 1; i >= 0; i--) if (obstacles[i].tag === "truck") obstacles.splice(i, 1);
  let m;
  if (assets.cafe) m = assets.cafe;
  else {
    m = new THREE.Group();
    m.add(mesh(new THREE.BoxGeometry(4.6, 3, 4.6), mat("#a9c4a0"), 0, 1.5, 0));
    m.add(mesh(new THREE.ConeGeometry(3.6, 1.6, 4), M.roof, 0, 3.8, 0));
    m.add(mesh(new THREE.BoxGeometry(0.1, 1.9, 1.1), M.woodDark, 2.31, 0.95, 0));
  }
  m.position.set(11.8, 0.03, 0);
  clearDecorAround(11.8, 0, 3.4);
  m.rotation.y = CAFE_ROT;
  scene.add(m);
  counter.truck = m; // the stand visual is now the café
  obstacles.push({ x: 11.8, z: -1.2, r: 2.0, tag: "truck" }, { x: 11.8, z: 1.2, r: 2.0, tag: "truck" });
  counter.door = new THREE.Vector3(14.4, 0, -0.6);
  counter.exit = new THREE.Vector3(14.4, 0, 0.9);
  counter.queueX = 16.4;
  if (counter.label) counter.label.position.set(11.8, 5.6, 0);
  const sign = makeLabel(3.2);
  sign.userData.set(["☕ Kaffeehaus"]);
  sign.position.set(14.6, 3.4, 0);
  scene.add(sign);
}
const CAFE_ROT = Math.PI / 2;
function buildBarista() {
  const g = mesh(new THREE.BoxGeometry(0.7, 0.6, 0.6), new THREE.MeshStandardMaterial({ color: "#b8c2cc", metalness: 0.7, roughness: 0.3 }), 8.2, 1.4, 1.95);
  scene.add(g);
}
function buildSeating() {
  const umbCols = ["#e76f51", "#2a9d8f", "#f5b82e", "#5aa9e6"];
  const sets = ["Cafe_Furniture_Orange_01", "Cafe_Furniture_Turquoise_01", "Cafe_Furniture_Yellow_01", "Cafe_Furniture_Blue_01"];
  [[11.2, 6.2], [13.6, 6.4], [11.4, 8.8], [13.8, 8.9]].forEach(([x, z], i) => {
    const cf = nm(sets[i], 0.85, rand(-0.3, 0.3));
    if (cf) { cf.position.set(x, 0, z); scene.add(cf); obstacles.push({ x, z, r: 0.9 }); return; }
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.add(mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 12), M.wood, 0, 0.75, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.75, 6), M.woodDark, 0, 0.37, 0));
    for (const a of [0, Math.PI]) g.add(mesh(new THREE.BoxGeometry(0.5, 0.08, 0.4), M.woodDark, Math.cos(a) * 0.9, 0.45, Math.sin(a) * 0.9));
    g.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), M.white, 0, 1.1, 0));
    g.add(mesh(new THREE.ConeGeometry(1.0, 0.45, 8), mat(umbCols[i]), 0, 2.2, 0));
    scene.add(g);
    obstacles.push({ x, z, r: 0.8 });
  });
}
function buildClinic() {
  if (tent.group) scene.remove(tent.group);
  const cm = nm("Clinic_Small_01", 1.0, Math.PI); // entrance faces the farm (+Z)
  if (cm) { cm.position.set(tent.x, 0, tent.z); scene.add(cm); tent.group = cm; clearDecorAround(tent.x, tent.z, 2.6); return; }
  const g = new THREE.Group();
  g.position.set(tent.x, 0, tent.z);
  g.add(mesh(new THREE.BoxGeometry(3.0, 2.2, 2.4), M.white, 0, 1.1, 0));
  const roof = mesh(new THREE.ConeGeometry(2.3, 1.1, 4), mat("#5aa9e6"), 0, 2.75, 0);
  roof.rotation.y = Math.PI / 4;
  g.add(roof);
  const red = mat("#d83a34");
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.2, 0.05), red, 0, 1.75, 1.22), mesh(new THREE.BoxGeometry(0.2, 0.7, 0.05), red, 0, 1.75, 1.22));
  g.add(mesh(new THREE.BoxGeometry(0.8, 1.3, 0.06), mat("#7fb3d9"), 0, 0.65, 1.22));
  scene.add(g);
  tent.group = g;
}
// rotation that turns the farmhouse model porch towards -Z
const HOUSE_FRONT = 0;
function buildHouses() {
  houses.built = true;
  const cols = ["#e9a23b", "#81b29a", "#e07a5f", "#5aa9e6"];
  [-6, -2, 2, 6].forEach((x, i) => {
    const fh = nm(i % 2 ? "Farmhouse_Gruen_01" : "Farmhouse_Blau_01", 0.6, HOUSE_FRONT);
    if (fh) {
      fh.position.set(x, 0, 19.8);
      scene.add(fh);
      obstacles.push({ x, z: 19.8, r: 1.5 });
      houses.doors.push(new THREE.Vector3(x, 0, 18.0));
      clearDecorAround(x, 19.8, 2.0);
      return;
    }
    const g = new THREE.Group();
    g.position.set(x, 0, 19.8);
    g.add(mesh(new THREE.BoxGeometry(2.6, 1.9, 2.4), mat(cols[i]), 0, 0.95, 0));
    const r1 = mesh(new THREE.BoxGeometry(2.9, 0.15, 1.6), M.roof, 0, 2.3, -0.55); r1.rotation.x = -0.7;
    const r2 = mesh(new THREE.BoxGeometry(2.9, 0.15, 1.6), M.roof, 0, 2.3, 0.55); r2.rotation.x = 0.7;
    g.add(r1, r2);
    g.add(mesh(new THREE.BoxGeometry(0.7, 1.1, 0.06), M.woodDark, 0, 0.55, -1.22));
    g.add(mesh(new THREE.BoxGeometry(0.5, 0.45, 0.06), M.lantern, 0.8, 1.2, -1.22));
    scene.add(g);
    obstacles.push({ x, z: 19.8, r: 1.4 });
    houses.doors.push(new THREE.Vector3(x, 0, 18.2));
    clearDecorAround(x, 19.8, 2.0);
  });
}
function buildBunny() {
  const hut = nm("Rabbit_Hutch_01", 1.0) || new THREE.Group();
  hut.position.set(8.5, 0, 19.6);
  if (!NM.Rabbit_Hutch_01) {
    hut.add(mesh(new THREE.BoxGeometry(1.6, 1.0, 1.2), M.wood, 0, 0.5, 0));
    const r = mesh(new THREE.ConeGeometry(1.25, 0.7, 4), M.red, 0, 1.35, 0);
    r.rotation.y = Math.PI / 4;
    hut.add(r);
    hut.add(mesh(new THREE.CircleGeometry(0.28, 12), M.dark, 0, 0.4, -0.61));
  }
  scene.add(hut);
  obstacles.push({ x: 8.5, z: 19.6, r: 1.0 });
  clearDecorAround(8.5, 19.6, 1.4);
  let model;
  if (assets.bunny) model = assets.bunny;
  else {
    model = new THREE.Group();
    const fur = mat("#c9a27a");
    model.add(mesh(new THREE.SphereGeometry(0.28, 10, 8), fur, 0, 0.3, 0));
    model.add(mesh(new THREE.SphereGeometry(0.2, 10, 8), fur, 0, 0.62, 0.12));
    for (const x of [-0.08, 0.08]) model.add(mesh(new THREE.CapsuleGeometry(0.05, 0.3, 4, 6), fur, x, 0.95, 0.1));
  }
  const obj = new THREE.Group();
  obj.add(model);
  obj.position.set(8.5, 0, 18.2);
  scene.add(obj);
  const tag = makeLabel(1.5);
  tag.userData.set(["🐰 Hoppel"]);
  tag.position.set(0, 1.5, 0);
  obj.add(tag);
  bunny = { obj, model, atkCD: 0, hopT: 0 };
}
function updateBunny(dt, pp) {
  if (!bunny) return;
  const b = bunny;
  let tx, tz, speed = 6.2, moving = false;
  let target = null;
  if (world.phase === "night" && zombies.length) {
    let bd = 12;
    for (const z of zombies) { const d = dist2(pp.x, pp.z, z.obj.position.x, z.obj.position.z); if (d < bd) { bd = d; target = z; } }
  }
  if (target) { tx = target.obj.position.x; tz = target.obj.position.z; }
  else {
    const back = player.obj.rotation.y + Math.PI;
    tx = pp.x + Math.sin(back) * 1.4 + 0.8; tz = pp.z + Math.cos(back) * 1.4;
  }
  moving = !moveTo(b.obj, tx, tz, speed, dt, target ? (b.archer ? 5 : 0.8) : 0.9);
  b.hopT += dt * (moving ? 12 : 3);
  b.model.position.y = moving ? Math.abs(Math.sin(b.hopT)) * 0.3 : 0;
  b.atkCD -= dt;
  if (target && b.archer && b.atkCD <= 0 && dist2(b.obj.position.x, b.obj.position.z, target.obj.position.x, target.obj.position.z) < 8) {
    b.atkCD = 0.9;
    const tgt = target;
    const arrowM = cloneVisual("Weapon_Arrow") || mesh(new THREE.CylinderGeometry(.03,.03,.7,5),M.woodDark);
    arrowM.position.set(b.obj.position.x,1.6,b.obj.position.z);
    arrowM.lookAt(tgt.obj.position.x,1.1,tgt.obj.position.z);
    scene.add(arrowM);
    tone(900, 0.06, "triangle", 0.04, 0.6);
    fly(arrowM, arrowM.position, () => tmpV.set(tgt.obj.position.x, 1.1, tgt.obj.position.z), 0.25, () => {
      scene.remove(arrowM);
      if (!zombies.includes(tgt)) return;
      tgt.hp -= 2; tgt.hitT = 0.15;
      combatBurst(scene,tgt.obj.position,{effects:perf.quality==="ultra"&&settings.effects,lighting:perf.quality==="ultra"&&settings.lighting});
      if (tgt.hearts) tgt.hearts.userData.set(["❤️".repeat(Math.max(0, tgt.hp)) + "🤍".repeat(Math.max(0, tgt.maxHp - tgt.hp))]);
      if (tgt.hp <= 0) { const i = zombies.indexOf(tgt); if (i >= 0) killZombie(i); }
    }, 0.6);
  } else if (target && !b.archer && !moving && b.atkCD <= 0) {
    b.atkCD = 0.7;
    target.hp -= 1;
    target.hitT = 0.15;
    const dx = target.obj.position.x - b.obj.position.x, dz = target.obj.position.z - b.obj.position.z, d = Math.hypot(dx, dz) || 1;
    target.kx = (dx / d) * 5; target.kz = (dz / d) * 5;
    if (target.hearts) target.hearts.userData.set(["❤️".repeat(Math.max(0, target.hp)) + "🤍".repeat(Math.max(0, target.maxHp - target.hp))]);
    tone(rand(600, 700), 0.05, "triangle", 0.04, 1.4);
    if (target.hp <= 0) { const i = zombies.indexOf(target); if (i >= 0) killZombie(i); }
  }
}
function buildFieldPad() {
  const g = new THREE.Group();
  g.position.set(FIELD_PAD.x, 0.05, FIELD_PAD.z);
  const base = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), new THREE.MeshBasicMaterial({ color: "#e3f5d4", transparent: true, opacity: 0.85 }));
  base.rotation.x = -Math.PI / 2;
  const fill = new THREE.Mesh(new THREE.CircleGeometry(1.0, 40), new THREE.MeshBasicMaterial({ color: "#6cbf4a" }));
  fill.rotation.x = -Math.PI / 2; fill.position.y = 0.025; fill.scale.setScalar(0.001);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.14, 48), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
  const lbl = makeLabel(3.2);
  lbl.position.set(0, 2.3, 0);
  g.add(base, fill, ring, lbl);
  scene.add(g);
  fieldPad = { g, fill, lbl, standT: 0, payTick: 0 };
}
let forgePad = null;
function buildForgePad() {
  if (forgePad) return;
  const g = new THREE.Group();
  g.position.set(FORGE_PAD.x, 0.05, FORGE_PAD.z);
  const base = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), new THREE.MeshBasicMaterial({ color: "#f3e0d0", transparent: true, opacity: 0.85 }));
  base.rotation.x = -Math.PI / 2;
  const fill = new THREE.Mesh(new THREE.CircleGeometry(1.0, 40), new THREE.MeshBasicMaterial({ color: "#d9692c" }));
  fill.rotation.x = -Math.PI / 2; fill.position.y = 0.025; fill.scale.setScalar(0.001);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.14, 48), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
  const lbl = makeLabel(3.4);
  lbl.position.set(0, 2.3, 0);
  g.add(base, fill, ring, lbl);
  scene.add(g);
  forgePad = { g, fill, lbl, standT: 0, payTick: 0 };
}
function updateForgePad(dt, t, pp) {
  if (!forgePad) return;
  const fp = forgePad;
  fp.lbl.position.y = 2.3 + Math.sin(t * 2.5) * 0.08;
  if (save.forgeLv >= FORGE_MAX) { fp.lbl.userData.set([`⚒️ Schmiede Lv ${FORGE_MAX}`, "Max ⭐"]); fp.fill.scale.setScalar(1); return; }
  const cost = FORGE_COST[save.forgeLv];
  const remaining = cost - save.forgePaid;
  fp.lbl.userData.set([`⚒️ Schmiede Lv ${save.forgeLv + 1}: ${FORGE_INFO[save.forgeLv + 1]}`, `${Math.ceil(remaining)} 🪙`]);
  fp.fill.scale.setScalar(Math.max(0.001, save.forgePaid / cost));
  if (dist2(pp.x, pp.z, FORGE_PAD.x, FORGE_PAD.z) < 1.1) {
    fp.standT += dt;
    if (fp.standT > 0.3 && save.money > 0.001) {
      const amt = Math.min(save.money, (cost * dt) / 1.4, remaining);
      save.money -= amt; save.forgePaid += amt; dirty = true;
      fp.payTick -= dt;
      if (fp.payTick <= 0) { sfx.pay(); fp.payTick = 0.07; }
      if (save.forgePaid >= cost - 0.001) {
        save.forgeLv++; save.forgePaid = 0;
        toast(`⚒️ Schmiede Level ${save.forgeLv}! ${FORGE_INFO[save.forgeLv]}`);
        sfx.buy(); burst(FORGE_PAD.x, FORGE_PAD.z); persist();
      }
    }
  } else fp.standT = 0;
}
function updateFieldPad(dt, t, pp) {
  const fp = fieldPad;
  fp.lbl.position.y = 2.3 + Math.sin(t * 2.5) * 0.08;
  if (save.fieldLv >= FIELD_MAX) { fp.lbl.userData.set([`🌱 Felder Lv ${FIELD_MAX}`, "Max ⭐"]); fp.fill.scale.setScalar(1); return; }
  const cost = fieldCost(save.fieldLv);
  const remaining = cost - save.fieldPaid;
  fp.lbl.userData.set([`🌱 Felder Lv ${save.fieldLv + 1}: schneller wachsen`, `${Math.ceil(remaining)} 🪙`]);
  fp.fill.scale.setScalar(Math.max(0.001, save.fieldPaid / cost));
  if (dist2(pp.x, pp.z, FIELD_PAD.x, FIELD_PAD.z) < 1.1) {
    fp.standT += dt;
    if (fp.standT > 0.3 && save.money > 0.001) {
      const amt = Math.min(save.money, (cost * dt) / 1.4, remaining);
      save.money -= amt; save.fieldPaid += amt; dirty = true;
      fp.payTick -= dt;
      if (fp.payTick <= 0) { sfx.pay(); fp.payTick = 0.07; }
      if (save.fieldPaid >= cost - 0.001) {
        save.fieldLv++; save.fieldPaid = 0;
        toast(`🌱 Felder Level ${save.fieldLv}! Alles wächst schneller`);
        sfx.buy(); burst(FIELD_PAD.x, FIELD_PAD.z); persist();
      }
    }
  } else fp.standT = 0;
}
function dailyCosts() {
  const staff = allWorkers().length;
  const machines = conveyors.length + (tractor ? 1 : 0) + (turbo ? 2 : 0) + (save.owned.millTurbo || save.owned.millAuto ? 1 : 0) + (save.owned.barista ? 1 : 0);
  const wages = staff * WAGE, mach = machines * MACHINE, tax = Math.round((save.dayRevenue || 0) * TAX);
  const total = wages + mach + tax;
  save.money = Math.max(0, save.money - total);
  const rep = document.getElementById("report");
  if (rep) {
    rep.innerHTML = "";
    const h = document.createElement("strong");
    h.textContent = "📋 Tagesabrechnung";
    rep.append(h);
    const lines = [
      [`Umsatz heute`, `+${Math.round(save.dayRevenue || 0)} 🪙`],
      [`Löhne (${staff} × ${WAGE})`, `−${wages} 🪙`],
      [`Maschinen (${machines} × ${MACHINE})`, `−${mach} 🪙`],
      [`Steuer (${Math.round(TAX * 100)} %)`, `−${tax} 🪙`],
    ];
    for (const [a, b] of lines) {
      const row = document.createElement("div");
      const l = document.createElement("span"); l.textContent = a;
      const r = document.createElement("span"); setRich(r, b);
      row.append(l, r);
      rep.append(row);
    }
    rep.classList.add("show");
    setTimeout(() => rep.classList.remove("show"), 9000);
  }
  save.dayRevenue = 0;
  dirty = true;
  updateHud(true);
}
function applyChapter2(silent) {
  if (world.ch2) return;
  world.ch2 = true;
  // conveyor belts replace the two pumpkin helpers
  for (const h of helpers) { for (const it of h.carrier.items) scene.remove(it.mesh); scene.remove(h.obj); }
  helpers.length = 0;
  buildConveyors();
  expandWorld2();
  buildFieldPad();
  if (!silent) toast("🏭 Kapitel 2: Förderbänder übernehmen die Kürbisernte – die Farm ist doppelt so groß!");
}
function updateChapter2(dt, t, pp) {
  if (!world.ch2) return;
  updateConveyors(dt);
  updateForest(dt, t, pp);
  updateFieldPad(dt, t, pp);
  updateForgePad(dt, t, pp);
  updateBunny(dt, pp);
}

/* ============================== LATE GAME (Lv 11-20) ============================== */
const barrel = { built: false, x: -11.6, z: -7.4, fire: null, flames: [] };
const bakery = { built: false, x: 16.5, z: 14.4, zone: new THREE.Vector3(16.5, 0, 17.2), chest: new THREE.Vector3(19.8, 0, 17.0), inv: { wheat: 0, sugar: 0, water: 0 }, inFlight: 0, tray: [], t: 0, label: null };
const crops = { wheat: null, sugar: null };
const well = { built: false, x: 21.0, z: 13.4, zone: new THREE.Vector3(21.0, 0, 15.2) };
let tractor = null, cartMesh = null, bankBuilt = false;
const BREAD_T = 3.0;
function makeItem(type) {
  if (type === "wheat") { const g = new THREE.Group(); g.add(mesh(cg("Cylinder", 0.16, 0.12, 0.34, 8), cmat("#e8c45a"), 0, 0.17, 0)); g.add(mesh(cg("Box", 0.34, 0.05, 0.05), cmat("#a87c4f"), 0, 0.18, 0)); return g; }
  if (type === "sugar") { const g = new THREE.Group(); for (const [x, z] of [[-0.06, 0], [0.06, 0], [0, 0.07]]) g.add(mesh(cg("Cylinder", 0.04, 0.04, 0.36, 6), cmat("#8fbf5a"), x, 0.18, z)); return g; }
  if (type === "water" && NM.Water_Bucket_01) return nm("Water_Bucket_01", 0.42, rand(0, 6));
  if (type === "water") { const g = new THREE.Group(); g.add(mesh(cg("Cylinder", 0.16, 0.13, 0.3, 10), cmat("#9aa7b3", { metalness: 0.6, roughness: 0.4 }), 0, 0.15, 0)); g.add(mesh(cg("Cylinder", 0.14, 0.14, 0.02, 10), cmat("#5aa9e6"), 0, 0.29, 0)); return g; }
  const g = new THREE.Group(); const loaf = mesh(cg("Sphere", 0.18, 10, 8), cmat("#c8873a"), 0, 0.12, 0); loaf.scale.set(1.5, 0.75, 0.9); g.add(loaf); return g;
}
function breadSlot(i, out) { return out.set(7.0 + (i % 2) * 0.45, 0.95 + Math.floor(i / 2) * 0.2, 2.6); }
function layoutBreads() { counter.breads.forEach((m, i) => breadSlot(i, m.position)); }
let breadTable = null;
function deliverBread(carrier) {
  if (!counter.cafe || !save.owned.bakery || counter.breads.length + counter.breadsIn >= 24) return false;
  const m = takeCarry(carrier, "bread");
  if (!m) return false;
  if (!breadTable) { breadTable = mesh(new THREE.BoxGeometry(1.2, 0.9, 0.8), M.wood, 7.2, 0.45, 2.6); scene.add(breadTable); obstacles.push({ x: 7.2, z: 2.6, r: 0.6 }); }
  counter.breadsIn++;
  const target = breadSlot(counter.breads.length + counter.breadsIn - 1, new THREE.Vector3());
  fly(m, m.position, target, 0.3, () => { counter.breadsIn--; counter.breads.push(m); layoutBreads(); }, 0.7);
  return true;
}
function applyPerks() {
  if (!player) return;
  if (L(12) && !barrel.built) buildBarrel();
  if (bunny && L(13) && !bunny.archer) {
    bunny.archer = true;
    bunny.model.scale.multiplyScalar(2.2);
    const bow = cloneVisual("Weapon_Bow") || new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.035, 6, 16, Math.PI), mat("#8a5a33"));
    bow.position.set(0.45, 1.2, 0.2);
    bow.rotation.set(0, Math.PI / 2, 0);
    bunny.obj.add(bow);
    const tag = bunny.obj.children.find((c) => c.isSprite);
    if (tag) { tag.position.y = 2.6; tag.userData.set(["🏹 Hoppel"]); }
  }
  applyLevel();
}
function buildBarrel() {
  barrel.built = true;
  const g = new THREE.Group();
  g.position.set(barrel.x, 0, barrel.z);
  g.add(mesh(new THREE.CylinderGeometry(0.45, 0.4, 0.95, 12), new THREE.MeshStandardMaterial({ color: "#5b6670", metalness: 0.6, roughness: 0.5 }), 0, 0.48, 0));
  for (const y of [0.25, 0.7]) g.add(mesh(new THREE.TorusGeometry(0.44, 0.03, 6, 16), M.dark, 0, y, 0).rotateX(Math.PI / 2));
  const flameM = new THREE.MeshBasicMaterial({ color: "#ff8a2a", transparent: true, opacity: 0.9 });
  for (let i = 0; i < 3; i++) { const f = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.5, 6), flameM); f.position.set(rand(-0.15, 0.15), 1.15, rand(-0.15, 0.15)); g.add(f); barrel.flames.push(f); }
  barrel.fire = new THREE.PointLight("#ff8a2a", 4, 5, 1.6);
  barrel.fire.position.set(0, 1.4, 0);
  g.add(barrel.fire);
  scene.add(g);
  obstacles.push({ x: barrel.x, z: barrel.z, r: 0.55 });
  zoneRing(new THREE.Vector3(barrel.x + 1.3, 0, barrel.z + 0.3), 0.9, "#ff9b5a");
  barrel.zone = new THREE.Vector3(barrel.x + 1.3, 0, barrel.z + 0.3);
  barrel.label = makeLabel(2.6);
  barrel.label.position.set(barrel.x, 2.4, barrel.z);
  scene.add(barrel.label);
  clearDecorAround(barrel.x, barrel.z, 1.2);
}
function buildCart() {
  const s = coffeeWorkers.find((w) => w.kind === "coffeeSeller");
  if (!s) return;
  s.carrier.cap.ground = sellerCap();
  cartMesh = new THREE.Group();
  cartMesh.add(mesh(new THREE.BoxGeometry(0.9, 0.35, 1.2), M.wood, 0, 0.45, 0));
  for (const x of [-0.5, 0.5]) { const w = mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 12), M.dark, x, 0.22, 0); w.rotation.z = Math.PI / 2; cartMesh.add(w); }
  cartMesh.add(mesh(new THREE.BoxGeometry(0.06, 0.06, 0.9), M.woodDark, 0, 0.5, 0.95));
  cartMesh.position.set(0, 0, -1.3);
  s.obj.add(cartMesh);
  s.cart = true;
}
function buildForge() {
  const fm = nm("Blacksmith_01", 1.1, Math.PI); // open front faces the camera (+Z)
  const g = fm || new THREE.Group();
  g.position.set(-11.4, 0, 18.2);
  if (fm) { const glow = new THREE.PointLight("#ff6a1a", 3, 4, 1.6); glow.position.set(0, 0.9, 0.2); g.add(glow); }
  else {
  g.add(mesh(new THREE.BoxGeometry(3.2, 2.0, 2.6), mat("#8d7b6a"), 0, 1.0, 0));
  const roof = mesh(new THREE.BoxGeometry(3.6, 0.2, 3.0), M.roof, 0, 2.15, 0); g.add(roof);
  g.add(mesh(new THREE.BoxGeometry(0.6, 1.6, 0.6), M.brick, 1.1, 2.6, -0.6));
  g.add(mesh(new THREE.BoxGeometry(0.8, 0.5, 0.5), M.dark, -0.6, 0.6, -1.35));
  g.add(mesh(new THREE.BoxGeometry(0.6, 0.2, 0.3), new THREE.MeshStandardMaterial({ color: "#555", metalness: 0.8, roughness: 0.3 }), -0.6, 0.95, -1.35));
  const glow = new THREE.PointLight("#ff6a1a", 3, 4, 1.6); glow.position.set(0.5, 0.6, -1.5); g.add(glow);
  }
  scene.add(g);
  obstacles.push({ x: -11.4, z: 18.2, r: 1.8 });
  clearDecorAround(-11.4, 18.2, 2.6);
  removeTreesNear(-11.4, 18.2, 3.2);
  const lbl = makeLabel(2.4); lbl.userData.set(["⚒️ Schmiede"]); lbl.position.set(-11.4, 3.6, 18.2); scene.add(lbl);
  buildForgePad();
}
function removeTreesNear(x, z, r) {
  for (const tr of forest) if (dist2(tr.x, tr.z, x, z) < r) { tr.obj.visible = false; tr.stump.visible = false; tr.state = "gone"; }
}
function buildBakery() {
  bakery.built = true;
  const bm = nm("Bakehouse_01", 1.1, Math.PI); // door + bread table face the drop zone (+Z)
  const g = bm || new THREE.Group();
  g.position.set(bakery.x, 0, bakery.z);
  if (!bm) {
  g.add(mesh(new THREE.BoxGeometry(3.4, 2.2, 2.8), mat("#f1e3c6"), 0, 1.1, 0));
  const r1 = mesh(new THREE.BoxGeometry(3.8, 0.15, 1.8), mat("#b5452e"), 0, 2.55, -0.65); r1.rotation.x = -0.6;
  const r2 = mesh(new THREE.BoxGeometry(3.8, 0.15, 1.8), mat("#b5452e"), 0, 2.55, 0.65); r2.rotation.x = 0.6;
  g.add(r1, r2);
  g.add(mesh(new THREE.BoxGeometry(0.9, 1.3, 0.06), M.woodDark, 0, 0.65, 1.42));
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.5, 0.06), M.lantern, 1.0, 1.3, 1.42));
  g.add(mesh(new THREE.CylinderGeometry(0.2, 0.25, 1.0, 8), M.brick, 1.1, 3.0, 0.4));
  }
  scene.add(g);
  obstacles.push({ x: bakery.x - 0.9, z: bakery.z, r: 1.4 }, { x: bakery.x + 0.9, z: bakery.z, r: 1.4 });
  clearDecorAround(bakery.x, bakery.z, 3);
  removeTreesNear(bakery.x, bakery.z, 4);
  zoneRing(bakery.zone, 1.3);
  bakery.label = makeLabel(3.2);
  bakery.label.position.set(bakery.x, bm ? 4.5 : 4.0, bakery.z);
  scene.add(bakery.label);
  // bread chest for the chapter-3 quest
  const chest = new THREE.Group();
  chest.position.set(bakery.chest.x, 0, bakery.chest.z - 1.1);
  bakery.chestClosed = nm("Golden_Chest_Closed_01", 0.75, Math.PI);
  bakery.chestOpen = nm("Golden_Chest_Open_01", 0.75, Math.PI);
  if (bakery.chestClosed && bakery.chestOpen) {
    chest.add(bakery.chestClosed, bakery.chestOpen);
    bakery.chestOpen.visible = false;
  } else {
    chest.add(mesh(new THREE.BoxGeometry(1.0, 0.6, 0.7), M.wood, 0, 0.3, 0));
    chest.add(mesh(new THREE.BoxGeometry(1.05, 0.12, 0.75), mat("#f5c542"), 0, 0.62, 0));
  }
  scene.add(chest);
  bakery.chestLbl = makeLabel(2.6);
  bakery.chestLbl.position.set(bakery.chest.x, 1.9, bakery.chest.z - 1.1);
  bakery.chestLbl.visible = false;
  scene.add(bakery.chestLbl);
  zoneRing(bakery.chest, 0.9, "#f5c542");
}
function buildCrop(kind) {
  const cx = kind === "wheat" ? 13.4 : 20.6, cz = 20.6;
  removeTreesNear(cx, cz, 4.2);
  clearDecorAround(cx, cz, 3.6);
  const dirt = mesh(new THREE.BoxGeometry(5.6, 0.14, 4.0), M.dirt, cx, 0.02, cz);
  dirt.castShadow = false;
  scene.add(dirt);
  const plots = [];
  const colM = kind === "wheat" ? mat("#e8c45a") : mat("#8fbf5a");
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    const x = cx + (c - 1) * 1.8, z = cz + (r - 0.5) * 1.8;
    const holder = new THREE.Group();
    holder.position.set(x, 0.1, z);
    const base = kind === "wheat" ? "Wheat" : "Sugarcane";
    const ripe = nm(base + "_Ripe_01", 1.15, rand(0, 6));
    let plant, stub = null;
    if (ripe) {
      plant = ripe;
      stub = nm(base + "_Harvested_01", 1.15, ripe.children[0].rotation.y); // same origin + scale as the ripe plant
      holder.add(plant, stub);
    } else {
      plant = new THREE.Group();
      for (let k = 0; k < 7; k++) {
        const st = mesh(kind === "wheat" ? new THREE.ConeGeometry(0.06, 0.9, 4) : new THREE.CylinderGeometry(0.05, 0.05, 1.3, 5), colM, Math.cos(k) * 0.3, kind === "wheat" ? 0.45 : 0.65, Math.sin(k * 1.7) * 0.3);
        plant.add(st);
      }
      holder.add(plant);
    }
    scene.add(holder);
    plots.push({ x, z, plant, stub, growth: rand(0.3, 1) });
  }
  crops[kind] = { kind, plots, cx, cz };
}
function buildWell() {
  well.built = true;
  const wm = nm("Garden_Well_01", 1.0);
  const g = wm || new THREE.Group();
  g.position.set(well.x, 0, well.z);
  if (wm) {
    scene.add(g);
    obstacles.push({ x: well.x - 0.6, z: well.z, r: 0.9 }, { x: well.x + 0.6, z: well.z, r: 0.9 });
    removeTreesNear(well.x, well.z, 2.8);
    clearDecorAround(well.x, well.z, 2);
    zoneRing(well.zone, 1.0, "#9fd0ff");
    return;
  }
  g.add(mesh(new THREE.CylinderGeometry(0.85, 0.9, 0.8, 14), M.stone, 0, 0.4, 0));
  const w = new THREE.Mesh(new THREE.CircleGeometry(0.7, 16), new THREE.MeshStandardMaterial({ color: "#5aa9e6", roughness: 0.1 }));
  w.rotation.x = -Math.PI / 2; w.position.y = 0.7; g.add(w);
  for (const x of [-0.75, 0.75]) g.add(mesh(new THREE.BoxGeometry(0.12, 1.6, 0.12), M.woodDark, x, 1.1, 0));
  const roof = mesh(new THREE.ConeGeometry(1.2, 0.6, 4), M.roof, 0, 2.1, 0); roof.rotation.y = Math.PI / 4; g.add(roof);
  scene.add(g);
  obstacles.push({ x: well.x, z: well.z, r: 1.0 });
  removeTreesNear(well.x, well.z, 2.8);
  clearDecorAround(well.x, well.z, 2);
  zoneRing(well.zone, 1.0, "#9fd0ff");
}
function buildTractor() {
  const g = new THREE.Group();
  const green = mat("#3f8f3a"), dark = M.dark;
  const tm = nm("Tractor_Green_01", 1.0, Math.PI); // model front is -Z, the tractor drives towards +Z
  if (tm) {
    g.add(tm);
    g.add(mesh(new THREE.BoxGeometry(1.1, 0.4, 1.1), M.wood, 0, 0.6, -2.1));
    for (const x of [-0.6, 0.6]) { const w = mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 12), dark, x, 0.28, -2.1); w.rotation.z = Math.PI / 2; g.add(w); }
  } else {
  g.add(mesh(new THREE.BoxGeometry(1.0, 0.6, 1.6), green, 0, 0.75, 0));
  g.add(mesh(new THREE.BoxGeometry(0.9, 0.8, 0.8), green, 0, 1.35, -0.35));
  g.add(mesh(new THREE.BoxGeometry(0.8, 0.5, 0.05), new THREE.MeshStandardMaterial({ color: "#bfe3ff", transparent: true, opacity: 0.6 }), 0, 1.45, 0.06));
  for (const [x, z, r] of [[-0.6, -0.45, 0.5], [0.6, -0.45, 0.5], [-0.55, 0.6, 0.32], [0.55, 0.6, 0.32]]) { const w = mesh(new THREE.CylinderGeometry(r, r, 0.25, 14), dark, x, r, z); w.rotation.z = Math.PI / 2; g.add(w); }
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 6), dark, 0.3, 1.4, 0.6));
  const trailer = mesh(new THREE.BoxGeometry(1.0, 0.35, 1.0), M.wood, 0, 0.6, -1.5);
  g.add(trailer);
  }
  g.position.set(14.0, 0, 11.2);
  scene.add(g);
  const tag = makeLabel(1.8); tag.userData.set(["🚜 Traktor"]); tag.position.set(0, 2.4, 0); g.add(tag);
  tractor = { obj: g, carrier: makeCarrier(g, { wheat: 6, sugar: 6, water: 6 }), state: "wheat", actT: 0 };
  tractor.carrier.items = [];
}
function nearestRipeCrop(kind, pos) {
  const c = crops[kind]; if (!c) return null;
  let best = null, bd = Infinity;
  for (const p of c.plots) if (p.growth >= 1) { const d = dist2(pos.x, pos.z, p.x, p.z); if (d < bd) { bd = d; best = p; } }
  return best;
}
function harvestCrop(p, kind, carrier) {
  p.growth = 0;
  pushCarry(carrier, kind, makeItem(kind), new THREE.Vector3(p.x, 0.6, p.z));
}
function bakeryDrop(carrier) {
  for (const k of ["wheat", "sugar", "water"]) {
    if (bakery.inv[k] >= 20) continue;
    const m = takeCarry(carrier, k);
    if (m) { bakery.inFlight++; fly(m, m.position, new THREE.Vector3(bakery.x, 1.5, bakery.z + 1.2), 0.35, () => { scene.remove(m); bakery.inFlight--; bakery.inv[k]++; }, 0.8); return true; }
  }
  return false;
}
function updateTractor(dt) {
  if (!tractor || world.phase === "night") return;
  const tr = tractor, c = tr.carrier;
  const sp = 2.6 * WS();
  let goal = null;
  if (tr.state === "wheat" || tr.state === "sugar") {
    if (countOf(c, tr.state) >= 6) tr.state = tr.state === "wheat" ? "sugar" : "water";
    else {
      const p = nearestRipeCrop(tr.state, tr.obj.position);
      if (p) { goal = p; if (moveTo(tr.obj, p.x, p.z, sp, dt, 0.6)) harvestCrop(p, tr.state, c); }
      else { const cc = crops[tr.state]; if (cc) moveTo(tr.obj, cc.cx, cc.cz - 2.6, sp, dt, 0.4); tr.actT += dt; if (tr.actT > 8) { tr.actT = 0; tr.state = tr.state === "wheat" ? "sugar" : "water"; } }
    }
  } else if (tr.state === "water") {
    if (countOf(c, "water") >= 6 || !well.built) tr.state = "deliver";
    else if (moveTo(tr.obj, well.zone.x, well.zone.z, sp, dt, 0.5)) { tr.actT -= dt; if (tr.actT <= 0) { tr.actT = 0.4; pushCarry(c, "water", makeItem("water"), new THREE.Vector3(well.x, 1, well.z)); } }
  } else {
    if (moveTo(tr.obj, bakery.zone.x - 1.0, bakery.zone.z, sp, dt, 0.5)) {
      tr.actT -= dt;
      if (tr.actT <= 0) { tr.actT = 0.2; if (!bakeryDrop(c) && c.items.length === 0) tr.state = "wheat"; }
      if (c.items.length && !["wheat", "sugar", "water"].some((k) => bakery.inv[k] < 20)) tr.state = "wheat";
    }
  }
  const tp = tr.obj.position; // no obstacle collision: the tractor never wedges itself against buildings
  tp.x = Math.min(BOUNDS.x1, Math.max(BOUNDS.x0, tp.x));
  tp.z = Math.min(BOUNDS.z1, Math.max(BOUNDS.z0, tp.z));
  updateCarrier(c);
}
function updateBankPapers(dt, t, pp, lp) {
  const rg = 25000 - save.levelPaid, rs = 2500 - save.levelPaidS;
  lp.label.userData.set(["🏦 Level 20 · Bankpapiere", save.questBread < 100 ? `🍞 ${save.questBread}/100 Brot fehlen noch` : `${Math.ceil(rg)} 🪙  ${Math.ceil(rs)} 🥈`]);
  lp.fill.scale.setScalar(Math.max(0.001, (save.levelPaid / 25000 + save.levelPaidS / 2500) / 2));
  if (save.questBread < 100) return;
  if (dist2(pp.x, pp.z, LEVEL_PAD.x, LEVEL_PAD.z) < 1.4) {
    lp.standT += dt;
    if (lp.standT > 0.3) {
      const ag = Math.min(save.money, (25000 * dt) / 4, rg), as = Math.min(save.silver, (2500 * dt) / 4, rs);
      save.money -= ag; save.levelPaid += ag; save.silver -= as; save.levelPaidS += as;
      dirty = true;
      lp.payTick -= dt;
      if (lp.payTick <= 0 && (ag > 0 || as > 0)) { sfx.pay(); lp.payTick = 0.07; }
      if (save.levelPaid >= 25000 - 0.01 && save.levelPaidS >= 2500 - 0.01) {
        save.level = 20; save.levelPaid = 0; save.levelPaidS = 0; save.silver = Math.round(save.silver);
        save.bankPapers = 1;
        applyPerks();
        toast("🏦 Bankpapiere erhalten! Baue jetzt die Bank (150 🪵 + 15000 🪙)");
        sfx.buy(); burst(LEVEL_PAD.x, LEVEL_PAD.z); persist();
      }
    }
  } else lp.standT = 0;
}
function buildBank(silent) {
  if (bankBuilt) return;
  bankBuilt = true;
  const g = new THREE.Group();
  g.position.set(22.6, 0, 3.0);
  g.add(mesh(new THREE.BoxGeometry(4.2, 0.3, 3.6), M.stone, 0, 0.15, 0));
  g.add(mesh(new THREE.BoxGeometry(3.6, 2.6, 3.0), mat("#efe7d6"), 0, 1.6, 0));
  const pediment = mesh(new THREE.ConeGeometry(2.6, 1.0, 3), mat("#e3d6bb"), 0, 3.4, 0); pediment.rotation.set(Math.PI / 2, 0, Math.PI / 2); pediment.scale.set(1, 0.42, 1); g.add(pediment);
  for (const z of [-1.1, -0.37, 0.37, 1.1]) g.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 2.5, 10), M.white, -1.95, 1.55, z));
  g.add(mesh(new THREE.BoxGeometry(0.06, 1.3, 0.9), mat("#7a5a2e"), -1.82, 0.95, 0));
  g.add(mesh(new THREE.BoxGeometry(0.06, 0.4, 1.6), mat("#f5c542", { metalness: 0.6, roughness: 0.3 }), -1.84, 2.6, 0));
  scene.add(g);
  obstacles.push({ x: 22.6, z: 2.2, r: 1.9 }, { x: 22.6, z: 3.8, r: 1.9 });
  removeTreesNear(22.6, 3.0, 4.2);
  clearDecorAround(22.6, 3.0, 3.2);
  const tc = nm("Golden_Chest_Open_01", 0.7, Math.PI / 2); // faces the street (-X)
  if (tc) { tc.position.set(20.0, 0, 5.3); scene.add(tc); obstacles.push({ x: 20.0, z: 5.3, r: 0.6 }); }
  const lbl = makeLabel(2.6); lbl.userData.set(["🏦 Bank"]); lbl.position.set(22.6, 4.6, 3.0); scene.add(lbl);
  if (!silent) {
    toast("🏦 Bank gebaut! Tresor jetzt 50.000 🪙 – Kapitel 3 wartet");
    save.chapter = ACTIVE_MODE === "dorf" ? 3 : 2;
    persist();
    const ov = document.getElementById("chapter3");
    if (ov) ov.classList.add("show");
  }
}
function updateLateGame(dt, t, pp) {
  const day = world.phase === "day";
  const c = player.carrier;
  // burn barrel: 10 goods -> 1 silver (x2 from Lv 19)
  if (barrel.built) {
    for (const f of barrel.flames) { f.scale.y = 0.8 + Math.random() * 0.6; f.material.opacity = 0.7 + Math.random() * 0.3; }
    barrel.fire.intensity = perf.quality === "ultra" && settings.lighting ? 3 + Math.random() * 2 : 0;
    barrel.label.userData.set(["🔥 Verbrennen", `${save.burnCount % 10}/10 → ${barrelSilver()} 🥈`]);
    player.burnT = (player.burnT || 0) - dt;
    if (dist2(pp.x, pp.z, barrel.zone.x, barrel.zone.z) < 1.0 && player.burnT <= 0 && c.items.length) {
      const it = c.items.slice().reverse().find((i) => !i.flying);
      if (it) {
        const m = takeCarry(c, it.type);
        player.burnT = 0.12;
        fly(m, m.position, new THREE.Vector3(barrel.x, 1.2, barrel.z), 0.3, () => {
          scene.remove(m);
          save.burnCount++;
          puff(barrel.x, 1.6, barrel.z);
          if (save.burnCount % 10 === 0) { save.silver += barrelSilver(); tone(1500, 0.07, "square", 0.03); }
          dirty = true;
        }, 0.7);
      }
    }
  }
  // crops grow
  for (const k of ["wheat", "sugar"]) {
    const cr = crops[k]; if (!cr) continue;
    for (const p of cr.plots) {
      p.growth = Math.min(1, p.growth + dt / (10 * fieldMul()));
      p.plant.scale.set(1, 0.2 + 0.8 * p.growth, 1);
      p.plant.visible = p.growth > (p.stub ? 0.25 : 0.05);
      if (p.stub) p.stub.visible = p.growth < 0.6;
    }
  }
  // player interactions with the bread chain
  player.lateT = (player.lateT || 0) - dt;
  if (player.lateT <= 0 && L(16)) {
    let acted = false;
    if (day) for (const k of ["wheat", "sugar"]) {
      if (acted || !crops[k] || !canTake(c, k)) continue;
      for (const p of crops[k].plots) if (p.growth >= 1 && dist2(pp.x, pp.z, p.x, p.z) < 1.1) { harvestCrop(p, k, c); sfx.pick(); acted = true; break; }
    }
    if (!acted && day && well.built && dist2(pp.x, pp.z, well.zone.x, well.zone.z) < 1.1 && canTake(c, "water")) {
      pushCarry(c, "water", makeItem("water"), new THREE.Vector3(well.x, 1, well.z)); sfx.pick(); acted = true;
    }
    if (!acted && bakery.built && dist2(pp.x, pp.z, bakery.zone.x, bakery.zone.z) < 1.3) {
      if (bakeryDrop(c)) { sfx.drop(); acted = true; }
      else if (day && bakery.tray.length && canTake(c, "bread")) { const m = bakery.tray.pop(); pushCarry(c, "bread", m, m.position.clone()); sfx.pick(); acted = true; }
    }
    if (!acted && bakery.built && L(18) && save.questBread < 100 && dist2(pp.x, pp.z, bakery.chest.x, bakery.chest.z) < 1.0) {
      const m = takeCarry(c, "bread");
      if (m) { fly(m, m.position, new THREE.Vector3(bakery.chest.x, 0.8, bakery.chest.z - 1.1), 0.3, () => { scene.remove(m); save.questBread = Math.min(100, save.questBread + 1); dirty = true; if (save.questBread === 100) toast("🍞 100 Brote gesammelt! Jetzt die Bankpapiere am Level-Feld holen"); }, 0.7); sfx.drop(); acted = true; }
    }
    player.lateT = acted ? 0.12 : 0;
  }
  // bakery: wheat + sugar + water -> bread
  if (bakery.built) {
    if (bakery.inv.wheat && bakery.inv.sugar && bakery.inv.water && bakery.tray.length < 20) {
      bakery.t += dt;
      if (bakery.t >= BREAD_T) {
        bakery.t = 0;
        bakery.inv.wheat--; bakery.inv.sugar--; bakery.inv.water--;
        const b = makeItem("bread");
        const i = bakery.tray.length;
        b.position.set(bakery.x - 1.2 + (i % 5) * 0.5, 0.3 + Math.floor(i / 5) * 0.22, bakery.zone.z - 1.0);
        scene.add(b);
        bakery.tray.push(b);
        puff(bakery.x + 1.1, 3.4, bakery.z + 0.4);
      }
    }
    bakery.label.userData.set([`🌾${bakery.inv.wheat} 🎋${bakery.inv.sugar} 💧${bakery.inv.water}  ➜  🍞${bakery.tray.length}`], bakery.inv.wheat && bakery.inv.sugar && bakery.inv.water ? bakery.t / BREAD_T : -1);
    bakery.chestLbl.visible = L(18);
    if (bakery.chestOpen) { const full = save.questBread >= 100; bakery.chestOpen.visible = full; bakery.chestClosed.visible = !full; }
    if (L(18)) bakery.chestLbl.userData.set(["📦 Brotkiste · Kapitel 3", `🍞 ${save.questBread}/100`]);
  }
  updateTractor(dt);
}

/* ============================== BONUS TRUCK ============================== */
// From Lv 5 a glowing truck randomly pulls up next to the shop, honks twice and buys for 60 s
// everything the player brings (pies, coffee, bread) at double the current price.
const BONUS = { x: 13.2, z: -5.0, startX: 34, zone: new THREE.Vector3(13.2, 0, -2.8), time: 60, mul: 2 }; // hand-over ring on the camera side of the truck
// the bonus truck buys EVERYTHING the player carries (raw goods cheaper than finished ones)
const BONUS_VALUE = { pumpkin: 5, pie: CFG.pieValue, cup: CFG.coffeeValue, bread: 40, bean: 4, ground: 10, wheat: 6, sugar: 6, water: 4 };
const bonus = { state: "idle", t: 0, nextT: 200 + Math.random() * 120, obj: null, glow: [], ring: null, zoneRing: null, zoneLbl: null, lbl: null, mats: [], earned: 0, actT: 0, loc: null };
const hornSnd = new Audio("./assets/bonus_horn.mp3"); hornSnd.preload = "auto"; hornSnd.volume = 0.9;
const bonusSong = new Audio("./assets/bonus_truck.mp3"); bonusSong.preload = "auto"; bonusSong.volume = 0.55;
function honk(times = 2) {
  if (!settings.sfx) return;
  for (let i = 0; i < times; i++) setTimeout(() => { try { hornSnd.currentTime = 0; hornSnd.play().catch(() => {}); } catch (e) {} }, i * 520);
}
let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const x = c.getContext("2d"), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,240,170,1)"); g.addColorStop(0.35, "rgba(255,200,80,0.55)"); g.addColorStop(1, "rgba(255,170,40,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}
// where the truck parks: next to the farm shop, or on the village main street
function bonusLoc() {
  return world.village
    ? { x: VX + 2, z: 1.6, startX: VX + 78, endX: VX + 86, zone: new THREE.Vector3(VX + 2, 0, -1.6), village: true }
    : { x: BONUS.x, z: BONUS.z, startX: BONUS.startX, endX: BONUS.startX + 6, zone: BONUS.zone, village: false };
}
function buildBonusTruck() {
  const L0 = (bonus.loc = bonusLoc());
  const obj = new THREE.Group();
  let body;
  if (assets.van) {
    body = assets.van.clone(true);
    body.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      if (o.material.emissive) { o.material.emissive.set("#ffb43a"); o.material.emissiveIntensity = 0.25; bonus.mats.push(o.material); }
    });
  } else {
    body = new THREE.Group();
    body.add(mesh(new THREE.BoxGeometry(1.8, 1.5, 3.6), mat("#ffd56a", { emissive: "#ffb43a", emissiveIntensity: 0.25 }), 0, 1.15, 0));
  }
  obj.add(body);
  // pulsing golden halo (sprites, no extra lights – keeps old iPads fast)
  for (const [y, sc] of [[1.3, 6.5], [2.4, 3.2]]) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: "#ffd36b", transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sp.position.y = y; sp.scale.setScalar(sc); obj.add(sp); bonus.glow.push(sp);
  }
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.7, 48), new THREE.MeshBasicMaterial({ color: "#ffd36b", transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05; obj.add(ring); bonus.ring = ring;
  const lbl = makeLabel(3.2); lbl.position.set(0, 3.4, 0); obj.add(lbl); bonus.lbl = lbl;
  obj.rotation.y = -Math.PI / 2; // drives towards -X
  obj.position.set(L0.startX, 0, L0.z);
  scene.add(obj);
  bonus.obj = obj;
}
function triggerBonusTruck(delay = 1 + Math.random() * 3) {
  if (bonus.state !== "idle") return false;
  bonus.state = "wait"; bonus.t = delay;
  return true;
}
function removeBonusTruck() {
  if (bonus.obj) removeObj(bonus.obj);
  if (bonus.zoneRing) scene.remove(bonus.zoneRing);
  if (bonus.zoneLbl) removeObj(bonus.zoneLbl);
  for (let i = obstacles.length - 1; i >= 0; i--) if (obstacles[i].tag === "bonus") obstacles.splice(i, 1);
  Object.assign(bonus, { obj: null, glow: [], ring: null, zoneRing: null, zoneLbl: null, lbl: null, mats: [] });
}
function updateBonusTruck(dt, t, pp) {
  if (bonus.state === "idle") {
    // random visits: on the farm during the day from Lv 5, in the village all the time
    if (L(5) && (world.village || world.phase === "day")) {
      bonus.nextT -= dt;
      if (bonus.nextT <= 0) { bonus.nextT = world.village && L(34) ? 150 + Math.random() * 90 : 240 + Math.random() * 180; triggerBonusTruck(0.5); }
    }
    return;
  }
  if (bonus.state === "wait") { bonus.t -= dt; if (bonus.t <= 0) { buildBonusTruck(); bonus.state = "arrive"; bonus.t = 0; } return; }
  const o = bonus.obj, B = bonus.loc;
  if (!o || !B || B.village !== !!world.village) { removeBonusTruck(); bonus.state = "idle"; return; }
  const pulse = 0.5 + 0.5 * Math.sin(t * 6);
  for (const g of bonus.glow) g.material.opacity = 0.45 + 0.4 * pulse;
  if (bonus.ring) { bonus.ring.material.opacity = 0.35 + 0.4 * pulse; bonus.ring.scale.setScalar(1 + 0.08 * pulse); }
  for (const m of bonus.mats) m.emissiveIntensity = 0.15 + 0.35 * pulse;
  if (bonus.state === "arrive") {
    bonus.t += dt;
    const k = Math.min(1, bonus.t / 4.5), e = 1 - Math.pow(1 - k, 3); // ease out
    o.position.x = B.startX + (B.x - B.startX) * e;
    bonus.lbl.userData.set(["🚚 Bonus-Truck kommt!"]);
    if (k >= 1) {
      bonus.state = "open"; bonus.t = BONUS.time; bonus.earned = 0;
      // the bonus song itself starts (and ends) with the double honk; without music the horn plays alone
      if (settings.music) { try { bonusSong.currentTime = 0; bonusSong.play().catch(() => honk(2)); } catch (e) { honk(2); } }
      else honk(2);
      bonus.zoneRing = zoneRing(B.zone, B.village ? 2.2 : 1.1, "#ffd36b");
      if (B.village) { bonus.zoneLbl = makeLabel(2.6); bonus.zoneLbl.userData.set(["🚐 Hier mit dem", "Lieferwagen halten"]); bonus.zoneLbl.position.set(B.zone.x, 1.6, B.zone.z); scene.add(bonus.zoneLbl); }
      obstacles.push({ x: B.x - 1.2, z: B.z, r: 1.1, tag: "bonus" }, { x: B.x + 1.2, z: B.z, r: 1.1, tag: "bonus" });
      toast(B.village ? "🚚 Bonus-Truck! 60 s lang doppelter Preis – fahr mit dem Lieferwagen ran!" : "🚚 Bonus-Truck! 60 s lang doppelter Preis – bring ihm deine Ware!");
    }
    return;
  }
  if (bonus.state === "open") {
    bonus.t -= dt;
    bonus.lbl.userData.set([`🚚 Bonus 2× · ${Math.ceil(Math.max(0, bonus.t))} s`, `💰 ${Math.round(bonus.earned)} 🪙`], Math.max(0, bonus.t / BONUS.time));
    player.bonusT = (player.bonusT || 0) - dt;
    if (B.village) {
      // village: unload the van in the golden ring next to the truck
      if (van && van.load > 0 && player.bonusT <= 0 && dist2(van.obj.position.x, van.obj.position.z, B.zone.x, B.zone.z) < 3.2) {
        const q = VKEYS.find((k2) => van.cargo[k2] > 0);
        van.cargo[q]--; van.load--;
        const v = Math.round(VPROD[q].sell * vPriceMul() * BONUS.mul);
        const m = makeVProd(q); scene.add(m);
        fly(m, van.obj.position.clone().setY(1.5), new THREE.Vector3(B.x, 1.6, B.z), 0.35, () => scene.remove(m), 0.8);
        addVillageCash(v); bonus.earned += v; dirty = true;
        sfx.sell(); player.bonusT = 0.08;
      }
    } else {
      // farm: hand over everything you carry while standing in the golden ring
      const c = player.carrier;
      if (dist2(pp.x, pp.z, B.zone.x, B.zone.z) < 1.2 && player.bonusT <= 0) {
        const it = c.items.slice().reverse().find((i) => !i.flying);
        if (it) {
          const type = it.type;
          const m = takeCarry(c, type);
          const v = Math.round((BONUS_VALUE[type] || 5) * saleMul() * BONUS.mul);
          fly(m, m.position, new THREE.Vector3(B.x, 1.6, B.z), 0.3, () => scene.remove(m), 0.7);
          addCash(v); bonus.earned += v; dirty = true;
          sfx.sell(); player.bonusT = 0.12;
        }
      }
    }
    if (bonus.t <= 0) {
      bonus.state = "leave"; bonus.t = 0;
      if (bonus.zoneRing) { scene.remove(bonus.zoneRing); bonus.zoneRing = null; }
      if (bonus.zoneLbl) { removeObj(bonus.zoneLbl); bonus.zoneLbl = null; }
      for (let i = obstacles.length - 1; i >= 0; i--) if (obstacles[i].tag === "bonus") obstacles.splice(i, 1);
      if (bonusSong.paused) honk(2);
      if (B.village && bonus.earned > 0) {
        save.vTrucks = (save.vTrucks || 0) + 1;
        giveVillageMoney(bonus.earned);
        toast(`🚚 Bonus vorbei – ${Math.round(bonus.earned)} 🪙 verdient + ${Math.round(bonus.earned)} 🪙 Bonus obendrauf!`);
        bonus.earned *= 2;
        persist();
      } else toast(`🚚 Bonus vorbei – ${Math.round(bonus.earned)} 🪙 verdient!`);
    }
    return;
  }
  if (bonus.state === "leave") {
    bonus.t += dt;
    o.rotation.y = Math.PI / 2; // turn around and drive back east
    const k = Math.min(1, bonus.t / 4), e = k * k;
    o.position.x = B.x + (B.endX - B.x) * e;
    bonus.lbl.userData.set([`💰 ${Math.round(bonus.earned)} 🪙`]);
    if (k >= 1) { removeBonusTruck(); bonus.state = "idle"; }
  }
}

/* ============================== CHAPTER 3: VILLAGE ============================== */
const village = { built: false, ups: new Set(), courier: null, staff: null, lpad: null, stock: [], cash: { value: 0, coins: [], zone: null }, seats: [], cust: [], spawnT: 0 };
let van = null;
const CAFE3 = { x: VX - 12, z: -14, w: 16, d: 11 };
const SUPPLIER = { x: VX + 48, z: -14, zone: new THREE.Vector3(VX + 48, 0, -6.6) }; // north side: gates face the camera
const CROISSANT_BUY = 6, CROISSANT_SELL = 20, COFFEE3 = 12;
const croissantGeo = new THREE.TorusGeometry(0.14, 0.075, 6, 10, Math.PI * 1.25);
const croissantMat = mat("#e0a046");
function makeCroissant() {
  const m = mesh(croissantGeo, croissantMat);
  m.rotation.x = -Math.PI / 2;
  const g = new THREE.Group();
  m.position.y = 0.08;
  g.add(m);
  return g;
}
function vbox(w, h, d, m, x, y, z) { const me = mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z); scene.add(me); return me; }
function wallObstacles(x0, z0, x1, z1) {
  const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.ceil(len / 0.6));
  for (let i = 0; i <= n; i++) obstacles.push({ x: x0 + ((x1 - x0) * i) / n, z: z0 + ((z1 - z0) * i) / n, r: 0.45 });
}
// Plots kept free for the new village buildings (side: -1 = north, +1 = south; dx = x - VX)
const VRESERVE = [{ side: 1, dx: -16 }, { side: 1, dx: -6 }, { side: 1, dx: 4 }, { side: -1, dx: 4 }, { side: -1, dx: 34 }];
// merge static meshes (same material) into a few big meshes – hundreds of draw calls become a handful
function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const groups = new Map(), victims = [];
  root.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.userData.keepMesh) return;
    const attrs = ["position", "normal", "uv"].filter((a) => o.geometry.attributes[a]);
    if (!attrs.includes("normal")) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const a of Object.keys(g.attributes)) if (!attrs.includes(a)) g.deleteAttribute(a);
    // quantized (meshopt / int16, normalized) attributes must become float before baking world positions in
    for (const a of attrs) {
      const at = g.attributes[a];
      if (at.array instanceof Float32Array && !at.normalized && !at.isInterleavedBufferAttribute) continue;
      const n = at.itemSize, arr = new Float32Array(at.count * n), get = [at.getX, at.getY, at.getZ, at.getW];
      for (let i = 0; i < at.count; i++) for (let c = 0; c < n; c++) arr[i * n + c] = get[c].call(at, i);
      g.setAttribute(a, new THREE.BufferAttribute(arr, n));
    }
    g.morphAttributes = {};
    g.clearGroups();
    g.applyMatrix4(o.matrixWorld);
    const key = o.material.uuid + "|" + attrs.join(",") + "|" + (o.castShadow ? 1 : 0);
    if (!groups.has(key)) groups.set(key, { mat: o.material, list: [], cast: o.castShadow });
    groups.get(key).list.push(g);
    victims.push(o);
  });
  for (const o of victims) o.parent.remove(o);
  for (const { mat: mt, list, cast } of groups.values()) {
    const merged = list.length === 1 ? list[0] : mergeGeometries(list, false);
    if (!merged) continue;
    merged.computeBoundingSphere();
    const m = new THREE.Mesh(merged, mt);
    m.castShadow = cast; m.receiveShadow = true; m.matrixAutoUpdate = false;
    m.userData.keep = true;
    scene.add(m);
  }
}
// many copies of any object as InstancedMeshes (with proper culling)
function instObject(src, items, shadow = true) {
  if (!src || !items.length) return;
  src.updateMatrixWorld(true);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  src.traverse((o) => {
    if (!o.isMesh) return;
    const im = new THREE.InstancedMesh(o.geometry, o.material, items.length);
    items.forEach((it, k) => { e.set(0, it.ry || 0, 0); q.setFromEuler(e); p.set(it.x, 0, it.z); sc.setScalar(it.s || 1); m4.compose(p, q, sc).multiply(o.matrixWorld); im.setMatrixAt(k, m4); });
    im.castShadow = shadow; im.receiveShadow = true;
    im.computeBoundingSphere();
    scene.add(im);
  });
}
function gableRoof(w, d, h, roofMat) {
  const hw = d / 2 + 0.35, rh = Math.min(2.3, d * 0.42);
  const sh = new THREE.Shape();
  sh.moveTo(-hw, 0); sh.lineTo(hw, 0); sh.lineTo(0, rh); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: w + 0.5, bevelEnabled: false });
  geo.translate(0, 0, -(w + 0.5) / 2);
  const m = new THREE.Mesh(geo, roofMat);
  m.rotation.y = Math.PI / 2; m.position.y = h; m.castShadow = true; m.receiveShadow = true;
  return m;
}
let villageGroundMat = null;
function buildVillage() {
  if (village.built) return;
  village.built = true;
  const V = new THREE.Group(); // static decoration, merged at the end
  scene.add(V);
  // meadow ground with a soft texture
  const mc = document.createElement("canvas"); mc.width = mc.height = 256;
  const mx = mc.getContext("2d"); mx.fillStyle = "#8fb35a"; mx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2600; i++) { mx.fillStyle = Math.random() < 0.5 ? "rgba(190,214,120,.10)" : "rgba(60,96,40,.07)"; mx.fillRect(Math.random() * 256, Math.random() * 256, 1 + Math.random() * 3, 1 + Math.random() * 3); }
  const meadow = new THREE.CanvasTexture(mc); meadow.colorSpace = THREE.SRGBColorSpace; meadow.wrapS = meadow.wrapT = THREE.RepeatWrapping; meadow.repeat.set(44, 28);
  villageGroundMat = new THREE.MeshStandardMaterial({ map: meadow, roughness: 0.95 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 140), villageGroundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(VX, 0, 0);
  ground.receiveShadow = true;
  scene.add(ground);
  const asphalt = mat("#5d5f63"), walk = mat("#d6ccbb"), curb = mat("#b9b0a2"), dash = new THREE.MeshBasicMaterial({ color: "#f4f1e6" });
  // main street (x) + cross street (z)
  const road = (x, z, w, d) => { const r = mesh(new THREE.BoxGeometry(w, 0.05, d), asphalt, x, 0.025, z); r.castShadow = false; V.add(r); };
  road(VX, 0, 128, 6.5);
  road(VX + 22, 0, 6.5, 60);
  for (let x = VX - 60; x < VX + 62; x += 4) { if (Math.abs(x - (VX + 22)) < 4) continue; const d = mesh(new THREE.BoxGeometry(1.8, 0.01, 0.18), dash, x, 0.055, 0); d.castShadow = false; V.add(d); }
  for (let z = -28; z < 30; z += 4) { if (Math.abs(z) < 4) continue; const d = mesh(new THREE.BoxGeometry(0.18, 0.01, 1.8), dash, VX + 22, 0.055, z); d.castShadow = false; V.add(d); }
  // zebra crossings at the café and the crossroads
  for (const cx of [VX - 9, VX + 14]) for (let k = -2; k <= 2; k++) { const zb = mesh(new THREE.BoxGeometry(0.55, 0.012, 5.6), dash, cx + k * 0.95, 0.056, 0); zb.castShadow = false; V.add(zb); }
  for (const z of [-4.3, 4.3]) {
    const sw = mesh(new THREE.BoxGeometry(128, 0.12, 2.0), walk, VX, 0.06, z); sw.castShadow = false; V.add(sw);
    const cb = mesh(new THREE.BoxGeometry(128, 0.16, 0.18), curb, VX, 0.08, z - Math.sign(z) * 1.0); cb.castShadow = false; V.add(cb);
  }
  // houses: wooden farmhouses + plastered / brick town houses with gable roofs
  const wallCols = ["#a4462f", "#8f3b28", "#e8d5b0", "#d9a066", "#f1e4cc", "#c97c5d"].map((c) => mat(c));
  const roofCols = ["#3d3a3f", "#b5452e", "#7a4a35", "#4f5d6b"].map((c) => mat(c));
  const frameM = mat("#f7f1e3"), boxM = mat("#7a5232"), bloomM = [mat("#e75a7c"), mat("#f5c542"), mat("#ffffff")], leafM = mat("#5f9a3a");
  const doorCols = ["#2f5d7c", "#7c2f3b", "#2f6b4f", "#6b4a2f"].map((c) => mat(c));
  const bushes = [], flowers = [], trees = [];
  let k = 0;
  for (const side of [-1, 1]) {
    for (let x = VX - 56; x <= VX + 56; x += 10) {
      if (side < 0 && Math.abs(x - CAFE3.x) < 12) continue;
      if (side < 0 && Math.abs(x - SUPPLIER.x) < 11) continue;
      if (Math.abs(x - (VX + 22)) < 6) continue;
      if (VRESERVE.some((r) => r.side === side && r.dx === x - VX)) continue;
      const z = side * rand(11, 13);
      const town = (k++ % 3) !== 0;
      const w = rand(5.5, 7), d = rand(5, 6), h = town ? rand(3.6, 4.6) : rand(2.6, 3.2);
      const VH = ["Village_House_01_Ochre", "Village_House_02_Sage", "Village_House_03_Blue", "Village_House_04_Cream"];
      const vh = VH[k % 4];
      if (NM[vh]) {
        const hm = nm(vh, 1.45, side < 0 ? 0 : Math.PI); // model front is +Z -> towards the street
        const hx = side < 0 && x === VX - 26 ? x - 2.6 : x; // leave room for the café terrace
        hm.position.set(hx, 0, z);
        V.add(hm);
        obstacles.push({ x: hx, z, r: 3.0 }, { x: hx - 1.9, z, r: 2.4 }, { x: hx + 1.9, z, r: 2.4 });
      } else if (!town && NM.Farmhouse_01) {
        const fh = nm(k % 2 ? "Farmhouse_Gruen_01" : "Farmhouse_Blau_01", 1.05, side < 0 ? HOUSE_FRONT + Math.PI : HOUSE_FRONT);
        fh.position.set(x, 0, z);
        V.add(fh);
        obstacles.push({ x, z, r: 2.8 }, { x: x - 1.8, z, r: 2.2 }, { x: x + 1.8, z, r: 2.2 });
      } else {
        const g = new THREE.Group();
        g.position.set(x, 0, z);
        const wallM = pick(wallCols);
        g.add(mesh(new THREE.BoxGeometry(w, h, d), wallM, 0, h / 2, 0));
        g.add(mesh(new THREE.BoxGeometry(w + 0.12, 0.35, d + 0.12), curb, 0, 0.17, 0)); // plinth
        g.add(gableRoof(w, d, h, pick(roofCols)));
        const front = -side * (d / 2 + 0.03);
        g.add(mesh(new THREE.BoxGeometry(1.15, 1.85, 0.1), frameM, 0, 0.92, front));
        g.add(mesh(new THREE.BoxGeometry(0.9, 1.7, 0.12), pick(doorCols), 0, 0.85, front));
        g.add(mesh(new THREE.BoxGeometry(1.6, 0.12, 0.9), curb, 0, 0.06, front - side * 0.45)); // step
        for (const wx of [-w / 3, w / 3]) {
          for (const wy of h > 3.4 ? [h * 0.42, h * 0.78] : [h * 0.5]) {
            g.add(mesh(new THREE.BoxGeometry(1.05, 1.05, 0.08), frameM, wx, wy, front));
            g.add(mesh(new THREE.BoxGeometry(0.85, 0.85, 0.1), M.lantern, wx, wy, front));
            // flower box under the window
            g.add(mesh(new THREE.BoxGeometry(1.0, 0.2, 0.28), boxM, wx, wy - 0.62, front - side * 0.14));
            for (let f = 0; f < 4; f++) g.add(mesh(new THREE.IcosahedronGeometry(0.11, 0), f % 2 ? leafM : pick(bloomM), wx - 0.36 + f * 0.24, wy - 0.45, front - side * 0.16));
          }
        }
        if (Math.random() < 0.7) g.add(mesh(new THREE.BoxGeometry(0.6, 1.4, 0.6), mat("#7d6a5c"), w / 3, h + 1.1, side * 0.5));
        V.add(g);
        obstacles.push({ x, z, r: Math.min(w, d) / 2 + 0.3 }, { x: x - w / 3, z, r: d / 2 }, { x: x + w / 3, z, r: d / 2 });
      }
      // front gardens: bushes + flowers, a street tree every other plot
      bushes.push({ x: x - 2.6, z: side * 7.7, ry: rand(0, 6), s: rand(0.9, 1.15) }, { x: x + 2.6, z: side * 7.7, ry: rand(0, 6), s: rand(0.9, 1.15) });
      for (let f = 0; f < 3; f++) flowers.push({ x: x - 1.6 + f * 1.6, z: side * 8.3 + rand(-0.2, 0.2), ry: rand(0, 6), s: rand(0.8, 1.0) });
      if (k % 2 && !(side < 0 && Math.abs(x + 5 - SUPPLIER.x) < 10)) trees.push({ x: x + 5, z: side * 6.6, ry: rand(0, 6), s: 0.7 }); // keep the garage gates free
      const tl = nm("Farm_Lamp_Tall_01", 1.1);
      if (tl) { tl.position.set(x - 4.2, 0, side * 5.6); V.add(tl); }
      else {
        const lamp = new THREE.Group();
        lamp.position.set(x - 4.2, 0, side * 5.6);
        lamp.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 6), M.dark, 0, 1.3, 0));
        lamp.add(mesh(new THREE.BoxGeometry(0.3, 0.35, 0.3), M.lantern, 0, 2.7, 0));
        V.add(lamp);
      }
    }
  }
  // woods behind the house rows
  for (const side of [-1, 1]) for (let x = VX - 64; x <= VX + 64; x += rand(4.5, 7)) {
    if (Math.abs(x - (VX + 22)) < 5) continue;
    trees.push({ x, z: side * rand(20, 27), ry: rand(0, 6), s: rand(0.8, 1.2) });
    if (Math.random() < 0.5) trees.push({ x: x + rand(-2, 2), z: side * rand(28, 34), ry: rand(0, 6), s: rand(0.9, 1.3) });
  }
  if (assets.trees.length) instObject(assets.trees[0], trees, true);
  const bKinds = ["Bush_Flowering_02", "Bush_Berry_02", "Bush_Round_01", "Bush_Tall_02"];
  bKinds.forEach((bk, bi) => { const its = bushes.filter((_, i2) => i2 % bKinds.length === bi); if (NM[bk]) instObject(NM[bk], its, false); });
  if (NM.Flowers_Cream_01) instObject(NM.Flowers_Cream_01, flowers, false);
  // bunting across the main street
  const flagCols = ["#e63946", "#f4a261", "#2a9d8f", "#e9c46a", "#457b9d"];
  const flagGeo = new THREE.ConeGeometry(0.22, 0.42, 3);
  const flags = [];
  for (const bx of [VX - 44, VX - 24, VX - 4, VX + 36, VX + 59]) {
    for (const sz of [-1, 1]) V.add(mesh(new THREE.CylinderGeometry(0.06, 0.07, 4.6, 6), M.woodDark, bx, 2.3, sz * 5.3));
    const cord = mesh(new THREE.CylinderGeometry(0.015, 0.015, 10.6, 4), M.dark, bx, 4.35, 0); cord.rotation.x = Math.PI / 2; V.add(cord);
    for (let f = 0; f < 15; f++) { const fz = -4.9 + f * 0.7; flags.push({ x: bx, y: 4.35 - 0.35 * (1 - Math.pow(fz / 5.3, 2)) - 0.22, z: fz, c: flagCols[f % flagCols.length] }); }
  }
  const fim = new THREE.InstancedMesh(flagGeo, new THREE.MeshStandardMaterial({ roughness: 0.8 }), flags.length);
  const fm4 = new THREE.Matrix4(), fq = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI, 0, 0)), fsc = new THREE.Vector3(1, 1, 0.25), fp = new THREE.Vector3(), fc = new THREE.Color();
  flags.forEach((f, i2) => { fp.set(f.x, f.y, f.z); fm4.compose(fp, fq, fsc); fim.setMatrixAt(i2, fm4); fim.setColorAt(i2, fc.set(f.c)); });
  fim.computeBoundingSphere();
  scene.add(fim);
  // benches along the sidewalks
  const benchM = mat("#8a5a33");
  for (const [bx, side] of [[VX - 32, -1], [VX - 22, 1], [VX + 9, 1], [VX + 28, -1], [VX + 50, 1]]) {
    const b = new THREE.Group(); b.position.set(bx, 0, side * 5.9); b.rotation.y = side < 0 ? 0 : Math.PI;
    b.add(mesh(new THREE.BoxGeometry(1.8, 0.08, 0.5), benchM, 0, 0.48, 0));
    b.add(mesh(new THREE.BoxGeometry(1.8, 0.45, 0.08), benchM, 0, 0.78, -0.24));
    for (const lx of [-0.75, 0.75]) b.add(mesh(new THREE.BoxGeometry(0.08, 0.48, 0.45), M.dark, lx, 0.24, 0));
    V.add(b);
  }
  buildCafe3(V);
  buildSupplier(V);
  mergeStatic(V);
  scene.remove(V);
  for (const c of [...V.children]) scene.add(c); // labels / sprites that were not merged
  buildVan();
  buildVLevelPad();
  for (const id of Object.keys(VUP_BUILD)) if (save.owned[id]) buildVUp(id);
}
function buildCafe3(V = scene) {
  const { x, z, w, d } = CAFE3;
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  // checkered floor
  const c1 = mat("#efe3cf"), c2 = mat("#c9a77a");
  for (let i = 0; i < w; i += 1) for (let j = 0; j < d; j += 1) {
    const t = mesh(new THREE.BoxGeometry(1, 0.06, 1), (i + j) % 2 ? c1 : c2, -w / 2 + 0.5 + i, 0.04, -d / 2 + 0.5 + j);
    t.castShadow = false;
    g.add(t);
  }
  // low walls so you can look inside from above, door gap in the street-facing wall (+z)
  const wallM = mat("#7a9a6a"), trim = mat("#f4ead8");
  const H = 1.5;
  const wall = (wx, wz, ww, wd) => { g.add(mesh(new THREE.BoxGeometry(ww, H, wd), wallM, wx, H / 2, wz)); g.add(mesh(new THREE.BoxGeometry(ww + 0.05, 0.12, wd + 0.05), trim, wx, H + 0.06, wz)); };
  wall(0, -d / 2, w, 0.3);
  wall(-w / 2, 0, 0.3, d);
  wall(w / 2, 0, 0.3, d);
  const gap = 2.6;
  wall(-(w / 4 + gap / 4), d / 2, w / 2 - gap / 2, 0.3);
  wall(w / 4 + gap / 4, d / 2, w / 2 - gap / 2, 0.3);
  // counter along the back wall
  g.add(mesh(new THREE.BoxGeometry(8, 1.0, 1.0), M.wood, -2, 0.5, -d / 2 + 1.3));
  g.add(mesh(new THREE.BoxGeometry(8.2, 0.1, 1.15), M.woodDark, -2, 1.05, -d / 2 + 1.3));
  g.add(mesh(new THREE.BoxGeometry(0.8, 0.8, 0.6), new THREE.MeshStandardMaterial({ color: "#b8c2cc", metalness: 0.7, roughness: 0.3 }), 1.4, 1.5, -d / 2 + 1.3));
  // tables + chairs
  const tableM = mat("#8a5a33"), chairM = mat("#c0392b");
  const seats = [];
  for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) {
    const tx = -4.5 + c * 4.0, tz = -0.6 + r * 2.8;
    g.add(mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.06, 14), tableM, tx, 0.78, tz));
    g.add(mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.78, 8), M.dark, tx, 0.39, tz));
    for (const sx of [-1, 1]) {
      g.add(mesh(new THREE.BoxGeometry(0.45, 0.08, 0.45), chairM, tx + sx * 0.95, 0.47, tz));
      g.add(mesh(new THREE.BoxGeometry(0.08, 0.55, 0.45), chairM, tx + sx * 1.18, 0.75, tz));
      seats.push({ x: x + tx + sx * 0.95, z: z + tz, face: -sx, taken: null });
    }
    obstacles.push({ x: x + tx, z: z + tz, r: 0.7 });
  }
  // plants + awning over the door
  for (const px of [-w / 2 + 0.7, w / 2 - 0.7]) g.add(mesh(new THREE.IcosahedronGeometry(0.45, 0), M.leaf, px, 0.6, d / 2 - 0.7));
  for (let i = 0; i < 5; i++) { const st = mesh(new THREE.BoxGeometry(0.6, 0.06, 1.4), i % 2 ? M.white : mat("#2a9d8f"), -1.2 + i * 0.6, 2.2, d / 2 + 0.6); st.rotation.x = 0.35; g.add(st); }
  // flower troughs along the front wall
  for (const fx of [-w / 2 + 2.2, -w / 2 + 4.6, w / 2 - 4.6, w / 2 - 2.2]) {
    g.add(mesh(new THREE.BoxGeometry(1.8, 0.35, 0.45), mat("#7a5232"), fx, 0.18, d / 2 + 0.45));
    for (let f = 0; f < 5; f++) g.add(mesh(new THREE.IcosahedronGeometry(0.16, 0), f % 2 ? M.leaf : mat(pick(["#e75a7c", "#f5c542", "#c77dff"])), fx - 0.7 + f * 0.35, 0.45, d / 2 + 0.45));
  }
  V.add(g);
  village.seats = seats;
  // obstacles for walls (player)
  wallObstacles(x - w / 2, z - d / 2, x + w / 2, z - d / 2);
  wallObstacles(x - w / 2, z - d / 2, x - w / 2, z + d / 2);
  wallObstacles(x + w / 2, z - d / 2, x + w / 2, z + d / 2);
  wallObstacles(x - w / 2, z + d / 2, x - gap / 2 - 0.2, z + d / 2);
  wallObstacles(x + gap / 2 + 0.2, z + d / 2, x + w / 2, z + d / 2);
  wallObstacles(x - 6, z - d / 2 + 1.3, x + 2, z - d / 2 + 1.3);
  village.door = new THREE.Vector3(x, 0, z + d / 2);
  village.doorOut = new THREE.Vector3(x, 0, z + d / 2 + 1.6);
  village.counter = new THREE.Vector3(x - 2, 0, z - d / 2 + 2.3);
  village.delivery = new THREE.Vector3(x + 3, 0, -2.0);
  zoneRing(village.delivery, 2.2, "#ffd27a");
  const sign = makeLabel(3.6); sign.userData.set(["☕ Kaffeehaus"]); sign.position.set(x, 3.4, z + d / 2 + 0.6); scene.add(sign);
  const dl = makeLabel(2.6); dl.userData.set(["🚐 Anlieferung"]); dl.position.set(village.delivery.x, 1.6, village.delivery.z); scene.add(dl);
  village.stockLbl = makeLabel(2.8); village.stockLbl.position.set(x - 2, 3.0, z - d / 2 + 1.3); scene.add(village.stockLbl);
  village.cash.zone = new THREE.Vector3(x + 4.5, 0, z - d / 2 + 2.4);

}
function buildTerrace() {
  if (!village.built) return;
  const tableM = mat("#8a5a33"), chairM = mat("#2a9d8f");
  for (let c = 0; c < 3; c++) {
    const tx = CAFE3.x - CAFE3.w / 2 - 2.6, tz = CAFE3.z - 3 + c * 3;
    const cf = nm(["Cafe_Furniture_Orange_01", "Cafe_Furniture_Yellow_01", "Cafe_Furniture_Turquoise_01"][c], 0.85);
    if (cf) {
      cf.position.set(tx, 0, tz);
      scene.add(cf);
      for (const sz of [-1, 1]) village.seats.push({ x: tx, z: tz + sz * 0.9, face: 0, taken: null, outside: true });
      obstacles.push({ x: tx, z: tz, r: 0.7 });
      continue;
    }
    scene.add(mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.06, 14), tableM, tx, 0.78, tz));
    scene.add(mesh(new THREE.CylinderGeometry(0.07, 0.1, 0.78, 8), M.dark, tx, 0.39, tz));
    scene.add(mesh(new THREE.ConeGeometry(1.0, 0.45, 8), mat(pick(["#e76f51", "#f5b82e", "#5aa9e6"])), tx, 2.2, tz));
    scene.add(mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.2, 6), M.white, tx, 1.1, tz));
    for (const sz of [-1, 1]) {
      scene.add(mesh(new THREE.BoxGeometry(0.45, 0.08, 0.45), chairM, tx, 0.47, tz + sz * 0.9));
      village.seats.push({ x: tx, z: tz + sz * 0.9, face: 0, taken: null, outside: true });
    }
    obstacles.push({ x: tx, z: tz, r: 0.7 });
  }
}
// wholesale garage: one gate per product; the van drives in by itself and is loaded within 5 s
const GATE_FRONT_Z = -6.6, GATE_IN_Z0 = -12.4;
const gateInZ = () => (save.owned.vanBig ? GATE_IN_Z0 - 1.1 : GATE_IN_Z0); // the long truck drives in deeper
const gateX = (k) => SUPPLIER.x + (VPROD[k].col - 1.5) * 3.6;
const supZone = (k) => new THREE.Vector3(gateX(k), 0, GATE_FRONT_Z);
function supplierKeyAt() { return null; }
const GATE_COL = { croissant: "#e0a046", brezel: "#8a4b22", torte: "#e86a92", eis: "#7ec8e3" };
function buildSupplier(V = scene) {
  const g = new THREE.Group();
  g.position.set(SUPPLIER.x, 0, SUPPLIER.z);
  const wallM = mat("#d9cbb0"), roofM = mat("#6b7a86"), dark = mat("#2b2f33"), trim = mat("#f4ead8");
  g.add(mesh(new THREE.BoxGeometry(15.6, 4.6, 7), wallM, 0, 2.3, 0));
  g.add(mesh(new THREE.BoxGeometry(16.2, 0.35, 7.6), roofM, 0, 4.75, 0));
  g.add(mesh(new THREE.BoxGeometry(15.8, 0.5, 0.3), trim, 0, 4.2, 3.55));
  for (const k of VKEYS) {
    const lx = gateX(k) - SUPPLIER.x;
    g.add(mesh(new THREE.BoxGeometry(3.0, 3.2, 0.06), dark, lx, 1.6, 3.53)); // dark opening behind the roller door
    const fr = mat(GATE_COL[k]);
    g.add(mesh(new THREE.BoxGeometry(3.3, 0.25, 0.2), fr, lx, 3.3, 3.62));
    for (const sx of [-1.6, 1.6]) g.add(mesh(new THREE.BoxGeometry(0.2, 3.3, 0.2), fr, lx + sx, 1.65, 3.62));
    const lane = mesh(new THREE.BoxGeometry(2.6, 0.02, 3.6), mat("#cfc6b6"), lx, 0.07, 5.4); lane.castShadow = false; g.add(lane);
    for (let st = 0; st < 3; st++) { const s2 = mesh(new THREE.BoxGeometry(0.3, 0.025, 1.2), fr, lx, 0.085, 4.4 + st * 1.4); s2.castShadow = false; g.add(s2); }
  }
  for (const [hx, hz] of [[-8.6, -1.5], [8.6, -1.8], [8.9, 0.6]]) { const hb = nm("Hay_Bale_Round_01", 0.8, rand(0, 3)); if (hb) { hb.position.set(hx, 0, hz); g.add(hb); } }
  V.add(g);
  // roller doors stay separate meshes (they open)
  village.gates = {};
  const doorM = new THREE.MeshStandardMaterial({ color: "#a9b2ba", metalness: 0.4, roughness: 0.5 });
  for (const k of VKEYS) {
    const door = new THREE.Group();
    for (let r = 0; r < 8; r++) door.add(mesh(cg("Box", 2.9, 0.36, 0.08), doorM, 0, 0.19 + r * 0.38, 0));
    const ic = document.createElement("canvas"); ic.width = ic.height = 256;
    const ix = ic.getContext("2d");
    ix.fillStyle = "#fff8e6"; ix.beginPath(); ix.arc(128, 128, 118, 0, Math.PI * 2); ix.fill();
    ix.lineWidth = 14; ix.strokeStyle = GATE_COL[k]; ix.stroke();
    ix.font = "150px sans-serif"; ix.textAlign = "center"; ix.textBaseline = "middle"; ix.fillText(VPROD[k].icon, 128, 140);
    const itex = new THREE.CanvasTexture(ic); itex.colorSpace = THREE.SRGBColorSpace;
    const icon = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: itex, transparent: true }));
    icon.position.set(0, 1.65, 0.06);
    door.add(icon);
    door.position.set(gateX(k), 0, SUPPLIER.z + 3.58); // just in front of the wall
    scene.add(door);
    const sign = makeLabel(2.6); sign.position.set(gateX(k), 5.6, SUPPLIER.z + 3.6); scene.add(sign);
    village.gates[k] = { door, sign, open: 0, want: 0 };
  }
  for (let x = SUPPLIER.x - 7.2; x <= SUPPLIER.x + 7.3; x += 1.2) obstacles.push({ x, z: SUPPLIER.z - 1.9, r: 1.5 }, { x, z: SUPPLIER.z + 1.9, r: 1.5 });
  const sign = makeLabel(4.4); sign.userData.set(["🏭 Großhandel-Garage", "Vor ein Tor fahren · Symbol antippen"]); sign.position.set(SUPPLIER.x, 6.0, SUPPLIER.z); scene.add(sign);
  SUPPLIER.zone = supZone("croissant");
}
function updateGates(dt) {
  if (!village.gates) return;
  for (const k of VKEYS) {
    const gt = village.gates[k];
    gt.open += Math.max(-dt * 1.6, Math.min(dt * 1.6, gt.want - gt.open));
    const sc = 1 - 0.9 * gt.open;
    gt.door.scale.y = sc;
    gt.door.position.y = 3.05 * (1 - sc);
    gt.sign.userData.set(vOpen(k) ? [`${VPROD[k].icon} ${VPROD[k].name}`, `${VPROD[k].buy} 🪙/Stück`] : [`🔒 ${VPROD[k].icon} ${VPROD[k].name}`, VPROD[k].need && save.level >= VPROD[k].lv ? "Eisdiele nötig" : `ab Level ${VPROD[k].lv}`]);
  }
}
// screen buttons: blinking product symbol -> green check -> automatic loading
const gateUI = { near: null, sel: null };
const gateBtnEl = document.getElementById("gateBtn"), gateOkEl = document.getElementById("gateOk");
if (gateBtnEl) gateBtnEl.addEventListener("click", (e) => { e.stopPropagation(); if (gateUI.near && vOpen(gateUI.near)) { gateUI.sel = gateUI.near; sfx.pick(); } });
if (gateOkEl) gateOkEl.addEventListener("click", (e) => { e.stopPropagation(); if (gateUI.sel) startVanAuto(gateUI.sel); });
const gateProj = new THREE.Vector3();
function updateGateUI() {
  if (!gateBtnEl || !gateOkEl) return;
  let near = null;
  if (world.village && van && van.driving && !van.auto && Math.abs(van.speed) < 4) {
    for (const k of VKEYS) { const zf = supZone(k); if (dist2(van.obj.position.x, van.obj.position.z, zf.x, zf.z) < 3.0) near = k; }
  }
  if (near !== gateUI.near) gateUI.sel = null;
  gateUI.near = near;
  if (!near) { gateBtnEl.hidden = true; gateOkEl.hidden = true; return; }
  gateProj.set(gateX(near), 2.6, GATE_FRONT_Z + 0.6).project(camera);
  const sx = (gateProj.x * 0.5 + 0.5) * innerWidth, sy = (-gateProj.y * 0.5 + 0.5) * innerHeight;
  const el = gateUI.sel ? gateOkEl : gateBtnEl, other = gateUI.sel ? gateBtnEl : gateOkEl;
  other.hidden = true;
  el.hidden = false;
  el.style.left = sx + "px"; el.style.top = sy + "px";
  if (!gateUI.sel) {
    const open = vOpen(near);
    gateBtnEl.textContent = open ? VPROD[near].icon : "🔒";
    gateBtnEl.classList.toggle("locked", !open);
  }
}
function startVanAuto(k) {
  gateUI.sel = null;
  if (!vOpen(k) || !van || van.auto) return;
  const free = van.cap - van.load;
  if (free <= 0) { toast("🚐 Der Lieferwagen ist schon voll"); return; }
  const n = Math.min(free, Math.floor(save.money / VPROD[k].buy));
  if (n <= 0) { toast("💸 Nicht genug Geld zum Einkaufen"); return; }
  van.auto = { k, phase: "align", t: 0, from: van.obj.position.clone(), fromH: van.heading, n, done: 0 };
  van.speed = 0;
  sfx.buy();
}
function updateVanAuto(dt) {
  const a = van.auto, p = van.obj.position, gx = gateX(a.k), gt = village.gates[a.k];
  const ease = (x) => x * x * (3 - 2 * x);
  a.t += dt;
  if (a.phase === "align") {
    const k = Math.min(1, a.t / 0.9), e = ease(k);
    p.set(a.from.x + (gx - a.from.x) * e, 0, a.from.z + (GATE_FRONT_Z - a.from.z) * e);
    const dh = Math.atan2(Math.sin(Math.PI - a.fromH), Math.cos(Math.PI - a.fromH));
    van.heading = a.fromH + dh * e;
    gt.want = 1;
    if (k >= 1) { a.phase = "in"; a.t = 0; van.heading = Math.PI; }
  } else if (a.phase === "in") {
    const k = Math.min(1, a.t / 1.3), e = ease(k);
    p.set(gx, 0, GATE_FRONT_Z + (gateInZ() - GATE_FRONT_Z) * e);
    if (k >= 1) { a.phase = "load"; a.t = 0; }
  } else if (a.phase === "load") {
    const want = Math.min(a.n, Math.floor((a.t / 5) * a.n + 1e-6));
    while (a.done < want && save.money >= VPROD[a.k].buy && van.load < van.cap) { a.done++; van.cargo[a.k]++; van.load++; save.money -= VPROD[a.k].buy; dirty = true; if (a.done % 3 === 0) sfx.pay(); }
    van.lbl.userData.set([`${VPROD[a.k].icon} lädt … ${a.done}/${a.n}`], a.t / 5);
    if (a.t >= 5) { a.phase = "out"; a.t = 0; }
  } else if (a.phase === "out") {
    const k = Math.min(1, a.t / 1.3), e = ease(k);
    p.set(gx, 0, gateInZ() + (GATE_FRONT_Z - gateInZ()) * e);
    if (k > 0.6) gt.want = 0;
    if (k >= 1) { toast(`✅ ${a.done}× ${VPROD[a.k].icon} ${VPROD[a.k].name} geladen`); van.auto = null; van.speed = 0; }
  }
  van.obj.rotation.y = van.heading;
  player.obj.position.set(p.x, 0, p.z);
}
const VAN_SCALE = 0.85; // same scale for both trucks (the upgrade is simply longer)
function vanModel() {
  const name = save.owned.vanBig ? "Delivery_Truck_02_Upgrade" : "Delivery_Truck_01";
  return NM[name] ? nm(name, VAN_SCALE) : null;
}
function swapVanModel() {
  if (!van) return;
  const nb = vanModel();
  if (!nb) return;
  van.obj.remove(van.body);
  van.obj.add(nb);
  van.body = nb;
  van.rad = save.owned.vanBig ? 1.55 : 1.2;
}
function buildVan() {
  const obj = new THREE.Group();
  let body = vanModel();
  if (body) {}
  else if (assets.van) body = assets.van;
  else {
    body = new THREE.Group();
    body.add(mesh(new THREE.BoxGeometry(1.8, 1.5, 3.6), mat("#f4ead8"), 0, 1.15, 0));
    body.add(mesh(new THREE.BoxGeometry(1.82, 0.3, 3.62), mat("#2a9d8f"), 0, 0.75, 0));
    body.add(mesh(new THREE.BoxGeometry(1.6, 0.6, 0.05), new THREE.MeshStandardMaterial({ color: "#bfe3ff" }), 0, 1.5, 1.81));
    for (const [wx, wz] of [[-0.9, 1.1], [0.9, 1.1], [-0.9, -1.1], [0.9, -1.1]]) { const w = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 14), M.dark, wx, 0.38, wz); w.rotation.z = Math.PI / 2; body.add(w); }
  }
  body.rotation.y += VAN_ROT;
  obj.add(body);
  obj.position.set(VX - 4, 0, -1.6);
  obj.rotation.y = Math.PI / 2;
  scene.add(obj);
  const lbl = makeLabel(2.2);
  lbl.position.set(0, 3.0, 0);
  obj.add(lbl);
  van = { obj, body, lbl, rad: save.owned.vanBig ? 1.55 : 1.2, heading: Math.PI / 2, speed: 0, cap: vanCap(), load: 0, cargo: { croissant: 0, brezel: 0, torte: 0, eis: 0 }, driving: false, actT: 0, crates: [] };
}
const VAN_ROT = 0;
function toggleVan() {
  if (!van || !world.village || van.auto) return;
  if (van.driving) {
    van.driving = false;
    const side = new THREE.Vector3(Math.cos(van.heading), 0, -Math.sin(van.heading)).multiplyScalar(1.8);
    player.obj.position.copy(van.obj.position).add(side);
    collide(player.obj.position);
    player.obj.visible = true;
    tone(330, 0.08, "triangle", 0.05);
  } else if (dist2(player.obj.position.x, player.obj.position.z, van.obj.position.x, van.obj.position.z) < 3.0) {
    van.driving = true;
    player.obj.visible = false;
    tone(520, 0.08, "triangle", 0.05, 1.3);
  }
}
function driveVan(inp, dt) {
  const v = van;
  if (inp.m > 0) {
    const target = Math.atan2(inp.x, inp.z);
    let diff = Math.atan2(Math.sin(target - v.heading), Math.cos(target - v.heading));
    v.heading += Math.max(-3.2 * dt, Math.min(3.2 * dt, diff));
    const want = 15 * vanSpeedMul() * inp.m * (Math.abs(diff) > 1.6 ? 0.35 : 1);
    v.speed += (want - v.speed) * Math.min(1, dt * 2.2);
  } else v.speed *= Math.exp(-dt * 3);
  const p = v.obj.position;
  p.x += Math.sin(v.heading) * v.speed * dt;
  p.z += Math.cos(v.heading) * v.speed * dt;
  const before = p.clone();
  for (const o of obstacles) {
    if (Math.abs(o.x - p.x) > 6 || Math.abs(o.z - p.z) > 6) continue;
    const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), rr = o.r + (v.rad || 1.1);
    if (d < rr && d > 1e-4) { p.x = o.x + (dx / d) * rr; p.z = o.z + (dz / d) * rr; }
  }
  if (p.distanceTo(before) > 0.01) v.speed *= 0.6;
  p.x = Math.min(VBOUNDS.x1, Math.max(VBOUNDS.x0, p.x));
  p.z = Math.min(VBOUNDS.z1, Math.max(VBOUNDS.z0, p.z));
  v.obj.rotation.y = v.heading;
  v.body.rotation.z = Math.max(-0.05, Math.min(0.05, -(v.speed / 15) * 0.05));
  player.obj.position.set(p.x, 0, p.z);
}
function enterVillage(silent) {
  billMode = true;
  document.body.classList.add("village");
  buildVillage();
  world.village = true;
  if (world.phase === "night") endNight(false);
  for (const it of player.carrier.items) scene.remove(it.mesh);
  player.carrier.items.length = 0;
  player.obj.position.set(VX - 6.5, 0, -3.0);
  camFocus.set(VX - 6.5, 0, -3.0);
  const hint = document.getElementById("vanBtn");
  if (hint) hint.style.display = "";
  if (!silent) toast("🏘️ Willkommen im Dorf! Steig in den Lieferwagen (E oder Knopf) und hol Croissants beim Großhandel");
}
function villageGoal() {
  if (!save.vDelivered) {
    if (!van.driving && van.load === 0) return ["🚐 Steig in den Lieferwagen (E / Knopf unten rechts)", van.obj.position];
    if (van.load === 0) return ["🥐 Fahr vor das 🥐-Tor der Großhandel-Garage und tipp auf das blinkende Symbol", SUPPLIER.zone];
    return ["🚐 Bring die Croissants zur Anlieferung am Kaffeehaus", village.delivery];
  }
  if (bonus.state === "open" && bonus.loc && bonus.loc.village) return ["🚚 Bonus-Truck! Fahr mit vollem Lieferwagen ran – doppelter Preis", new THREE.Vector3(bonus.loc.x, 0, bonus.loc.z)];
  if (village.stock.length < 6 && van.load === 0 && !save.owned.vCourier) return ["🚐 Das Café ist fast leer – hol Nachschub in der Großhandel-Garage", SUPPLIER.zone];
  if (van.load > 0 && !van.driving) return ["🚐 Dein Lieferwagen ist beladen – bring die Ware zum Kaffeehaus", village.delivery];
  const ups = UPGRADES.filter((u) => u.village && !save.owned[u.id] && (!u.cond || u.cond()));
  const aff = ups.find((u) => save.money >= u.cost - save.paid[u.id]);
  if (aff) return [`⭐ Kaufe: ${aff.name} (${Math.ceil(aff.cost - save.paid[aff.id])} 🪙)`, new THREE.Vector3(aff.x, 0, aff.z)];
  const lpPos = new THREE.Vector3(VLEVEL_PAD.x, 0, VLEVEL_PAD.z);
  if (save.level < 40) {
    const q = VQUEST[save.level];
    if (q && !vQuestDone(save.level)) {
      const open = q.find((x) => (save[x.key] || 0) < x.n);
      if (open.key === "vSoldE" && !save.owned.vIce) return ["🍦 Für das Dorffest brauchst du die Eisdiele", new THREE.Vector3(VX + 4, 0, -6.8)];
      if (open.key === "vTrucks") return [`🎯 ${VQUEST_NAME[save.level]}: ${open.label} (${save.vTrucks}/${open.n}) – warte auf den Bonus-Truck`, null];
      const qk = VKEYS.find((k2) => VPROD[k2].sold === open.key);
      if (qk && van.cargo[qk] > 0) return [`🎯 „${VQUEST_NAME[save.level]}“: bring ${VPROD[qk].icon} mit dem Lieferwagen zum Quest-Stand (${Math.min(save[open.key] || 0, open.n)}/${open.n})`, new THREE.Vector3(VLEVEL_PAD.x, 0, VLEVEL_PAD.z)];
      return [`🎯 Quest „${VQUEST_NAME[save.level]}“: ${open.label} ${Math.min(save[open.key] || 0, open.n)}/${open.n} – im Café oder am Quest-Stand abladen`, qk ? SUPPLIER.zone : null];
    }
    const left = Math.ceil(levelCost(save.level) - save.levelPaid);
    if (save.money >= left) return [`⭐ Level ${save.level + 1}: ${PERKS[save.level + 1]} (${left} 🪙)`, lpPos];
    if (!ups.length || save.money >= 0) {
      if (ups.length && ups[0].cost - save.paid[ups[0].id] < left) { const u = ups[0]; return [`💰 Spare für: ${u.name} (${Math.floor(Math.min(save.money, u.cost))}/${u.cost} 🪙)`, null]; }
      return [`💰 Spare für Level ${save.level + 1}: ${PERKS[save.level + 1]} (${Math.floor(Math.min(save.money, left))}/${left} 🪙)`, null];
    }
  }
  if (ups.length) { const u = ups[0]; return [`💰 Spare für: ${u.name} (${Math.floor(Math.min(save.money, u.cost))}/${u.cost} 🪙)`, null]; }
  return ["🏆 Dorf-Meister! Das Dorf blüht – genieß dein Kaffeehaus", null];
}
function stockSlot(i, out) {
  return out.set(CAFE3.x - 5.6 + (i % 12) * 0.6, 1.14 + Math.floor(i / 12) * 0.12, CAFE3.z - CAFE3.d / 2 + 1.3);
}
function updateVillage(dt, t, pp) {
  if (!world.village) return;
  // farm keeps earning in the background
  if (cash.value > 0) { cash.value = 0; for (const m of cash.coins) scene.remove(m); cash.coins = []; }
  village.farmT = (village.farmT || 0) + dt;
  if (village.farmT >= 60) { village.farmT = 0; giveVillageMoney(150); toast("🚜 Deine Farm schickt dir 150 🪙"); }
  const v = van;
  v.cap = vanCap();
  v.load = VKEYS.reduce((a, q) => a + (v.cargo[q] || 0), 0);
  v.lbl.userData.set([(VKEYS.filter((q) => v.cargo[q]).map((q) => VPROD[q].icon + v.cargo[q]).join(" ") || "leer") + `  ·  ${v.load}/${v.cap}`]);
  // van button text
  const vb = document.getElementById("vanBtn");
  if (vb) {
    const near = dist2(pp.x, pp.z, v.obj.position.x, v.obj.position.z) < 3.0;
    vb.textContent = v.driving ? "🚪 Aussteigen" : "🚐 Einsteigen";
    vb.disabled = !v.driving && !near;
  }
  v.actT -= dt;
  if (v.driving && !v.auto && Math.abs(v.speed) < 4 && v.actT <= 0) {
    // buy at the supplier
    // unload at the café (loading happens in the garage)
    if (dist2(v.obj.position.x, v.obj.position.z, village.delivery.x, village.delivery.z) < 3.8 && v.load > 0 && village.stock.length < VSTOCK_MAX) {
      const ck = VKEYS.reduce((a, b) => (v.cargo[b] > v.cargo[a] ? b : a));
      v.cargo[ck]--; v.load--; v.actT = 0.06;
      const m = makeVProd(ck);
      scene.add(m);
      const target = stockSlot(village.stock.length, new THREE.Vector3());
      village.stock.push(m);
      fly(m, v.obj.position.clone().setY(1.5), target, 0.5, null, 1.4);
      if (!save.vDelivered) { save.vDelivered = 1; dirty = true; }
      sfx.drop();
    }
  }
  village.stockLbl.userData.set([VKEYS.filter(vOpen).map((q) => VPROD[q].icon + " " + vStockCount(q)).join("  ") + "  ·  ☕ ∞"]);
  updateGates(dt);
  updateGateUI();
  engineUpdate(!!(v.driving && !paused), v.speed, dt);
  updateVLevelPad(dt, pp);
  updateCourier(dt);
  updateVillageExtras(dt);
  // café cash
  if (village.cash.value > 0 && dist2(pp.x, pp.z, village.cash.zone.x, village.cash.zone.z) < 1.2 && !v.driving) {
    const amt = Math.min(village.cash.value, Math.max(0, goldCap() - save.money));
    save.money += amt; village.cash.value -= amt;
    if (village.cash.value <= 0.01) { village.cash.value = 0; for (const m of village.cash.coins) scene.remove(m); village.cash.coins = []; }
    dirty = true; sfx.coin();
  }
  updateVillageCustomers(dt);
}
function addVillageCash(v) { giveVillageMoney(v); }
let vCustId = 0;
function updateVillageCustomers(dt) {
  const list = village.cust;
  const queueing = list.filter((c) => c.state === "toDoor" || c.state === "queue");
  // re-number the queue every frame: guests already inside first (in arrival order), then those still walking
  // -> no gaps, nobody waits behind a guest that is still out on the street
  const inside = queueing.filter((c) => c.state === "queue").sort((a, b) => a.qT - b.qT);
  const walking = queueing.filter((c) => c.state === "toDoor").sort((a, b) => a.g.position.distanceToSquared(village.door) - b.g.position.distanceToSquared(village.door));
  inside.concat(walking).forEach((c, i) => { if (c.slot !== i) { c.slot = i; if (i !== 0) { c.t = 0; } } });
  const wanted = Math.min(12, Math.max(2, Math.ceil(village.stock.length / 2) + 1));
  village.spawnT -= dt;
  if (village.spawnT <= 0 && queueing.length < wanted) {
    village.spawnT = 0.8 / vCustMul();
    const cust = makeCustomer();
    const fromLeft = Math.random() < 0.5;
    cust.g.position.set(CAFE3.x + (fromLeft ? -1 : 1) * rand(22, 34), 0, -4.3 + rand(-0.5, 0.5));
    scene.add(cust.g);
    const openK = VKEYS.filter(vOpen), items = {};
    const kinds = 1 + ((Math.random() * Math.min(2, openK.length)) | 0);
    for (let q = 0; q < kinds; q++) { const pk = pick(openK); items[pk] = (items[pk] || 0) + 1 + ((Math.random() * 2) | 0); }
    const cf = (Math.random() * 3) | 0;
    const lbl = makeLabel(1.6);
    lbl.userData.set([VKEYS.filter((q) => items[q]).map((q) => VPROD[q].icon + items[q]).join(" ") + (cf ? "  ☕" + cf : "")]);
    lbl.position.set(0, cust.h + 0.55, 0);
    cust.g.add(lbl);
    list.push({ ...cust, lbl, order: { items, coffee: cf }, state: "toDoor", path: [village.doorOut.clone(), village.door.clone()], slot: queueing.length, t: 0, seat: null, bob: 0 });
  }
  let qi = 0;
  for (let i = list.length - 1; i >= 0; i--) {
    const cu = list[i];
    let target = null, speed = 4.6;
    if (cu.state === "toDoor") {
      target = cu.path[0];
      if (moveTo(cu.g, target.x, target.z, 5.2, dt, 0.2)) { cu.path.shift(); if (!cu.path.length) { cu.state = "queue"; cu.qT = ++vCustId; } }
      animC(cu, true, dt);
      continue;
    }
    if (cu.state === "queue") {
      const sp = new THREE.Vector3(village.counter.x + 2.5 - cu.slot * 0.85, 0, village.counter.z + 0.4);
      const arrived = moveTo(cu.g, sp.x, sp.z, speed, dt, 0.1);
      if (arrived) faceDir(cu.g, 0, -1, dt);
      animC(cu, !arrived, dt);
      if (arrived && cu.slot === 0 && !vHas(cu.order.items)) {
        // waited long enough: take what is there (or leave)
        cu.w = (cu.w || 0) + dt;
        if (cu.w > 0.3) { // buy what is there right away instead of blocking the queue
          let any = 0;
          for (const q of VKEYS) if (cu.order.items[q]) { cu.order.items[q] = Math.min(cu.order.items[q], vStockCount(q)); any += cu.order.items[q]; }
          cu.lbl.userData.set([VKEYS.filter((q) => cu.order.items[q]).map((q) => VPROD[q].icon + cu.order.items[q]).join(" ") + (cu.order.coffee ? "  ☕" + cu.order.coffee : "")]);
          if (!any && !cu.order.coffee) {
            cu.lbl.userData.set(["😞"]);
            for (const o of list) if (o !== cu && (o.state === "queue" || o.state === "toDoor")) o.slot = Math.max(0, o.slot - 1);
            cu.state = "out"; cu.path = [village.door.clone(), village.doorOut.clone(), new THREE.Vector3(CAFE3.x + (Math.random() < 0.5 ? -1 : 1) * 36, 0, 4.3)];
            continue;
          }
        }
      }
      if (arrived && cu.slot === 0 && vHas(cu.order.items)) {
        cu.t += dt;
        if (cu.t > vServeT()) {
          let earned = cu.order.coffee * vCoffee(), firstK = null;
          for (const q of VKEYS) for (let n = 0; n < (cu.order.items[q] || 0); n++) { vTake(q); earned += VPROD[q].sell * vPriceMul(); save[VPROD[q].sold] = (save[VPROD[q].sold] || 0) + 1; firstK = firstK || q; }
          layoutStock();
          addVillageCash(Math.round(earned));
          dirty = true;
          sfx.sell();
          cu.lbl.visible = false;
          for (const o of list) if (o !== cu && o.state === "queue") o.slot = Math.max(0, o.slot - 1);
          for (const o of list) if (o !== cu && o.state === "toDoor") o.slot = Math.max(0, o.slot - 1);
          const free = village.seats.filter((st) => !st.taken);
          cu.toGo = !free.length || Math.random() < 0.55;
          if (!cu.toGo) { cu.seat = pick(free); cu.seat.taken = cu; cu.state = "toSeat"; }
          else { cu.state = "out"; cu.path = [village.door.clone(), village.doorOut.clone(), new THREE.Vector3(CAFE3.x + (Math.random() < 0.5 ? -1 : 1) * 36, 0, 4.3)]; }
          const hold = makeVProd(firstK || "croissant"); hold.position.set(0.25, cu.h * 0.58, 0.3); cu.g.add(hold);
        }
      }
      continue;
    }
    if (cu.state === "toSeat") {
      const st = cu.seat;
      const path = st.outside ? [village.door, village.doorOut] : [];
      if (!cu.seatPath) cu.seatPath = path.map((p) => p.clone()).concat([new THREE.Vector3(st.x, 0, st.z)]);
      const tp = cu.seatPath[0];
      if (moveTo(cu.g, tp.x, tp.z, speed, dt, 0.12)) { cu.seatPath.shift(); if (!cu.seatPath.length) { cu.state = "sit"; cu.t = rand(6, 10); cu.g.position.y = -0.3; cu.g.rotation.y = st.face ? Math.atan2(st.face, 0) : (st.z < CAFE3.z ? 0 : Math.PI); } }
      animC(cu, true, dt);
      continue;
    }
    if (cu.state === "sit") {
      cu.t -= dt;
      animC(cu, false, dt);
      if (cu.t <= 0) {
        cu.g.position.y = 0;
        cu.seat.taken = null;
        cu.state = "out";
        cu.path = (cu.seat.outside ? [] : [village.door.clone(), village.doorOut.clone()]).concat([new THREE.Vector3(CAFE3.x + (Math.random() < 0.5 ? -1 : 1) * 36, 0, 4.3)]);
      }
      continue;
    }
    if (cu.state === "out") {
      const tp = cu.path[0];
      if (moveTo(cu.g, tp.x, tp.z, 4.8, dt, 0.25)) { cu.path.shift(); if (!cu.path.length) { removeObj(cu.g); list.splice(i, 1); continue; } }
      animC(cu, true, dt);
    }
  }
}
function animC(cu, moving, dt) {
  if (cu.mixer) { cu.action.timeScale = moving ? 1.2 : 0; if (!moving) cu.action.time = 0; cu.mixer.update(dt); }
}

/* ---------- Kapitel 3: products, stock, level pad, new buildings ---------- */
function makeVProd(k) {
  if (k === "croissant") { const g = makeCroissant(); g.userData.vt = k; return g; }
  const g = new THREE.Group(); g.userData.vt = k;
  if (k === "brezel") {
    const r = mesh(cg("Torus", 0.12, 0.045, 6, 14), cmat("#8a4b22"), 0, 0.07, 0); r.rotation.x = -Math.PI / 2; g.add(r);
    g.add(mesh(cg("Box", 0.05, 0.05, 0.22), cmat("#8a4b22"), 0, 0.07, 0));
    g.add(mesh(cg("Box", 0.03, 0.03, 0.03), cmat("#ffffff"), 0.06, 0.12, 0.05));
  } else if (k === "torte") {
    g.add(mesh(cg("Cylinder", 0.16, 0.16, 0.14, 12), cmat("#f6e1e8"), 0, 0.07, 0));
    g.add(mesh(cg("Cylinder", 0.165, 0.165, 0.03, 12), cmat("#e86a92"), 0, 0.155, 0));
    g.add(mesh(cg("Sphere", 0.035, 6, 4), cmat("#c0192f"), 0, 0.2, 0));
  } else {
    const c = mesh(cg("Cone", 0.075, 0.22, 8), cmat("#d9a35b"), 0, 0.11, 0); c.rotation.x = Math.PI; g.add(c);
    g.add(mesh(cg("Sphere", 0.085, 8, 6), cmat("#f7b7cf"), 0, 0.25, 0));
    g.add(mesh(cg("Sphere", 0.07, 8, 6), cmat("#fff3d6"), 0, 0.34, 0));
  }
  return g;
}
const vStockCount = (k) => { let n = 0; for (const m of village.stock) if (m.userData.vt === k) n++; return n; };
function vHas(items) { for (const q of VKEYS) if ((items[q] || 0) > vStockCount(q)) return false; return true; }
function vTake(k) {
  for (let i = village.stock.length - 1; i >= 0; i--) if (village.stock[i].userData.vt === k) { scene.remove(village.stock[i]); village.stock.splice(i, 1); return true; }
  return false;
}
function layoutStock() { village.stock.forEach((m, i) => stockSlot(i, m.position)); }

// ----- village level pad (Level 21 - 40) -----
const VLEVEL_PAD = { x: VX + 12, z: -6.6 };
function buildVLevelPad() {
  const g = new THREE.Group();
  g.position.set(VLEVEL_PAD.x, 0.05, VLEVEL_PAD.z);
  const base = new THREE.Mesh(new THREE.CircleGeometry(1.15, 40), new THREE.MeshBasicMaterial({ color: "#fff1c9", transparent: true, opacity: 0.85 }));
  base.rotation.x = -Math.PI / 2;
  const fill = new THREE.Mesh(new THREE.CircleGeometry(1.1, 40), new THREE.MeshBasicMaterial({ color: "#f5b82e" }));
  fill.rotation.x = -Math.PI / 2; fill.position.y = 0.025; fill.scale.setScalar(0.001);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.26, 48), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
  const star = mesh(new THREE.OctahedronGeometry(0.3, 0), new THREE.MeshStandardMaterial({ color: "#f5c542", emissive: "#f5a623", emissiveIntensity: 0.5 }), 0, 1.0, 0);
  const label = makeLabel(3.6);
  label.position.set(0, 2.5, 0);
  g.add(base, fill, ring, star, label);
  scene.add(g);
  village.lpad = { g, fill, label, star, standT: 0, payTick: 0 };
}
function updateVLevelPad(dt, pp) {
  const lp = village.lpad;
  if (!lp) return;
  const t = elapsed;
  lp.star.rotation.y += dt * 2;
  lp.star.position.y = 1.0 + Math.sin(t * 3) * 0.1;
  lp.label.position.y = 2.5 + Math.sin(t * 2.5) * 0.08;
  if (save.level >= 40) { lp.label.userData.set(["🏆 Level 40 · Dorf-Meister", "Alles geschafft!"]); lp.fill.scale.setScalar(1); return; }
  const q = VQUEST[save.level];
  if (q && !vQuestDone(save.level)) {
    // the van can unload matching quest goods right here (counts like a sale and pays the normal price)
    const need = q.find((x) => x.key !== "vTrucks" && (save[x.key] || 0) < x.n);
    const qk = need && VKEYS.find((k2) => VPROD[k2].sold === need.key);
    lp.dropT = (lp.dropT || 0) - dt;
    if (qk && van.driving && !van.auto && Math.abs(van.speed) < 3 && van.cargo[qk] > 0 && lp.dropT <= 0 && dist2(van.obj.position.x, van.obj.position.z, VLEVEL_PAD.x, VLEVEL_PAD.z) < 3.4) {
      lp.dropT = 0.07;
      van.cargo[qk]--; van.load--;
      save[need.key] = (save[need.key] || 0) + 1;
      const m = makeVProd(qk); scene.add(m);
      fly(m, van.obj.position.clone().setY(1.5), new THREE.Vector3(VLEVEL_PAD.x, 1.0, VLEVEL_PAD.z), 0.4, () => scene.remove(m), 0.9);
      addVillageCash(Math.round(VPROD[qk].sell * vPriceMul()));
      dirty = true;
      if (vQuestDone(save.level)) { toast(`🎯 Quest „${VQUEST_NAME[save.level]}“ geschafft! Jetzt kannst du Level ${save.level + 1} kaufen`); burst(VLEVEL_PAD.x, VLEVEL_PAD.z); persist(); }
    }
    lp.label.userData.set([`🎯 ${VQUEST_NAME[save.level]}${qk ? " · 🚐 hier abladen" : ""}`, q.map((x) => `${x.label.split(" ")[0]} ${Math.min(save[x.key] || 0, x.n)}/${x.n}`).join("   ")]);
    lp.fill.scale.setScalar(Math.max(0.001, Math.min(1, q.reduce((a, x) => a + Math.min(1, (save[x.key] || 0) / x.n), 0) / q.length)));
    return;
  }
  const cost = levelCost(save.level);
  const remaining = cost - save.levelPaid;
  lp.label.userData.set([`Level ${save.level + 1}: ${PERKS[save.level + 1] || ""}`, `${Math.ceil(remaining)} 🪙`]);
  lp.fill.scale.setScalar(Math.max(0.001, save.levelPaid / cost));
  if (!van.driving && dist2(pp.x, pp.z, VLEVEL_PAD.x, VLEVEL_PAD.z) < 1.2) {
    lp.standT += dt;
    if (lp.standT > 0.3 && save.money > 0.001) {
      const amt = Math.min(save.money, (cost * dt) / 1.6, remaining);
      save.money -= amt; save.levelPaid += amt; dirty = true;
      lp.payTick -= dt;
      if (lp.payTick <= 0) { sfx.pay(); lp.payTick = 0.07; }
      if (save.levelPaid >= cost - 0.001) {
        save.level++; save.levelPaid = 0;
        applyLevel(); applyPerks();
        toast(`⭐ Level ${save.level}: ${PERKS[save.level] || ""} freigeschaltet!`);
        sfx.buy(); burst(VLEVEL_PAD.x, VLEVEL_PAD.z);
        if (save.level === 40) vFinale();
        persist();
      }
    }
  } else lp.standT = 0;
}
function vFinale() {
  toast("🏆 LEVEL 40! Du bist Dorf-Meister – das große Dorffest beginnt! 🎉");
  for (let i = 0; i < 24; i++) setTimeout(() => { burst(VX - 12 + rand(-14, 14), rand(-6, 6)); if (i % 4 === 0) sfx.buy(); }, i * 220);
  honk(2);
}

// ----- builders for the village upgrades (idempotent, re-run after a reload) -----
const VUP_BUILD = { terrace: () => buildTerrace(), vStaff: () => buildStaff(), vCourier: () => buildCourier(), vPlaza: () => buildPlaza(), vPension: () => buildPension(), vIce: () => buildIceShop(), vTownhall: () => buildTownhall() };
function buildVUp(id) {
  if (!village.built || village.ups.has(id)) return;
  village.ups.add(id);
  VUP_BUILD[id]();
}
function vLabel(text, x, y, z, sc = 3.2) { const l = makeLabel(sc); l.userData.set(text); l.position.set(x, y, z); scene.add(l); return l; }
function buildStaff() {
  const ch = makeCharacter(true);
  ch.obj.position.set(village.counter.x + 0.5, 0, CAFE3.z - CAFE3.d / 2 + 0.6);
  scene.add(ch.obj);
  vLabel(["👩‍🍳 Bedienung"], ch.obj.position.x, 2.4, ch.obj.position.z, 1.8);
  village.staff = ch;
}
function buildPlaza() {
  const cx = VX - 11, cz = 12.5, P = new THREE.Group();
  const stone = mat("#d8cfc0"), stone2 = mat("#b7ab98"), water = new THREE.MeshStandardMaterial({ color: "#6fb7d6", roughness: 0.12, metalness: 0.1, emissive: "#1d5c7a", emissiveIntensity: 0.15 });
  const pave = mesh(new THREE.CylinderGeometry(6.4, 6.4, 0.06, 40), stone, 0, 0.03, 0); pave.castShadow = false; P.add(pave);
  const ring = mesh(new THREE.CylinderGeometry(6.6, 6.6, 0.04, 40), stone2, 0, 0.02, 0); ring.castShadow = false; P.add(ring);
  // fountain
  P.add(mesh(new THREE.CylinderGeometry(2.0, 2.1, 0.55, 28), stone2, 0, 0.28, 0));
  P.add(mesh(new THREE.CylinderGeometry(1.8, 1.8, 0.06, 28), water, 0, 0.5, 0));
  P.add(mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.4, 12), stone, 0, 1.0, 0));
  P.add(mesh(new THREE.CylinderGeometry(0.8, 0.45, 0.25, 18), stone2, 0, 1.75, 0));
  P.add(mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.04, 18), water, 0, 1.86, 0));
  P.add(mesh(new THREE.SphereGeometry(0.16, 10, 8), water, 0, 2.05, 0));
  // benches facing the fountain + flower beds
  const benchM = mat("#8a5a33");
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, b = new THREE.Group();
    b.position.set(Math.cos(a) * 4.3, 0, Math.sin(a) * 4.3); b.rotation.y = -a - Math.PI / 2;
    b.add(mesh(new THREE.BoxGeometry(1.8, 0.08, 0.5), benchM, 0, 0.48, 0));
    b.add(mesh(new THREE.BoxGeometry(1.8, 0.45, 0.08), benchM, 0, 0.78, 0.24));
    for (const lx of [-0.75, 0.75]) b.add(mesh(new THREE.BoxGeometry(0.08, 0.48, 0.45), M.dark, lx, 0.24, 0));
    P.add(b);
  }
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const bed = mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.3, 16), mat("#7a5232"), Math.cos(a) * 4.6, 0.15, Math.sin(a) * 4.6); P.add(bed);
    for (let f = 0; f < 6; f++) { const fa = f * Math.PI / 3; P.add(mesh(new THREE.IcosahedronGeometry(0.22, 0), f % 2 ? M.leaf : mat(pick(["#e75a7c", "#f5c542", "#c77dff", "#ffffff"])), Math.cos(a) * 4.6 + Math.cos(fa) * 0.55, 0.42, Math.sin(a) * 4.6 + Math.sin(fa) * 0.55)); }
  }
  for (const [lx, lz] of [[-5.6, -3.6], [5.6, -3.6], [-5.6, 3.6], [5.6, 3.6]]) { const tl = nm("Farm_Lamp_Tall_01", 1.0); if (tl) { tl.position.set(lx, 0, lz); P.add(tl); } }
  P.position.set(cx, 0, cz);
  scene.add(P);
  if (assets.trees.length) instObject(assets.trees[0], [[-7.4, 4.6], [7.4, 4.6], [-7.4, -3.2], [7.4, -3.2]].map(([tx, tz]) => ({ x: cx + tx, z: cz + tz, ry: rand(0, 6), s: 0.75 })), true);
  mergeStatic(P);
  obstacles.push({ x: cx, z: cz, r: 2.2 });
  vLabel(["🌳 Dorfplatz"], cx, 3.2, cz, 2.6);
  village.fountain = new THREE.Vector3(cx, 2.1, cz);
}
function buildPension() {
  const x = VX + 4, z = 12.6;
  const fh = nm("Farmhouse_01", 1.35, HOUSE_FRONT) || new THREE.Group();
  fh.position.set(x, 0, z);
  scene.add(fh);
  for (const [fx, ci] of [[-3.6, 0], [3.6, 1]]) { const cf = nm(["Cafe_Furniture_Yellow_01", "Cafe_Furniture_Blue_01"][ci], 0.7); if (cf) { cf.position.set(x + fx, 0, z - 4.6); scene.add(cf); } }
  obstacles.push({ x, z, r: 3.4 }, { x: x - 2.4, z, r: 2.6 }, { x: x + 2.4, z, r: 2.6 });
  village.pensionLbl = vLabel(["🏨 Pension Sonnenblick"], x, 7.2, z, 3.4);
  village.pensionT = 0;
}
const pensionIncome = () => 150 + 15 * Math.max(0, save.level - 29);
function buildIceShop() {
  const x = VX + 4, z = -12.4;
  const bm = nm("Bakehouse_01", 1.25, Math.PI) || new THREE.Group();
  bm.traverse((o) => { if (o.isMesh && o.material && o.material.color) { const hsl = {}; o.material = o.material.clone(); o.material.color.getHSL(hsl); if (hsl.l > 0.55) o.material.color.setHSL(0.93, 0.55, 0.8); } });
  bm.position.set(x, 0, z);
  scene.add(bm);
  const I = new THREE.Group();
  for (let i = 0; i < 7; i++) { const st = mesh(new THREE.BoxGeometry(0.62, 0.06, 1.3), i % 2 ? M.white : mat("#f28bb0"), -1.86 + i * 0.62, 2.6, 2.9); st.rotation.x = -0.35; I.add(st); }
  // giant cone on the roof
  const cone = mesh(new THREE.ConeGeometry(0.55, 1.6, 12), mat("#d9a35b"), 0, 4.9, 0.5); cone.rotation.x = Math.PI; I.add(cone);
  I.add(mesh(new THREE.SphereGeometry(0.62, 14, 10), mat("#f7b7cf"), 0, 5.85, 0.5));
  I.add(mesh(new THREE.SphereGeometry(0.5, 14, 10), mat("#fff3d6"), 0, 6.5, 0.5));
  I.add(mesh(new THREE.SphereGeometry(0.1, 8, 6), mat("#c0192f"), 0, 7.0, 0.5));
  I.position.set(x, 0, z);
  scene.add(I);
  mergeStatic(I);
  obstacles.push({ x, z, r: 2.4 }, { x: x - 1.6, z, r: 2 }, { x: x + 1.6, z, r: 2 });
  vLabel(["🍦 Eisdiele"], x, 7.8, z, 2.6);
}
function buildTownhall() {
  const x = VX + 34, z = -13.0, T = new THREE.Group();
  const cream = mat("#efe7d6"), stone = mat("#c9bfae"), roofM = mat("#4f5d6b"), gold = mat("#f5c542", { metalness: 0.5, roughness: 0.35 });
  T.add(mesh(new THREE.BoxGeometry(10, 0.5, 8), stone, 0, 0.25, 0));
  T.add(mesh(new THREE.BoxGeometry(9, 4.4, 6.4), cream, 0, 2.7, -0.4));
  T.add(gableRoof(9, 6.4, 4.9, roofM));
  for (let i = 0; i < 6; i++) T.add(mesh(new THREE.CylinderGeometry(0.22, 0.25, 4.0, 12), M.white, -3.6 + i * 1.44, 2.5, 3.3));
  T.add(mesh(new THREE.BoxGeometry(9.2, 0.4, 1.2), cream, 0, 4.7, 3.3));
  for (let i = 0; i < 4; i++) T.add(mesh(new THREE.BoxGeometry(3.2 - i * 0.6, 0.18, 0.6), stone, 0, 0.6 + i * 0.18, 4.0 - i * 0.3)); // steps
  T.add(mesh(new THREE.BoxGeometry(1.6, 2.6, 0.1), mat("#6b4a2f"), 0, 1.8, 2.82));
  // clock tower
  T.add(mesh(new THREE.BoxGeometry(2.2, 3.2, 2.2), cream, 0, 7.6, -0.4));
  T.add(mesh(new THREE.ConeGeometry(1.8, 2.2, 4), roofM, 0, 10.3, -0.4).rotateY(Math.PI / 4));
  T.add(mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.08, 24), M.white, 0, 7.8, 0.75).rotateX(Math.PI / 2));
  T.add(mesh(new THREE.BoxGeometry(0.06, 0.55, 0.04), M.dark, 0, 7.98, 0.8));
  T.add(mesh(new THREE.BoxGeometry(0.4, 0.06, 0.04), M.dark, 0.18, 7.8, 0.8));
  T.add(mesh(new THREE.SphereGeometry(0.18, 10, 8), gold, 0, 11.5, -0.4));
  // flag
  T.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 3, 6), M.dark, 3.8, 6.4, 2.4));
  T.add(mesh(new THREE.BoxGeometry(1.1, 0.6, 0.04), mat("#e63946"), 4.35, 7.6, 2.4));
  T.position.set(x, 0, z);
  scene.add(T);
  mergeStatic(T);
  obstacles.push({ x: x - 2.8, z, r: 3.2 }, { x: x + 2.8, z, r: 3.2 }, { x, z: z + 2.4, r: 2.4 });
  vLabel(["🏛️ Rathaus", "Dorfpreise +25 %"], x, 12.6, z, 3.4);
}
// ----- delivery service: a second van brings goods automatically -----
function buildCourier() {
  const obj = new THREE.Group();
  let body;
  if (assets.van) {
    body = assets.van.clone(true);
    body.traverse((o) => { if (o.isMesh && o.material && o.material.color) { o.material = o.material.clone(); o.material.color.offsetHSL(0.42, 0.05, 0); } });
  } else body = mesh(new THREE.BoxGeometry(1.8, 1.6, 3.6), mat("#7fb3d5"), 0, 1.0, 0);
  obj.add(body);
  const lbl = makeLabel(2.4); lbl.position.set(0, 3.1, 0); obj.add(lbl);
  obj.position.set(VX + 36, 0, 5.0); obj.rotation.y = -Math.PI / 2;
  scene.add(obj);
  village.courier = { obj, lbl, state: "load", t: 3, cargo: {}, n: 0 };
}
function updateCourier(dt) {
  const c = village.courier;
  if (!c) return;
  const per = L(38) ? 24 : 12, home = VX + 36, drop = village.delivery.x + 1.8, lane = 1.6, sp = 9;
  if (c.state === "load") {
    c.t -= dt;
    c.lbl.userData.set(["🚚 Lieferservice", `lädt in ${Math.max(0, Math.ceil(c.t))} s`]);
    if (c.t <= 0) {
      c.cargo = {}; c.n = 0;
      const open = VKEYS.filter(vOpen);
      for (let i = 0; i < per; i++) { const q = open[i % open.length]; if (save.money < VPROD[q].buy) break; save.money -= VPROD[q].buy; c.cargo[q] = (c.cargo[q] || 0) + 1; c.n++; }
      dirty = true;
      if (c.n) c.state = "go"; else { c.state = "load"; c.t = 8; }
    }
  } else if (c.state === "go") {
    c.obj.rotation.y = -Math.PI / 2;
    c.obj.position.z += (lane - c.obj.position.z) * Math.min(1, dt * 3);
    c.obj.position.x -= sp * dt;
    c.lbl.userData.set([`🚚 ${c.n} Waren unterwegs`]);
    if (c.obj.position.x <= drop) { c.obj.position.x = drop; c.state = "unload"; c.t = 0; }
  } else if (c.state === "unload") {
    c.t -= dt;
    if (c.t <= 0) {
      c.t = 0.08;
      const q = VKEYS.find((k2) => (c.cargo[k2] || 0) > 0);
      if (!q || village.stock.length >= VSTOCK_MAX) {
        for (const k2 of VKEYS) if (c.cargo[k2]) { save.money += c.cargo[k2] * VPROD[k2].buy; c.cargo[k2] = 0; } // refund what did not fit
        c.n = 0; c.state = "back";
      } else {
        c.cargo[q]--; c.n--;
        const m = makeVProd(q); scene.add(m);
        const target = stockSlot(village.stock.length, new THREE.Vector3());
        village.stock.push(m);
        fly(m, c.obj.position.clone().setY(1.5), target, 0.5, null, 1.4);
      }
    }
  } else if (c.state === "back") {
    c.obj.rotation.y = Math.PI / 2;
    c.obj.position.x += sp * dt;
    c.lbl.userData.set(["🚚 Lieferservice", "fährt zurück"]);
    if (c.obj.position.x >= home) { c.obj.position.set(home, 0, 5.0); c.obj.rotation.y = -Math.PI / 2; c.state = "load"; c.t = 10; }
  }
}
function updateVillageExtras(dt) {
  if (village.pensionLbl) {
    village.pensionT += dt;
    const inc = pensionIncome();
    village.pensionLbl.userData.set(["🏨 Pension Sonnenblick", `+${inc} 🪙 alle 20 s`], village.pensionT / 20);
    if (village.pensionT >= 20) { village.pensionT = 0; addVillageCash(inc); puff(VX + 4, 5.5, 10.5); }
  }
  if (village.fountain && Math.random() < dt * 5) puff(village.fountain.x + rand(-0.3, 0.3), village.fountain.y, village.fountain.z + rand(-0.3, 0.3));
  if (village.staff && village.staff.mixer) village.staff.mixer.update(0);
}

/* ============================== workers: sleep + sickness ============================== */
const sickness = { t: 300, cooldown: 0 };
function allWorkers() { return helpers.concat(sellers, coffeeWorkers); }
function setItemsVisible(w, v) { for (const it of w.carrier.items) it.mesh.visible = v; }
function makeSick(w) {
  if (!w || w.sick > 0) return;
  w.sick = save.owned.clinic ? 60 : save.owned.tent ? 150 : 300;
  toast(`🤒 ${w.name} ist krank und fällt ${save.owned.clinic ? "1:00" : save.owned.tent ? "2:30" : "5:00"} Min aus`);
  tone(300, 0.25, "triangle", 0.05, 0.7);
}
const fmtTime = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;
function updateWorkers(dt, t) {
  const ws = allWorkers();
  const night = world.phase === "night";
  // sickness: every 5 min a 1:25 chance; paused while someone is sick, then 15 min break
  if (ws.length) {
    const anySick = ws.some((w) => w.sick > 0);
    if (!anySick) {
      if (sickness.cooldown > 0) sickness.cooldown -= dt;
      else {
        sickness.t -= dt;
        if (sickness.t <= 0) { sickness.t = 300; if (Math.random() < (save.owned.clinic ? 1 / 50 : 1 / 25)) makeSick(pick(ws)); }
      }
    }
  }
  let sleepers = 0;
  const sickList = [];
  for (const w of ws) {
    if (w.sick > 0) {
      w.sick -= dt;
      if (w.sick <= 0) { w.sick = 0; sickness.cooldown = 900; sickness.t = 300; toast(`💪 ${w.name} ist wieder gesund`); }
      else sickList.push(w);
    }
    const away = night || w.sick > 0;
    w.sickTag.visible = w.sick > 0;
    w.zzz.visible = false;
    if (away) {
      const dest = w.sick > 0 && tent.built ? tent.door : houseDoor(w);
      if (!w.inside) {
        const arrived = moveTo(w.obj, dest.x, dest.z, 4.4, dt, 0.4);
        animateChar(w, !arrived, dt);
        updateCarrier(w.carrier);
        if (arrived) { w.inside = true; w.obj.visible = false; setItemsVisible(w, false); }
      }
      if (w.inside && w.sick <= 0) sleepers++;
    } else {
      if (w.inside) {
        w.inside = false;
        w.obj.visible = true;
        setItemsVisible(w, true);
      }
      if (w.kind === "seller") updateSeller(w, dt);
      else if (w.kind === "coffeeHelper") updateCoffeeHelper(w, dt);
      else if (w.kind === "coffeeSeller") updateCoffeeSeller(w, dt);
      else updateHelper(w, dt);
    }
  }
  farm.zzz.visible = sleepers > 0;
  if (houses.built) farm.zzz.position.set(0, 0, 19.5);
  if (farm.zzz.visible) { farm.zzz.position.y = (houses.built ? 3.6 : farm.top) + Math.sin(t * 2) * 0.2; farm.zzz.material.opacity = 0.6 + 0.4 * Math.sin(t * 3); }
  const lbl = tent.built ? tent.sickLbl : farm.sickLbl;
  const other = tent.built ? farm.sickLbl : tent.sickLbl;
  if (other) other.visible = false;
  lbl.visible = sickList.length > 0;
  if (lbl.visible) {
    const w = sickList[0];
    lbl.userData.set([`🤒 ${w.name}`, fmtTime(w.sick)]);
  }
}

/* ============================== level system ============================== */
let levelPad = null;
function applyLevel() {
  if (!player) return;
  const cap = capForLevel(save.level);
  player.carrier.cap.pumpkin = cap;
  player.carrier.cap.pie = cap;
  player.carrier.cap.bean = save.owned.shop2 ? cap : 0;
  player.carrier.cap.ground = save.owned.shop2 ? cap : 0;
  for (const k of ["wheat", "sugar", "water", "bread"]) player.carrier.cap[k] = L(16) ? Math.min(cap, 12) : 0;
  player.speedMul = 1 + 0.05 * (Math.min(save.level, 20) - 1) + 0.01 * Math.max(0, save.level - 20);
  updateHud(true);
}
function buildLevelPad() {
  const g = new THREE.Group();
  g.position.set(LEVEL_PAD.x, 0.05, LEVEL_PAD.z);
  const base = new THREE.Mesh(new THREE.CircleGeometry(1.05, 40), new THREE.MeshBasicMaterial({ color: "#fff1c9", transparent: true, opacity: 0.8 }));
  base.rotation.x = -Math.PI / 2;
  const fill = new THREE.Mesh(new THREE.CircleGeometry(1.0, 40), new THREE.MeshBasicMaterial({ color: "#f5b82e" }));
  fill.rotation.x = -Math.PI / 2;
  fill.position.y = 0.025;
  fill.scale.setScalar(0.001);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.14, 48), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.05;
  const star = mesh(new THREE.OctahedronGeometry(0.28, 0), new THREE.MeshStandardMaterial({ color: "#f5c542", emissive: "#f5a623", emissiveIntensity: 0.5 }), 0, 1.0, 0);
  const label = makeLabel(3.2);
  label.position.set(0, 2.3, 0);
  g.add(base, fill, ring, star, label);
  scene.add(g);
  levelPad = { g, fill, label, star, standT: 0, payTick: 0 };
}
const GOLD_GOAL = { gold: 10000, silver: 1000 };
function updateLevelPad(dt, t, pp) {
  const lp = levelPad;
  lp.star.rotation.y += dt * 2;
  lp.star.position.y = 1.0 + Math.sin(t * 3) * 0.1;
  lp.label.position.y = 2.3 + Math.sin(t * 2.5) * 0.08;
  if (save.chapter >= 3) { lp.label.userData.set([`Level ${save.level} ⭐`, "🏘️ weiter im Dorf"]); lp.fill.scale.setScalar(1); lp.g.scale.setScalar(1); return; }
  const golden = (save.level === 9 && levelCap() >= 10) || (save.level === 19 && levelCap() >= 20);
  lp.g.scale.setScalar(golden ? 1.35 + Math.sin(t * 2) * 0.04 : 1);
  lp.fill.material.color.set(golden ? "#ffd23f" : "#f5b82e");
  if (save.level >= levelCap()) {
    lp.label.userData.set([`Level ${save.level} ⭐`, save.level >= 20 ? "🏦 Bankpapiere ✓" : save.level >= CFG.levelMax ? "🏆 Kapitel 2" : "Max (mehr ab Kaffee-Verkäufer)"]);
    lp.fill.scale.setScalar(1);
    return;
  }
  if (golden && save.level === 19) { updateBankPapers(dt, t, pp, lp); return; }
  if (golden) {
    const rg = GOLD_GOAL.gold - save.levelPaid, rs = GOLD_GOAL.silver - save.levelPaidS;
    lp.label.userData.set(["🏆 Level 10 · Kapitel 2", `${Math.ceil(rg)} 🪙  ${Math.ceil(rs)} 🥈`]);
    lp.fill.scale.setScalar(Math.max(0.001, (save.levelPaid / GOLD_GOAL.gold + save.levelPaidS / GOLD_GOAL.silver) / 2));
    if (Math.random() < dt * 4) {
      const a = Math.random() * Math.PI * 2;
      puff(LEVEL_PAD.x + Math.cos(a) * 1.4, 0.3, LEVEL_PAD.z + Math.sin(a) * 1.4);
    }
    if (dist2(pp.x, pp.z, LEVEL_PAD.x, LEVEL_PAD.z) < 1.4) {
      lp.standT += dt;
      if (lp.standT > 0.3 && (save.money > 0.001 || save.silver > 0)) {
        const ag = Math.min(save.money, (GOLD_GOAL.gold * dt) / 4, rg);
        const as = Math.min(save.silver, (GOLD_GOAL.silver * dt) / 4, rs);
        save.money -= ag; save.levelPaid += ag;
        save.silver -= as; save.levelPaidS += as;
        dirty = true;
        lp.payTick -= dt;
        if (lp.payTick <= 0 && (ag > 0 || as > 0)) { sfx.pay(); lp.payTick = 0.07; }
        if (save.levelPaid >= GOLD_GOAL.gold - 0.01 && save.levelPaidS >= GOLD_GOAL.silver - 0.01) {
          save.level = 10;
          save.levelPaid = 0; save.levelPaidS = 0;
          save.silver = Math.round(save.silver);
          save.chapter = 2;
          applyLevel();
          applyChapter2(false);
          for (let k = 0; k < 4; k++) setTimeout(() => burst(LEVEL_PAD.x + rand(-2, 2), LEVEL_PAD.z + rand(-2, 2)), k * 250);
          sfx.buy();
          setTimeout(sfx.buy, 400);
          persist();
          const ov = document.getElementById("chapter");
          if (ov) ov.classList.add("show");
        }
      }
    } else lp.standT = 0;
    return;
  }
  const cost = levelCost(save.level);
  const remaining = cost - save.levelPaid;
  const title = PERKS[save.level + 1] ? `Level ${save.level + 1}: ${PERKS[save.level + 1]}` : save.level + 1 === 9 ? `Level 9: ⚔️ Schwert + Tragkraft ${capForLevel(9)}` : `Level ${save.level + 1}: Tragkraft ${capForLevel(save.level + 1)}`;
  lp.label.userData.set([title, `${Math.ceil(remaining)} 🪙`]);
  lp.fill.scale.setScalar(Math.max(0.001, save.levelPaid / cost));
  if (dist2(pp.x, pp.z, LEVEL_PAD.x, LEVEL_PAD.z) < 1.1) {
    lp.standT += dt;
    if (lp.standT > 0.3 && save.money > 0.001) {
      const amt = Math.min(save.money, (cost * dt) / 1.4, remaining);
      save.money -= amt;
      save.levelPaid += amt;
      dirty = true;
      lp.payTick -= dt;
      if (lp.payTick <= 0) { sfx.pay(); lp.payTick = 0.07; }
      if (save.levelPaid >= cost - 0.001) {
        save.level++;
        save.levelPaid = 0;
        applyLevel();
        applyPerks();
        toast(PERKS[save.level] ? `⭐ Level ${save.level}: ${PERKS[save.level]} freigeschaltet!` : save.level === 9 ? "⚔️ Level 9! Die Mistgabel wird zum Schwert – doppelter Schaden" : `⭐ Level ${save.level}! Du trägst jetzt ${capForLevel(save.level)} + ${capForLevel(save.level)}`);
        sfx.buy();
        burst(LEVEL_PAD.x, LEVEL_PAD.z);
        persist();
      }
    }
  } else lp.standT = 0;
}

/* ============================== input ============================== */
const keys = new Set();
addEventListener("keydown", (e) => {
  if (e.code === "KeyE" && !e.repeat) toggleVan();
  keys.add(e.code);
  unlockAudio();
  if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
});
addEventListener("keyup", (e) => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const joyEl = document.getElementById("joy");
const knob = joyEl.querySelector("i");
canvas.addEventListener("pointerdown", (e) => {
  unlockAudio();
  if (joy.id !== null) return;
  joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = joy.y = 0;
  joyEl.style.left = e.clientX + "px"; joyEl.style.top = e.clientY + "px";
  joyEl.style.display = "block";
  knob.style.transform = "translate(0,0)";
  canvas.setPointerCapture?.(e.pointerId);
});
canvas.addEventListener("pointermove", (e) => {
  if (e.pointerId !== joy.id) return;
  let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy;
  const len = Math.hypot(dx, dy), max = 50;
  if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
  joy.x = dx / max; joy.y = dy / max;
  knob.style.transform = `translate(${dx}px,${dy}px)`;
});
const endJoy = (e) => {
  if (e.pointerId !== joy.id) return;
  joy.id = null; joy.x = joy.y = 0;
  joyEl.style.display = "none";
};
canvas.addEventListener("pointerup", endJoy);
canvas.addEventListener("pointercancel", endJoy);

function readInput() {
  let x = 0, z = 0;
  if (keys.has("KeyA") || keys.has("ArrowLeft")) x -= 1;
  if (keys.has("KeyD") || keys.has("ArrowRight")) x += 1;
  if (keys.has("KeyW") || keys.has("ArrowUp")) z -= 1;
  if (keys.has("KeyS") || keys.has("ArrowDown")) z += 1;
  x += joy.x; z += joy.y;
  const m = Math.hypot(x, z);
  if (m < 0.15) return { x: 0, z: 0, m: 0 };
  const s = Math.min(1, m) / m;
  return { x: x * s, z: z * s, m: Math.min(1, m) };
}

/* ============================== HUD ============================== */
const hud = {
  money: document.querySelector("#money span"), moneyPill: document.getElementById("money"),
  cpk: document.getElementById("cpk"), wood: document.querySelector("#wood span"), phase: document.getElementById("phase"), hearts: document.getElementById("hearts"), silver: document.querySelector("#silver span"), coffee: document.getElementById("coffee"), cbean: document.getElementById("cbean"), cground: document.getElementById("cground"), capb: document.getElementById("capb"), capg: document.getElementById("capg"), capk: document.getElementById("capk"), capie: document.getElementById("capie"), level: document.querySelector("#level span"), cpie: document.getElementById("cpie"), sold: document.querySelector("#sold span"),
  goal: document.getElementById("goal"),
};
let shownMoney = -1;
function updateHud(force) {
  const m = Math.floor(save.money);
  if (m !== shownMoney || force) {
    if (m > shownMoney && shownMoney >= 0) {
      hud.moneyPill.classList.add("bump");
      setTimeout(() => hud.moneyPill.classList.remove("bump"), 160);
    }
    shownMoney = m;
    hud.money.textContent = m;
  }
  if (player) {
    hud.cpk.textContent = countOf(player.carrier, "pumpkin");
    hud.capk.textContent = "/" + player.carrier.cap.pumpkin;
    hud.capie.textContent = "/" + player.carrier.cap.pie;
    hud.level.textContent = save.level;
    if (hud.wood) hud.wood.textContent = Math.floor(save.wood);
    if (save.owned.shop2) {
      hud.coffee.style.display = "";
      hud.cbean.textContent = countOf(player.carrier, "bean");
      hud.cground.textContent = countOf(player.carrier, "ground");
      hud.capb.textContent = "/" + player.carrier.cap.bean;
      hud.capg.textContent = "/" + player.carrier.cap.ground;
    }
    hud.cpie.textContent = countOf(player.carrier, "pie");
  }
  hud.sold.textContent = world.village ? save.vSoldC + save.vSoldB + save.vSoldT + save.vSoldE : save.sold;
}
const arrow = new THREE.Group();
{
  const red = new THREE.MeshStandardMaterial({ color: "#e53935", emissive: "#ff1a1a", emissiveIntensity: 0.55, roughness: 0.4 });
  const white = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.9, 20), red);
  head.rotation.x = Math.PI;
  head.position.y = 0.45;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.1, 14), red);
  shaft.position.y = 1.45;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.05, 8, 24), white);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.9;
  arrow.add(head, shaft, rim);
  arrow.renderOrder = 5;
}
scene.add(arrow);
const goalRing = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.45, 48), new THREE.MeshBasicMaterial({ color: "#e53935", transparent: true, opacity: 0.8, depthWrite: false, depthTest: false }));
goalRing.renderOrder = 4;
goalRing.rotation.x = -Math.PI / 2;
scene.add(goalRing);
let goalT = 0, goalPos = null;
function computeGoal() {
  const pos = player.obj.position;
  if (world.village) return villageGoal();
  if (world.phase === "night") {
    let hit = null;
    for (const st of structures) if (st.active() && !st.broken && st.hitT > 0 && (!hit || st.hp < hit.hp)) hit = st;
    if (hit) { const [x, z] = hit.pos(); return [`🛡️ Rette ${hit.name}! Zombies greifen an (${Math.ceil(hit.hp)}%)`, new THREE.Vector3(x, 0, z)]; }
    if (zombies.length || world.queue.length) {
      let zz = null, zd = Infinity;
      for (const z of zombies) { const d = dist2(pos.x, pos.z, z.obj.position.x, z.obj.position.z); if (d < zd) { zd = d; zz = z; } }
      return [`🧟 Welle ${Math.max(1, world.wave + 1)}/5 – wehr dich! (${zombies.length + world.queue.length} übrig)`, zz ? zz.obj.position : null];
    }
    return ["🌙 Durchhalten – die nächste Welle kommt gleich", null];
  }
  // repairs first
  const br = structures.find((st) => st.broken && st.active());
  if (br) {
    const [x, z] = br.padPos();
    const left = Math.ceil(br.cost - br.paid);
    return save.money >= left ? [`🔧 Repariere ${br.name} (${left} 🪙)`, new THREE.Vector3(x, 0, z)] : [`🔧 Spare für die Reparatur: ${br.name} (${Math.floor(save.money)}/${left} 🪙)`, null];
  }
  // progression goals: next upgrade, level, field level, golden goal
  const goals = [];
  const next = UPGRADES.find((u) => !save.owned[u.id] && (!u.requires || save.owned[u.requires]) && (!u.cond || u.cond()));
  if (next) {
    const wood = next.cur === "wood";
    goals.push({ name: next.name, left: next.cost - save.paid[next.id], have: wood ? save.wood : save.money, unit: wood ? "🪵" : "🪙", pos: new THREE.Vector3(next.x, 0, next.z), verb: "Kaufe" });
  }
  if (save.level < levelCap() && !(save.level === 9 && levelCap() >= 10) && save.level !== 19) {
    if (save.level !== 19) goals.push({ name: `Level ${save.level + 1}${PERKS[save.level + 1] ? " " + PERKS[save.level + 1] : save.level + 1 === 9 ? " ⚔️ Schwert" : ""}`, left: levelCost(save.level) - save.levelPaid, have: save.money, unit: "🪙", pos: new THREE.Vector3(LEVEL_PAD.x, 0, LEVEL_PAD.z), verb: "Hol dir" });
  }
  if (forgePad && save.forgeLv < FORGE_MAX) {
    goals.push({ name: `Schmiede Lv ${save.forgeLv + 1}`, left: FORGE_COST[save.forgeLv] - save.forgePaid, have: save.money, unit: "🪙", pos: new THREE.Vector3(FORGE_PAD.x, 0, FORGE_PAD.z), verb: "Hol dir" });
  }
  if (ch2() && fieldPad && save.fieldLv < FIELD_MAX) {
    goals.push({ name: `Felder Lv ${save.fieldLv + 1}`, left: fieldCost(save.fieldLv) - save.fieldPaid, have: save.money, unit: "🪙", pos: new THREE.Vector3(FIELD_PAD.x, 0, FIELD_PAD.z), verb: "Hol dir" });
  }
  // the next building/worker upgrade always comes first – levels only when no upgrade is open
  if (goals.length && next) {
    const g = goals[0];
    return g.have >= g.left
      ? [`⭐ ${g.verb}: ${g.name} (${Math.ceil(g.left)} ${g.unit})`, g.pos]
      : [`💰 Spare für: ${g.name} (${Math.floor(Math.min(g.have, g.left))}/${Math.ceil(g.left)} ${g.unit})`, null];
  }
  const affordable = goals.filter((g) => g.have >= g.left).sort((a, b) => a.left - b.left)[0];
  if (affordable) return [`⭐ ${affordable.verb}: ${affordable.name} (${Math.ceil(affordable.left)} ${affordable.unit})`, affordable.pos];
  if (save.level === 19 && levelCap() >= 20) {
    if (save.questBread < 100) return [`🍞 Quest „Neue Zeit – Kapitel 3“: Brot ${save.questBread}/100 in die Brotkiste`, bakery.built ? bakery.chest : null];
    const rg = Math.ceil(25000 - save.levelPaid), rs = Math.ceil(2500 - save.levelPaidS);
    return [`🏦 Bankpapiere: ${rg} 🪙 + ${rs} 🥈`, save.money >= rg && save.silver >= rs ? new THREE.Vector3(LEVEL_PAD.x, 0, LEVEL_PAD.z) : null];
  }
  if (save.level === 9 && levelCap() >= 10) {
    const rg = Math.ceil(GOLD_GOAL.gold - save.levelPaid), rs = Math.ceil(GOLD_GOAL.silver - save.levelPaidS);
    const ready = save.money >= rg && save.silver >= rs;
    return [`🏆 Goldenes Ziel Level 10: ${rg} 🪙 + ${rs} 🥈`, ready ? new THREE.Vector3(LEVEL_PAD.x, 0, LEVEL_PAD.z) : null];
  }
  if (goals.length) {
    const g = goals[0];
    return [`💰 Spare für: ${g.name} (${Math.floor(Math.min(g.have, g.left))}/${Math.ceil(g.left)} ${g.unit})`, null];
  }
  return ["🎉 Alles ausgebaut – genieß deine Farm!", null];
}

/* ============================== quest guide ============================== */
const questEl = { box: document.getElementById("quest"), task: document.getElementById("questTask"), list: document.getElementById("questList") };
let questKey = "";
function upcoming() {
  const out = [];
  for (const u of UPGRADES) {
    if (save.owned[u.id]) continue;
    if (!!world.village !== !!u.village) continue;
    if (u.cond && !u.cond() && !(u.requires && save.owned[u.requires])) continue;
    const ready = (!u.requires || save.owned[u.requires]) && (!u.cond || u.cond());
    out.push({ name: u.name, cost: u.cost, cur: u.cur, ready });
    if (out.length >= 3) break;
  }
  return out;
}
function updateQuest(text) {
  if (!questEl.box) return;
  setRich(questEl.task, text);
  const items = upcoming();
  const lvl = world.village ? (save.level < 40 ? (VQUEST[save.level] && !vQuestDone(save.level) ? `🎯 Quest: ${VQUEST_NAME[save.level]}` : `⭐ Level ${save.level + 1}: ${levelCost(save.level)} 🪙`) : "") : save.level < levelCap() ? (save.level === 9 && levelCap() >= 10 ? "🏆 Level 10: 10000 🪙 + 1000 🥈" : `⭐ Level ${save.level + 1}: ${levelCost(save.level)} 🪙`) : "";
  const key = items.map((i) => i.name + i.ready).join("|") + lvl;
  if (key === questKey) return;
  questKey = key;
  questEl.list.textContent = "";
  for (const it of items) {
    const li = document.createElement("li");
    li.className = it.ready ? "ready" : "locked";
    setRich(li, `${it.ready ? "▶" : "🔒"} ${it.name} · ${it.cost} ${it.cur === "wood" ? "🪵" : "🪙"}`);
    questEl.list.append(li);
  }
  if (lvl) { const li = document.createElement("li"); li.className = "ready"; setRich(li, lvl); questEl.list.append(li); }
}
const edgeEl = document.getElementById("edgeArrow");
const projV = new THREE.Vector3();
function updateEdgeArrow(pos) {
  if (!edgeEl) return;
  if (!pos) { edgeEl.style.display = "none"; return; }
  projV.set(pos.x, 1, pos.z).project(camera);
  const inside = projV.z < 1 && Math.abs(projV.x) < 0.9 && Math.abs(projV.y) < 0.85;
  if (inside) { edgeEl.style.display = "none"; return; }
  let x = projV.x, y = projV.y;
  if (projV.z > 1) { x = -x; y = -y; }
  const m = Math.max(Math.abs(x) / 0.88, Math.abs(y) / 0.8, 1e-6);
  x /= m; y /= m;
  const sx = (x * 0.5 + 0.5) * innerWidth, sy = (-y * 0.5 + 0.5) * innerHeight;
  const ang = Math.atan2(-y, x);
  edgeEl.style.display = "block";
  edgeEl.style.transform = `translate(${sx - 22}px, ${sy - 22}px) rotate(${ang}rad)`;
}

/* ============================== main loop ============================== */
const clock = new THREE.Clock();
let elapsed = 0;
let paused = false;
function tick() {
  if(document.body.dataset.activeGame === "action"){clock.getDelta();requestAnimationFrame(tick);return;}
  if (paused || !gameStarted) {
    clock.getDelta();
    engineUpdate(false, 0, 0.016);
    if (!worldMenu || document.getElementById("intro").hidden) renderFrame();
    requestAnimationFrame(tick);
    return;
  }
  const spd = window.__farmSpeed || 1;
  const dt = Math.min(0.05, clock.getDelta()) * spd;
  elapsed += dt;
  updateCombatBursts(scene,dt,settings,perf.quality==="ultra");
  const t = elapsed;

  // player movement
  const inp = readInput();
  const moving = inp.m > 0 && !(van && van.driving);
  if (van && van.driving) { if (van.auto) updateVanAuto(dt); else driveVan(inp, dt); }
  else if (moving) {
    player.obj.position.x += inp.x * CFG.speed * (player.speedMul || 1) * dt;
    player.obj.position.z += inp.z * CFG.speed * (player.speedMul || 1) * dt;
    faceDir(player.obj, inp.x, inp.z, dt);
  }
  collide(player.obj.position);
  animateChar(player, moving, dt);
  const pp = player.obj.position;

  // growth
  for (const f of fields)
    for (const p of f.plots) {
      if (f.broken) { p.growth = 0; p.pk.visible = false; continue; }
      p.growth = Math.min(1, p.growth + dt / growTime());
      const ripe = p.growth >= 1;
      p.pk.visible = p.growth > 0.03;
      let s = 0.2 + 0.8 * p.growth;
      if (ripe) s *= 1 + 0.05 * Math.sin(t * 5 + p.x * 2 + p.z);
      p.pk.scale.setScalar(s);
    }

  // interactions (one transfer per tick interval)
  player.actT -= dt;
  const c = player.carrier;
  if (player.actT <= 0) {
    let acted = false;
    // harvest
    const nightNow = world.phase === "night";
    if (!nightNow && canTake(c, "pumpkin")) {
      for (const f of fields) {
        for (const p of f.plots) {
          if (p.growth >= 1 && dist2(pp.x, pp.z, p.x, p.z) < 1.15) {
            if (p.reserved) { p.reserved.plot = null; p.reserved = null; }
            harvest(p, c); sfx.pick(); acted = true; break;
          }
        }
        if (acted) break;
      }
    }
    // chute
    for (const ch of chutes) {
      if (acted || !ch.built || ch.broken || dist2(pp.x, pp.z, ch.zone.x, ch.zone.z) >= 1.3) continue;
      if (dropPumpkin(c, ch)) { sfx.drop(); acted = true; }
    }
    // coffee bushes
    if (!acted && !nightNow && canTake(c, "bean")) {
      for (const p of coffee.plots) {
        if (p.growth >= 1 && dist2(pp.x, pp.z, p.x, p.z) < 1.15) {
          p.growth = 0;
          pushCarry(c, "bean", makeBeanSack(), new THREE.Vector3(p.x, 0.6, p.z));
          sfx.pick(); acted = true; break;
        }
      }
    }
    // mill: drop beans / pick up ground coffee
    if (!acted && mill.built && !mill.broken && dist2(pp.x, pp.z, mill.zone.x, mill.zone.z) < 1.5) {
      const dropBeanP = () => { if (dropBean(c)) { sfx.drop(); return true; } return false; };
      const takeGround = () => {
        if (nightNow || !mill.tray.length || !canTake(c, "ground")) return false;
        const m = mill.tray.pop();
        pushCarry(c, "ground", m, m.position.clone());
        sfx.pick();
        return true;
      };
      player.millFlip = !player.millFlip;
      acted = player.millFlip ? (takeGround() || dropBeanP()) : (dropBeanP() || takeGround());
    }
    // ovens: alternate dropping pumpkins and picking up pies, so both always work
    for (const o of ovens) {
      if (acted || !o.built || dist2(pp.x, pp.z, o.zone.x, o.zone.z) >= 1.5) continue;
      const takePie = () => {
        if (!nightNow && o.tray.length > 0 && canTake(c, "pie")) {
          const m = o.tray.pop();
          pushCarry(c, "pie", m, m.position.clone());
          sfx.pick();
          return true;
        }
        return false;
      };
      const dropPk = () => { if (dropPumpkin(c, o)) { sfx.drop(); return true; } return false; };
      player.ovenFlip = !player.ovenFlip;
      acted = player.ovenFlip ? (takePie() || dropPk()) : (dropPk() || takePie());
    }
    // counter
    if (!acted && dist2(pp.x, pp.z, counter.zone.x, counter.zone.z) < 1.5) {
      player.counterFlip = !player.counterFlip;
      acted = player.counterFlip ? (deliverGround(c) || deliverPie(c) || deliverBread(c)) : (deliverPie(c) || deliverGround(c) || deliverBread(c));
      if (acted) sfx.drop();
    }
    // cash
    if (!acted && cash.value > 0 && dist2(pp.x, pp.z, cash.zone.x, cash.zone.z) < 1.3) {
      const room = Math.max(0, goldCap() - save.money);
      const amount = Math.min(cash.value, room);
      if (amount < cash.value && !player.capWarned) { player.capWarned = true; toast(`🔒 Tresor voll (${goldCap()} 🪙)${save.owned.bank ? "" : " – ab Level 20 eine Bank bauen"}`); }
      if (amount <= 0) { player.actT = 0.5; }
      cash.value -= amount;
      if (cash.value <= 0.001) cash.value = 0; else player.capWarned = player.capWarned;
      if (cash.value === 0) {
        cash.coins.forEach((m, i) => {
          if (i < 10) fly(m, m.position, () => tmpV.set(pp.x, 1.2, pp.z), 0.25 + i * 0.03, () => scene.remove(m), 0.8);
          else scene.remove(m);
        });
        cash.coins = [];
      }
      save.money += amount;
      dirty = true;
      sfx.coin();
      acted = true;
    }
    player.actT = acted ? 0.1 : 0;
  }

  // pads
  for (const id of UP_IDS) {
    const pad = pads[id];
    const u = pad.u;
    const visible = !save.owned[id] && (!u.requires || save.owned[u.requires]) && (!u.cond || u.cond());
    pad.g.visible = visible;
    if (!visible) continue;
    const remaining = u.cost - save.paid[id];
    const bank = u.cur === "wood" ? "wood" : "money";
    const needWood = u.wood2 && save.wood < u.wood2;
    pad.label.userData.set([u.name, needWood ? `erst ${u.wood2} 🪵 sammeln (${Math.floor(save.wood)})` : `${Math.ceil(remaining)} ${bank === "wood" ? "🪵" : "🪙"}${u.wood2 ? " + " + u.wood2 + " 🪵" : ""}`]);
    pad.label.position.y = 2.3 + Math.sin(t * 2.5) * 0.08;
    pad.fill.scale.setScalar(Math.max(0.001, save.paid[id] / u.cost));
    pad.g.children[2].scale.setScalar(1 + 0.08 * Math.sin(t * 4));
    if (dist2(pp.x, pp.z, u.x, u.z) < 1.1) {
      pad.standT += dt;
      if (pad.standT > 0.3 && save[bank] > 0.001 && !needWood) {
        const amt = Math.min(save[bank], (u.cost * dt) / 1.4, remaining);
        save[bank] -= amt;
        save.paid[id] += amt;
        dirty = true;
        pad.payTick -= dt;
        if (pad.payTick <= 0) { sfx.pay(); pad.payTick = 0.07; }
        if (save.paid[id] >= u.cost - 0.001) own(id, false);
      }
    } else pad.standT = 0;
  }

  updateLevelPad(dt, t, pp);
  updateCoffee(dt, t);
  updateChapter2(dt, t, pp);
  updateLateGame(dt, t, pp);
  updateBonusTruck(dt, t, pp);
  updateVillage(dt, t, pp);
  updateWorld(dt, t);
  updateStructures(dt, t, pp);
  updateMusic(dt);

  // oven baking
  const bakeTime = (turbo ? CFG.bakeTimeTurbo : CFG.bakeTime) * (ch2() ? 0.6 : 1);
  for (const o of ovens) {
    if (!o.built || o.broken) continue;
    if (o.input > 0 && o.tray.length + o.trayIn < trayMax()) {
      o.bakeT += dt;
      if (o.bakeT >= bakeTime) {
        o.bakeT = 0;
        o.input--;
        o.trayIn++;
        const pie = makePie();
        scene.add(pie);
        const target = trayslot(o, o.tray.length + o.trayIn - 1, new THREE.Vector3());
        fly(pie, o.mouth, target, 0.4, () => { o.trayIn--; o.tray.push(pie); o.tray.forEach((m, i) => trayslot(o, i, m.position)); }, 0.6);
        puff(o.x + 0.5, 2.7, o.z - 0.3);
      }
    } else if (o.input === 0) o.bakeT = 0;
    if (Math.random() < dt * 1.2) puff(o.x + 0.5 * o.dir, 2.6, o.z - 0.3 * o.dir);
    o.fire.intensity = (turbo ? 10 : 6) * (0.85 + 0.15 * Math.sin(t * 13 + o.x) * Math.sin(t * 7.3));
    o.label.userData.set([`🎃 ${o.input}${o.input + o.inFlight >= ovenMax() ? " voll" : ""}   ➜   🥧 ${o.tray.length}`], o.input > 0 ? o.bakeT / bakeTime : -1);
  }

  // customers
  const waiting = customers.filter((cu) => cu.state === "wait" || cu.state === "walkin");
  // demand follows the stock: one customer per item waiting on the counter (pie or coffee)
  const stock = Math.max(counter.pies.length + counter.inFlight, counter.cups.length + counter.cupsIn);
  const lv2 = counter.lv2;
  const night = world.phase === "night";
  const cafeOn = !!counter.cafe;
  const items = counter.pies.length + counter.cups.length + counter.breads.length;
  const wanted = night ? 0 : cafeOn ? Math.min(CFG.queueMax, Math.max(CFG.queueMin, Math.ceil(items / 2.5) + 1)) : lv2 ? Math.min(CFG.queueMax, Math.max(CFG.queueMin, stock)) : 7;
  spawnT -= dt;
  if (spawnT <= 0 && waiting.length < wanted) {
    const cust = makeCustomer();
    const g = cust.g;
    g.position.set(counter.queueX + rand(1.5, 3), 0, 14);
    scene.add(g);
    const cu0 = { ...cust, slot: waiting.length, state: "walkin", buyT: 0, bob: rand(0, 6), order: null, lbl: null, held: [] };
    if (cafeOn) {
      const n = 1 + ((Math.random() * 4) | 0);
      let pie = 0;
      for (let k = 0; k < n; k++) if (Math.random() < 0.5) pie++;
      cu0.order = { pie, cup: n - pie, bread: 0 };
      cu0.lbl = makeLabel(1.7);
      const o = cu0.order;
      cu0.lbl.userData.set([[o.pie ? "🥧" + o.pie : "", o.cup ? "☕" + o.cup : "", o.bread ? "🍞" + o.bread : ""].filter(Boolean).join("  ")]);
      cu0.lbl.position.set(0, cu0.h + 0.55, 0);
      g.add(cu0.lbl);
    }
    customers.push(cu0);
    // shop level 2: demand follows the stock; before that the classic steady flow
    spawnT = (1 / custMul()) * (lv2 ? 0.3 : Math.max(1.4, 4.6 - save.sold * 0.02 - (save.owned.field2 ? 0.9 : 0) - (save.owned.oven2 ? 0.6 : 0) - (save.owned.helper2 ? 0.4 : 0) - (save.owned.seller ? 0.5 : 0) - (save.owned.seller2 ? 0.3 : 0)));
  } else if (lv2 && waiting.length >= wanted) {
    spawnT = 0;
  }
  for (let i = customers.length - 1; i >= 0; i--) {
    const cu = customers[i];
    let arrived;
    if (cu.state === "leave") {
      arrived = moveTo(cu.g, cafeOn ? 24 : 17, -10, 3.4 * custMul(), dt, 0.3);
      if (arrived) { removeObj(cu.g); customers.splice(i, 1); continue; }
    } else if (cu.state === "enter") {
      arrived = moveTo(cu.g, counter.door.x, counter.door.z, 3.6 * custMul(), dt, 0.15);
      if (arrived) { cu.state = "inside"; cu.g.visible = false; cu.insideT = 1.3; }
    } else if (cu.state === "inside") {
      arrived = true;
      cu.insideT -= dt;
      if (cu.insideT <= 0) {
        cu.g.position.copy(counter.exit);
        cu.g.visible = true;
        for (const m of cu.held) m.visible = true;
        cu.state = "leave";
      }
    } else {
      const sp = queueSlot(cu.slot, tmpV);
      arrived = moveTo(cu.g, sp.x, sp.z, (cu.state === "walkin" ? 4.6 : 3.6) * custMul(), dt, 0.08);
      if (arrived) {
        cu.state = "wait";
        faceDir(cu.g, cafeOn ? -1 : -1, 0, dt);
      }
    }
    if (cu.mixer && cu.g.visible) {
      cu.action.timeScale = arrived ? 0 : 1.2;
      if (arrived) cu.action.time = 0;
      cu.mixer.update(dt);
    } else if (!cu.mixer) {
      cu.bob += dt * (arrived ? 2 : 11);
      cu.g.children[0].position.y = 0.6 + (arrived ? Math.sin(cu.bob) * 0.02 : Math.abs(Math.sin(cu.bob)) * 0.07);
    }
    if (cu.lbl) cu.lbl.visible = (cu.state === "wait" || cu.state === "walkin") && cu.slot < 4;
    if (cafeOn && cu.order && cu.state === "wait" && cu.slot === 0) {
      // guests buy what is there – missing items are dropped from the order, nobody blocks the queue
      if (counter.pies.length < cu.order.pie || counter.cups.length < cu.order.cup) {
        const pie = Math.min(cu.order.pie, counter.pies.length), cup = Math.min(cu.order.cup, counter.cups.length);
        if (pie + cup > 0) {
          cu.order.pie = pie; cu.order.cup = cup;
          if (cu.lbl) cu.lbl.userData.set([[pie ? "🥧" + pie : "", cup ? "☕" + cup : ""].filter(Boolean).join("  ")]);
        } else {
          cu.w = (cu.w || 0) + dt;
          if (cu.w > 3) {
            if (cu.lbl) cu.lbl.visible = false;
            cu.state = "leave";
            for (const o of customers) if (o !== cu && (o.state === "wait" || o.state === "walkin")) o.slot = Math.max(0, o.slot - 1);
          }
        }
      }
      if (cu.state === "wait" && cu.order.pie + cu.order.cup > 0 && counter.pies.length >= cu.order.pie && counter.cups.length >= cu.order.cup) {
        cu.buyT += dt;
        if (cu.buyT > 0.3 / custMul()) {
          const who = cu;
          let earned = 0;
          const take = (arr, value, holdPos) => {
            const m = arr.pop();
            fly(m, m.position, counter.door, 0.45, () => {
              if (who.held.length < 2) { who.g.attach(m); m.position.copy(holdPos); m.rotation.set(0, 0, 0); m.visible = false; who.held.push(m); }
              else scene.remove(m);
            }, 0.9);
            earned += value;
          };
          for (let k = 0; k < cu.order.pie; k++) { take(counter.pies, CFG.pieValue, new THREE.Vector3(0, who.h * 0.58, 0.38)); save.sold++; }
          const extra = Math.min(counter.breads.length, Math.random() < 0.4 ? 2 : 1); // bread on top if there is some
          for (let k = 0; k < extra; k++) { take(counter.breads, 40, new THREE.Vector3(-0.25, who.h * 0.6, 0.3)); }
          layoutBreads();
          for (let k = 0; k < cu.order.cup; k++) { take(counter.cups, CFG.coffeeValue, new THREE.Vector3(0.28, who.h * 0.62, 0.3)); save.coffeeSold = (save.coffeeSold || 0) + 1; }
          layoutCounter(); layoutCups();
          if (save.owned.seating) earned = Math.round(earned * 1.25);
          earned = Math.round(earned * saleMul());
          if (cu.lbl) cu.lbl.visible = false;
          cu.state = "enter";
          for (const o of customers) if (o !== cu && (o.state === "wait" || o.state === "walkin")) o.slot = Math.max(0, o.slot - 1);
          addCash(earned);
          dirty = true;
          if (!world.village) sfx.sell();
        }
      }
    } else if ((!cafeOn || !cu.order) && cu.state === "wait" && cu.slot === 0 && !counter.broken && (counter.pies.length > 0 || counter.cups.length > 0)) {
      cu.buyT += dt;
      if (cu.buyT > (counter.lv2 ? 0.3 : 0.45) / custMul()) {
        const who = cu;
        let earned = 0;
        if (counter.pies.length) {
          const m = counter.pies.pop();
          fly(m, m.position, () => tmpV.set(who.g.position.x, 1.5, who.g.position.z), 0.3, () => { who.g.attach(m); m.position.set(0, who.h * 0.58, 0.38); m.rotation.set(0, 0, 0); }, 0.6);
          earned += CFG.pieValue;
          save.sold++;
        }
        if (counter.cups.length) {
          const m = counter.cups.pop();
          fly(m, m.position, () => tmpV.set(who.g.position.x, 1.6, who.g.position.z), 0.3, () => { who.g.attach(m); m.position.set(0.28, who.h * 0.62, 0.3); m.rotation.set(0, 0, 0); }, 0.6);
          earned += CFG.coffeeValue;
          save.coffeeSold = (save.coffeeSold || 0) + 1;
        }
        cu.state = "leave";
        for (const o of customers) if (o !== cu && (o.state === "wait" || o.state === "walkin")) o.slot = Math.max(0, o.slot - 1);
        addCash(Math.round(earned * saleMul()));
        dirty = true;
        if (!world.village) sfx.sell();
      }
    }
  }

  updateWorkers(dt, t);
  updateCarrier(c);
  updateFlyers(dt);
  updateEffects(dt, t);

  // goal + arrow
  goalT -= dt;
  if (goalT <= 0) {
    goalT = 0.25;
    const [text, pos] = computeGoal();
    if (hud.goal.dataset.t !== text) { hud.goal.dataset.t = text; setRich(hud.goal, text); }
    updateQuest(text);
    goalPos = pos;
  }
  const showGoal = goalPos && dist2(pp.x, pp.z, goalPos.x, goalPos.z) > 1.4;
  arrow.visible = goalRing.visible = !!showGoal;
  if (showGoal) {
    arrow.position.set(goalPos.x, 2.4 + Math.abs(Math.sin(t * 3.2)) * 0.7, goalPos.z);
    arrow.rotation.y += dt * 1.5;
    goalRing.position.set(goalPos.x, 0.16, goalPos.z);
    const pulse = 1 + 0.15 * Math.sin(t * 5);
    goalRing.scale.setScalar(pulse);
    goalRing.material.opacity = 0.55 + 0.3 * Math.sin(t * 5);
  }
  updateEdgeArrow(showGoal ? goalPos : null);
  updateHud(false);

  // camera
  camFocus.lerp(tmpV.set(pp.x, 0, pp.z), 1 - Math.exp(-dt * 5));
  camera.position.copy(camFocus).add(CAM_OFF);
  camera.lookAt(camFocus.x, 0.6, camFocus.z);
  sun.position.set(camFocus.x + 10, 22, camFocus.z + 8);
  sun.target.position.copy(camFocus);

  renderFrame();
  requestAnimationFrame(tick);
}

/* ============================== pause menu ============================== */
function setupMenu() {
  const $ = (id) => document.getElementById(id);
  $("vanBtn").addEventListener("click", () => { unlockAudio(); toggleVan(); });
  $("chapter3Go").addEventListener("click", () => { $("chapter3").classList.remove("show"); persist(); showHome(); worldMenu.select(1); worldMenu.openCharacters(); });
  const qb = $("quest");
  if (settings.questCollapsed) qb.classList.add("collapsed");
  $("questToggle").addEventListener("click", () => { qb.classList.toggle("collapsed"); settings.questCollapsed = qb.classList.contains("collapsed"); saveSettings(); });
  const menu = $("menu");
  const panes = { main: $("menuMain"), settings: $("menuSettings"), confirm: $("menuConfirm") };
  const show = (name) => { for (const k in panes) panes[k].hidden = k !== name; };
  const open = () => {
    if (!document.getElementById("intro").hidden) return;
    paused = true;
    keys.clear();
    show("main");
    menu.classList.add("show");
    $("slotName").textContent = `Spielstand ${slotId}`;
  };
  const close = () => {
    menu.classList.remove("show");
    paused = false;
    clock.getDelta();
    canvas.focus();
  };
  $("menuBtn").addEventListener("click", () => { unlockAudio(); paused ? close() : open(); });
  addEventListener("keydown", (e) => {
    if (e.code === "Escape" || e.code === "KeyP") {
      if (!$("intro").hidden) return;
      if (!paused) open();
      else if (!panes.main.hidden) close();
      else show("main");
    }
  });
  $("btnResume").addEventListener("click", close);
  $("btnHome").addEventListener("click",()=>{persist();menu.classList.remove("show");showHome();});
  $("homeSettings").addEventListener("click",()=>{paused=true;renderSlots();show("settings");menu.classList.add("show");});
  $("homeNew").addEventListener("click",()=>{paused=true;show("confirm");menu.classList.add("show");});
  $("btnSettings").addEventListener("click", () => { renderSlots(); show("settings"); });
  $("btnRestart").addEventListener("click", () => show("confirm"));
  $("btnBack").addEventListener("click", () => { if (!$("intro").hidden) menu.classList.remove("show"); else show("main"); });
  $("btnCancel").addEventListener("click", () => { if (!$("intro").hidden) menu.classList.remove("show"); else show("main"); });
  $("btnConfirm").addEventListener("click", () => {
    persist();
    const slots = readSlots();
    const newId = Math.max(slotId, ...slots.map((x) => x.id)) + 1;
    slots.push({ id: newId, money: 0, sold: 0, level: 1, updated: Date.now() });
    try {
      localStorage.setItem(SLOTS_KEY, JSON.stringify(slots));
      localStorage.setItem(CUR_KEY, String(newId));
    } catch {}
    location.href = location.pathname + (ACTIVE_MODE === 'dorf' ? '?mode=dorf' : '');
  });
  // cheats
  const addGold = (v) => { save.money = Math.max(0, Math.min(goldCap(), save.money + v)); dirty = true; updateHud(true); };
  $("chPlus").addEventListener("click", () => addGold(10000));
  $("chVillage").addEventListener("click", () => { if (ACTIVE_MODE === "dorf") { toast("🏘️ Du bist schon im Dorf"); return; } persist(); menu.classList.remove("show"); showHome(); worldMenu.select(1); worldMenu.openCharacters(); });
  $("chTruck").addEventListener("click", () => { if (triggerBonusTruck(1 + Math.random() * 3.5)) toast("🚚 Bonus-Truck ist unterwegs …"); else toast("🚚 Der Bonus-Truck ist schon da"); });
  $("chLevel").addEventListener("click", () => { if (save.level < MAX_LEVEL) { save.level++; save.levelPaid = 0; save.levelPaidS = 0; if (save.level >= 10 && save.chapter < 2) { save.chapter = 2; applyChapter2(true); } applyPerks(); persist(); toast(`⭐ Level ${save.level}`); } });
  $("chSilver").addEventListener("click", () => { save.silver += 100; dirty = true; });
  $("chWood").addEventListener("click", () => { save.wood += 50; dirty = true; updateHud(true); });
  $("chMinus").addEventListener("click", () => addGold(-10000));
  $("chNight").addEventListener("click", () => { if (world.phase !== "night") startNight(); close(); });
  $("chDay").addEventListener("click", () => { if (world.phase === "night") endNight(false); else { world.t = 0; save.dayT = 0; } close(); });
  $("chSick").addEventListener("click", () => { const ws = allWorkers().filter((w) => !(w.sick > 0)); if (ws.length) makeSick(pick(ws)); else toast("Keine gesunden Arbeiter"); close(); });
  const dl = $("chDayLen");
  dl.value = String(settings.dayLen || 5);
  dl.addEventListener("change", () => { settings.dayLen = +dl.value; saveSettings(); });
  const fc = $("chForce");
  fc.checked = !!settings.forceCycle;
  fc.addEventListener("change", () => { settings.forceCycle = fc.checked; saveSettings(); });
  // graphics quality buttons
  const gfxBtns = [...document.querySelectorAll(".gfxBtns button")];
  const markGfx = () => { gfxBtns.forEach((b) => {b.classList.toggle("on", b.dataset.q === perf.quality);b.setAttribute("aria-pressed",String(b.dataset.q===perf.quality));}); $("gfxHint").textContent = GFX[perf.quality].hint; $("ultraOptions").hidden=perf.quality!=="ultra"; };
  gfxBtns.forEach((b) => b.addEventListener("click", () => { applyGraphics(b.dataset.q); markGfx(); }));
  markGfx();
  for(const [id,key] of [["optLighting","lighting"],["optEffects","effects"]]){
    $(id).checked=settings[key]!==false;
    $(id).addEventListener("change",()=>{settings[key]=$(id).checked;saveSettings();$(id+"State").textContent=settings[key]?"Ja":"Nein";applyLighting(world.n);});
    $(id+"State").textContent=settings[key]?"Ja":"Nein";
  }
  const sfxT = $("optSfx"), musT = $("optMusic");
  sfxT.checked = settings.sfx;
  musT.checked = settings.music;
  sfxT.addEventListener("change", () => { settings.sfx = sfxT.checked; saveSettings(); unlockAudio(); sfx.pick(); });
  musT.addEventListener("change", () => { settings.music = musT.checked; saveSettings(); syncMusic(); syncMenuMusic(); });
  for (const inp of document.querySelectorAll("#menuSettings .vol input")) {
    const k = inp.dataset.k, o = inp.nextElementSibling;
    inp.value = settings[k] ?? 80; o.textContent = inp.value;
    inp.addEventListener("input", () => { settings[k] = +inp.value; o.textContent = inp.value; unlockAudio(); applyVolumes(); });
    inp.addEventListener("change", () => { saveSettings(); if (k === "volSfx") sfx.pick(); });
  }
  function renderSlots() {
    const list = $("slotList");
    list.textContent = "";
    writeSlotMeta();
    const slots = readSlots().sort((a, b) => a.id - b.id);
    for (const sl of slots) {
      const b = document.createElement("button");
      b.className = "slot" + (sl.id === slotId ? " active" : "");
      const title = document.createElement("strong");
      title.textContent = `Spielstand ${sl.id}` + (sl.id === slotId ? " · aktiv" : "");
      const info = document.createElement("span");
      const when = sl.updated ? new Date(sl.updated).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : "";
      setRich(info, `🪙 ${sl.money || 0} · ⭐ Lv ${sl.level || 1} · 🥧 ${sl.sold || 0}${sl.shop2 ? " · ☕" : ""}${sl.silver ? " · 🥈 " + sl.silver : ""}${when ? " · " + when : ""}`);
      b.append(title, info);
      b.disabled = sl.id === slotId;
      b.addEventListener("click", () => {
        persist();
        try { localStorage.setItem(CUR_KEY, String(sl.id)); } catch {}
        location.href = location.pathname + (ACTIVE_MODE === 'dorf' ? '?mode=dorf' : '');
      });
      list.append(b);
    }
  }
}

/* ============================== prewarm ============================== */
function prewarm() {
  // upload textures and compile shaders up-front so zombies, customers etc. don't stutter on first sight
  const tmp = new THREE.Group();
  tmp.position.set(0, -60, 0);
  const add = (m) => { if (m) tmp.add(SkeletonUtils.clone(m)); };
  add(assets.zombie && assets.zombie.model);
  for (const k of ["Water_Bucket_01", "Clinic_Small_01", "Garden_Well_01", "Rabbit_Hutch_01", "Tractor_Green_01", "Cafe_Furniture_Orange_01", "Sugarcane_Ripe_01", "Wheat_Ripe_01", "Blacksmith_01", "Bakehouse_01", "Golden_Chest_Closed_01", "Golden_Chest_Open_01"]) if (NM[k]) tmp.add(NM[k].clone());
  for (const c of assets.customers) add(c.model);
  if (assets.truck) tmp.add(assets.truck.clone());
  tmp.add(makePie(), makeCup(), makeBeanSack(), makeGroundBag(), makeCoin());
  scene.add(tmp);
  try {
    renderer.compile(scene, camera);
    scene.traverse((o) => {
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of mats) for (const k of ["map", "normalMap", "roughnessMap", "metalnessMap", "emissiveMap"]) if (m[k]) renderer.initTexture(m[k]);
    });
    renderer.render(scene, camera);
  } catch (e) { console.warn(e); }
  scene.remove(tmp);
}

/* ============================== boot ============================== */
async function boot() {
  await loadAssets();
  buildEnvironment();
  buildScenery();
  clearDecorAround(farm.x, farm.z, 4.2);
  clearDecorAround(8.6, 0, 2.6);
  clearDecorAround(6.9, -3.5, 1.3);
  for (const o of ovens) clearDecorAround(o.x, o.z, 3.0);
  for (const o of scene.children) if (!o.userData.keep && !o.isLight) o.userData.decor = true;
  buildField(-8, -3);
  buildLockedField();
  buildOven(ovens[0]);
  buildCounter();
  zoneRing(counter.zone, 1.3);
  zoneRing(cash.zone, 1.1, "#ffe08a");
  for (const u of UPGRADES) buildPad(u);
  buildLevelPad();
  buildLeaves();
  if(!HEROES.some(h=>h.id===settings.hero)) settings.hero=HEROES[0].id;
  const ch = makeCharacter(false);
  ch.obj.position.set(-2.5, 0, -1.5);
  player = { ...ch, carrier: makeCarrier(ch.obj, { pumpkin: CFG.capPumpkin, pie: CFG.capPie }), actT: 0, ovenFlip: false, speedMul: 1 };
  applyLevel();
  buildNightProps();
  registerStructures();
  camFocus.set(-2.5, 0, -1.5);
  camera.position.copy(camFocus).add(CAM_OFF);camera.lookAt(camFocus.x,.6,camFocus.z);
  sun.position.set(camFocus.x+10,22,camFocus.z+8);sun.target.position.copy(camFocus);
  window.__farm = { mode:ACTIVE_MODE, village, VPROD, get van() { return van; }, pushCarry, makePie, bonus, triggerBonusTruck, perf, applyGraphics, renderer, get forgePad() { return forgePad; }, pads, obstacles, NM, decoTrees, TREE_BLOCK, scene, camera, CAMOFF: CAM_OFF, enterVillage, get van() { return van; }, village, bakery, crops, get tractor() { return tractor; }, applyPerks, forest, conveyors, applyChapter2, get bunny() { return bunny; }, coffeeWorkers, world, zombies, startNight: () => startNight(), structures, breakStructure, makeSick, allWorkers, mill, coffee, own, chutes, get level() { return save.level; }, player, oven, ovens, helpers, sellers, counter, cash, save, fields };

  const local = loadLocal();
  if (local) applySave(local);
  else if(ACTIVE_MODE === 'dorf') applySave({chapter:3,level:20,money:2000,owned:{bank:true},paid:{}});
  worldReady = true;
  if (pendingServerSave && pendingServerSave.rev > save.rev) applySave(pendingServerSave);
  writeSlotMeta();
  setupMenu();
  updateHud(true);
  hud.goal.textContent = "Bereit!";

  setupHeroSelection();
  if(new URLSearchParams(location.search).get('play')==='1'){
    const url=new URL(location.href);url.searchParams.delete('play');history.replaceState(null,'',url);
    launchWorld(ACTIVE_MODE,settings.modeHeroes?.[ACTIVE_MODE]||ROSTERS[ACTIVE_MODE][0].id);
  }
  paused=!gameStarted;
  prewarm();
  clock.getDelta();
  requestAnimationFrame(tick);
}
connect();
boot().catch((err) => {
  console.error(err);
  hud.goal.textContent = "Fehler beim Laden – bitte neu laden.";
  document.getElementById("homeProgress").textContent="Laden fehlgeschlagen. Bitte die Seite neu laden.";
});

function showHome(){
  paused=true;keys.clear();document.getElementById('intro').hidden=false;
  worldMenu?.show(ACTIVE_MODE);syncMusic();
}
function selectWorldHero(mode,id){
 const roster=ROSTERS[mode];if(!roster?.some(h=>h.id===id))return;
 settings.modeHeroes ||= {};settings.modeHeroes[mode]=id;saveSettings();
 if(mode!==ACTIVE_MODE)return;
 const a=visualPack.get(id);if(!a)return;
 settings.hero=id;saveSettings();
 if(player.mixer){player.mixer.stopAllAction();player.mixer.uncacheRoot(player.model);}
 player.obj.remove(player.model);player.model=prep(cloneVisual(id),heroHeight(id));player.obj.add(player.model);
 const anim=animateVisual(player.model,id);player.mixer=anim.mixer;player.action=anim.action;
}
function launchWorld(mode,id){
 if(!MODES.find(m=>m.id===mode)?.available)return;
 unlockAudio();settings.modeHeroes ||= {};settings.modeHeroes[mode]=id;saveSettings();
 if(mode==='action'){
   if(dirty)persist();paused=true;keys.clear();worldMenu.hide();music.pause();musicNight.pause();engineUpdate(false,0,2);
   arcadeGame=startAction({settings,onVolumes:()=>{saveSettings();applyVolumes();},hero:visualPack.get(id).scene,clips:visualPack.get(id).animations,enemy:assets.zombie?.model,enemyClip:assets.zombie?.clip,onReturn:()=>{arcadeGame=null;showHome();worldMenu.show('action');}});
   window.__action=arcadeGame;return;
 }
 if(mode!==ACTIVE_MODE){if(dirty)persist();const url=new URL(location.href);url.searchParams.set('mode',mode);url.searchParams.set('play','1');url.searchParams.delete('room');location.href=url.href;return;}
 selectWorldHero(mode,id);worldMenu.hide();paused=false;gameStarted=true;clock.getDelta();syncMusic();canvas.focus();
}
function setupHeroSelection(){
 settings.modeHeroes ||= {};const selected=settings.modeHeroes[ACTIVE_MODE]||(ROSTERS[ACTIVE_MODE].some(h=>h.id===settings.hero)?settings.hero:ROSTERS[ACTIVE_MODE][0].id);selectWorldHero(ACTIVE_MODE,selected);
 const images=createPortraits();
 worldMenu=createWorldMenu({portraits:images,onPlay:launchWorld,onSelectHero:selectWorldHero,onFocus:(m,visible)=>syncMenuMusic(m,visible),initialMode:ACTIVE_MODE,remembered:settings.modeHeroes,getProgress(mode){if(mode==='action'){let best=0;try{best=+localStorage.getItem('hf:action:best:v1')||0;}catch{}return 'Bestleistung '+best;}if(mode===ACTIVE_MODE)return 'Spielstand '+slotId+' · Level '+save.level;if(mode==='farm'||mode==='dorf')return 'Eigener Spielstand';return 'In Planung';}});
 showHome();
}
